const Party = require('../models/Party');
const Customer = require('../models/Customer');
const Farmer = require('../models/Farmer');
const { logAudit } = require('../services/auditService');

// Helper to generate Party ID (e.g. PTY-1001)
const generatePartyId = async () => {
  const count = await Party.countDocuments();
  return `PTY-${String(count + 1001)}`;
};

/**
 * Get paginated parties with multi-business summary
 */
const getParties = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 25 } = req.query || {};

    const query = {};
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { primaryMobile: { $regex: search, $options: 'i' } },
        { partyId: { $regex: search, $options: 'i' } },
        { village: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [parties, total] = await Promise.all([
      Party.find(query)
        .populate('linkedAccounts.enterpriseCustomerId', 'customerId name mobileNumber outstandingBalance')
        .populate('linkedAccounts.riceFarmerId', 'farmerId name mobileNumber currentAdvanceBalance outstandingPayableBalance')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Party.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        parties,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fast search for Common Parties across businesses
 */
const searchParties = async (req, res, next) => {
  try {
    const { query = '' } = req.query;
    if (!query.trim()) {
      return res.status(200).json({ success: true, data: { parties: [] } });
    }

    const searchRegex = { $regex: query.trim(), $options: 'i' };
    const parties = await Party.find({
      $or: [
        { name: searchRegex },
        { primaryMobile: searchRegex },
        { partyId: searchRegex }
      ]
    })
      .populate('linkedAccounts.enterpriseCustomerId', 'customerId name mobileNumber outstandingBalance')
      .populate('linkedAccounts.riceFarmerId', 'farmerId name mobileNumber currentAdvanceBalance outstandingPayableBalance')
      .limit(10);

    res.status(200).json({
      success: true,
      data: { parties }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Party by ID with aggregated financial balances across businesses
 */
const getPartyById = async (req, res, next) => {
  try {
    const party = await Party.findById(req.params.id)
      .populate('linkedAccounts.enterpriseCustomerId')
      .populate('linkedAccounts.riceFarmerId');

    if (!party) {
      return res.status(404).json({
        success: false,
        message: 'Common Party not found.',
        error: 'PARTY_NOT_FOUND'
      });
    }

    // Compute consolidated balances
    const customer = party.linkedAccounts?.enterpriseCustomerId;
    const farmer = party.linkedAccounts?.riceFarmerId;

    const enterpriseDue = customer ? Number(customer.outstandingBalance || 0) : 0;
    const riceAdvanceBalance = farmer ? Number(farmer.currentAdvanceBalance || 0) : 0;
    const ricePayableBalance = farmer ? Number(farmer.outstandingPayableBalance || 0) : 0;

    res.status(200).json({
      success: true,
      data: {
        party,
        financialOverview: {
          enterpriseDue,
          riceAdvanceBalance,
          ricePayableBalance,
          // If customer owes enterprise and business owes farmer: eligible for settlement
          maxSettlementPotential: Math.min(enterpriseDue, ricePayableBalance)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new Party and link existing accounts if provided
 */
const createParty = async (req, res, next) => {
  try {
    const { name, primaryMobile, altMobile, village, address, referenceInfo, notes, linkedAccounts } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Party name is required.',
        error: 'NAME_REQUIRED'
      });
    }

    if (!primaryMobile || !primaryMobile.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Primary mobile number is required.',
        error: 'MOBILE_REQUIRED'
      });
    }

    const existing = await Party.findOne({ primaryMobile: primaryMobile.trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `A party with mobile number '${primaryMobile}' already exists (${existing.name} - ${existing.partyId}).`,
        error: 'PARTY_EXISTS',
        data: { existingParty: existing }
      });
    }

    const partyId = await generatePartyId();
    const party = await Party.create({
      partyId,
      name: name.trim(),
      primaryMobile: primaryMobile.trim(),
      altMobile: (altMobile || '').trim(),
      village: (village || '').trim(),
      address: (address || '').trim(),
      referenceInfo: (referenceInfo || '').trim(),
      notes: (notes || '').trim(),
      linkedAccounts: linkedAccounts || {}
    });

    // If linked to customer or farmer, back-populate partyId
    if (linkedAccounts?.enterpriseCustomerId) {
      await Customer.findByIdAndUpdate(linkedAccounts.enterpriseCustomerId, { partyId: party._id });
    }
    if (linkedAccounts?.riceFarmerId) {
      await Farmer.findByIdAndUpdate(linkedAccounts.riceFarmerId, { partyId: party._id });
    }

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PARTY_CREATED',
      entityType: 'Party',
      entityId: party._id,
      details: { partyId, name: party.name, mobile: party.primaryMobile },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Common Party created successfully.',
      data: { party }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Link or unlink a business account to a party
 */
const updatePartyLinks = async (req, res, next) => {
  try {
    const { enterpriseCustomerId, riceFarmerId, riceBuyerId } = req.body;
    const party = await Party.findById(req.params.id);

    if (!party) {
      return res.status(404).json({
        success: false,
        message: 'Party not found.',
        error: 'PARTY_NOT_FOUND'
      });
    }

    if (enterpriseCustomerId !== undefined) {
      party.linkedAccounts.enterpriseCustomerId = enterpriseCustomerId || null;
      if (enterpriseCustomerId) {
        await Customer.findByIdAndUpdate(enterpriseCustomerId, { partyId: party._id });
      }
    }

    if (riceFarmerId !== undefined) {
      party.linkedAccounts.riceFarmerId = riceFarmerId || null;
      if (riceFarmerId) {
        await Farmer.findByIdAndUpdate(riceFarmerId, { partyId: party._id });
      }
    }

    await party.save();

    res.status(200).json({
      success: true,
      message: 'Party business links updated successfully.',
      data: { party }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getParties,
  searchParties,
  getPartyById,
  createParty,
  updatePartyLinks
};
