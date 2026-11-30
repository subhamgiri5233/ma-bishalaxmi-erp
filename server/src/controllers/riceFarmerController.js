const Farmer = require('../models/Farmer');
const FarmerAdvance = require('../models/FarmerAdvance');
const PaddyProcurement = require('../models/PaddyProcurement');
const Party = require('../models/Party');
const { generateVoucherNumber } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

// Helper to generate sequential Farmer ID (e.g. FARM-1001)
const generateFarmerId = async () => {
  const count = await Farmer.countDocuments();
  return `FARM-${String(count + 1001)}`;
};

/**
 * Get paginated farmers list with search and balance filters
 */
const getFarmers = async (req, res, next) => {
  try {
    const { search, village, status, hasAdvance, hasPayable, page = 1, limit = 25, sort = 'name' } = req.query || {};

    const query = {};
    if (status) query.status = status;
    if (village) query.village = { $regex: village, $options: 'i' };
    if (hasAdvance === 'true' || hasAdvance === true) {
      query.currentAdvanceBalance = { $gt: 0 };
    }
    if (hasPayable === 'true' || hasPayable === true) {
      query.outstandingPayableBalance = { $gt: 0 };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { mobileNumber: { $regex: search, $options: 'i' } },
        { farmerId: { $regex: search, $options: 'i' } },
        { village: { $regex: search, $options: 'i' } }
      ];
    }

    const sortOptions = {};
    if (sort === 'advance_desc') {
      sortOptions.currentAdvanceBalance = -1;
    } else if (sort === 'payable_desc') {
      sortOptions.outstandingPayableBalance = -1;
    } else if (sort === 'recent') {
      sortOptions.updatedAt = -1;
    } else {
      sortOptions.name = 1;
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [farmers, totalCount, totals] = await Promise.all([
      Farmer.find(query).sort(sortOptions).skip(skip).limit(limitNum),
      Farmer.countDocuments(query),
      Farmer.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalAdvanceSum: { $sum: '$currentAdvanceBalance' },
            totalPayableSum: { $sum: '$outstandingPayableBalance' },
            totalPaddyKgSum: { $sum: '$totalPaddySuppliedKg' },
            totalProcurementValueSum: { $sum: '$totalProcurementValue' }
          }
        }
      ])
    ]);

    const aggregateTotals = totals[0] || {
      totalAdvanceSum: 0,
      totalPayableSum: 0,
      totalPaddyKgSum: 0,
      totalProcurementValueSum: 0
    };

    res.status(200).json({
      success: true,
      data: {
        farmers,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum) || 1
        },
        summary: {
          totalAdvanceSum: Number(aggregateTotals.totalAdvanceSum.toFixed(2)),
          totalPayableSum: Number(aggregateTotals.totalPayableSum.toFixed(2)),
          totalPaddyKgSum: Number(aggregateTotals.totalPaddyKgSum.toFixed(2)),
          totalPaddyQuintals: Number((aggregateTotals.totalPaddyKgSum / 100).toFixed(2)),
          totalProcurementValueSum: Number(aggregateTotals.totalProcurementValueSum.toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single farmer by ID
 */
const getFarmerById = async (req, res, next) => {
  try {
    const farmer = await Farmer.findById(req.params.id).populate('partyId');
    if (!farmer) {
      return res.status(404).json({
        success: false,
        message: 'Farmer record not found.',
        error: 'FARMER_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { farmer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Register a new Farmer and automatically sync with Common Party Master
 */
const createFarmer = async (req, res, next) => {
  try {
    const { name, mobileNumber, village, address, reference, bankDetails, notes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Farmer name is required.',
        error: 'NAME_REQUIRED'
      });
    }

    if (!mobileNumber || !mobileNumber.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number is required.',
        error: 'MOBILE_REQUIRED'
      });
    }

    if (!village || !village.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Village name is required.',
        error: 'VILLAGE_REQUIRED'
      });
    }

    const cleanMobile = mobileNumber.trim();
    const farmerId = await generateFarmerId();

    // Check if Common Party exists with this mobile number
    let party = await Party.findOne({ primaryMobile: cleanMobile });
    if (!party) {
      // Auto-create Common Party identity
      const partyCount = await Party.countDocuments();
      party = await Party.create({
        partyId: `PTY-${String(partyCount + 1001)}`,
        name: name.trim(),
        primaryMobile: cleanMobile,
        village: village.trim(),
        address: (address || '').trim(),
        referenceInfo: (reference || '').trim(),
        notes: 'Created via Rice Trading Farmer Registration'
      });
    }

    const farmer = await Farmer.create({
      farmerId,
      partyId: party._id,
      name: name.trim(),
      mobileNumber: cleanMobile,
      village: village.trim(),
      address: (address || '').trim(),
      reference: (reference || '').trim(),
      bankDetails: bankDetails || {},
      notes: (notes || '').trim(),
      status: 'ACTIVE'
    });

    // Link farmer account in party
    party.linkedAccounts.riceFarmerId = farmer._id;
    await party.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'FARMER_REGISTERED',
      entityType: 'Farmer',
      entityId: farmer._id,
      details: { farmerId, name: farmer.name, village: farmer.village, mobile: farmer.mobileNumber },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Farmer registered successfully and linked to Common Party Master.',
      data: { farmer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update farmer profile
 */
const updateFarmer = async (req, res, next) => {
  try {
    const { name, mobileNumber, village, address, reference, bankDetails, notes, status } = req.body;
    const farmer = await Farmer.findById(req.params.id);

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message: 'Farmer not found.',
        error: 'FARMER_NOT_FOUND'
      });
    }

    if (name) farmer.name = name.trim();
    if (mobileNumber) farmer.mobileNumber = mobileNumber.trim();
    if (village) farmer.village = village.trim();
    if (address !== undefined) farmer.address = address.trim();
    if (reference !== undefined) farmer.reference = reference.trim();
    if (bankDetails) farmer.bankDetails = { ...farmer.bankDetails, ...bankDetails };
    if (notes !== undefined) farmer.notes = notes.trim();
    if (status) farmer.status = status;

    await farmer.save();

    res.status(200).json({
      success: true,
      message: 'Farmer details updated successfully.',
      data: { farmer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Disburse pre-harvest advance money to a farmer (supports Existing, New inline registration, or Walk-in)
 */
const disburseAdvance = async (req, res, next) => {
  try {
    const {
      farmerSelectionType = 'EXISTING',
      farmerId,
      name,
      farmerName,
      mobileNumber,
      village,
      address,
      reference,
      amount,
      paymentMethod = 'CASH',
      transactionRef,
      advanceDate,
      notes
    } = req.body;

    let farmer = null;
    let finalFarmerName = '';
    let finalVillage = '';
    let finalMobile = '';
    let isWalkIn = false;

    if (farmerSelectionType === 'EXISTING' || (farmerId && !farmerSelectionType)) {
      if (!farmerId) {
        return res.status(400).json({
          success: false,
          message: 'Please select an existing farmer.',
          error: 'FARMER_ID_REQUIRED'
        });
      }
      farmer = await Farmer.findById(farmerId);
      if (!farmer) {
        return res.status(404).json({
          success: false,
          message: 'Selected farmer record not found.',
          error: 'FARMER_NOT_FOUND'
        });
      }
      finalFarmerName = farmer.name;
      finalVillage = farmer.village || '';
      finalMobile = farmer.mobileNumber || '';
    } else if (farmerSelectionType === 'NEW') {
      const cleanName = (farmerName || name || '').trim();
      const cleanMobile = (mobileNumber || '').trim();
      const cleanVillage = (village || '').trim();

      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: 'Farmer name is required.',
          error: 'NAME_REQUIRED'
        });
      }

      // Check if farmer already exists by mobile
      if (cleanMobile) {
        farmer = await Farmer.findOne({ mobileNumber: cleanMobile });
      }

      if (!farmer) {
        const newFarmerId = await generateFarmerId();
        let party = null;
        if (cleanMobile) {
          party = await Party.findOne({ primaryMobile: cleanMobile });
          if (!party) {
            const partyCount = await Party.countDocuments();
            party = await Party.create({
              partyId: `PTY-${String(partyCount + 1001)}`,
              name: cleanName,
              primaryMobile: cleanMobile,
              village: cleanVillage,
              address: (address || '').trim(),
              referenceInfo: (reference || '').trim(),
              notes: 'Created via Rice Trading Advance (Inline New Farmer)'
            });
          }
        }

        farmer = await Farmer.create({
          farmerId: newFarmerId,
          partyId: party?._id || null,
          name: cleanName,
          mobileNumber: cleanMobile || '0000000000',
          village: cleanVillage,
          address: (address || '').trim(),
          reference: (reference || '').trim(),
          status: 'ACTIVE'
        });

        if (party) {
          party.linkedAccounts.riceFarmerId = farmer._id;
          await party.save();
        }
      }

      finalFarmerName = farmer.name;
      finalVillage = farmer.village || cleanVillage;
      finalMobile = farmer.mobileNumber || cleanMobile;
    } else if (farmerSelectionType === 'WALKIN') {
      isWalkIn = true;
      finalFarmerName = (farmerName || name || '').trim() || 'সাধারণ কৃষক (Walk-in)';
      finalVillage = (village || '').trim();
      finalMobile = (mobileNumber || '').trim();

      if (finalMobile) {
        farmer = await Farmer.findOne({ mobileNumber: finalMobile });
      }
    }

    const advanceAmount = Number(amount);
    if (!advanceAmount || advanceAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Advance amount must be greater than zero.',
        error: 'INVALID_AMOUNT'
      });
    }

    if (!['CASH', 'ONLINE', 'BANK_TRANSFER'].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Payment method must be CASH, ONLINE, or BANK_TRANSFER.',
        error: 'INVALID_PAYMENT_METHOD'
      });
    }

    if (paymentMethod !== 'CASH' && (!transactionRef || !transactionRef.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Transaction reference (UTR / Ref number) is required for online or bank transfers.',
        error: 'TRANSACTION_REF_REQUIRED'
      });
    }

    const advanceNumber = await generateVoucherNumber('ADV', FarmerAdvance);
    const advance = await FarmerAdvance.create({
      advanceNumber,
      farmerId: farmer?._id || null,
      farmerName: finalFarmerName,
      farmerMobile: finalMobile,
      village: finalVillage,
      isWalkIn,
      advanceDate: advanceDate ? new Date(advanceDate) : new Date(),
      amount: advanceAmount,
      paymentMethod,
      transactionRef: (transactionRef || '').trim(),
      adjustedAmount: 0,
      remainingUnadjusted: advanceAmount,
      status: 'ACTIVE',
      notes: (notes || '').trim(),
      recordedBy: req.user._id
    });

    // Update farmer advance ledger balance if linked to a farmer
    if (farmer) {
      farmer.totalAdvanceGiven = Number(((farmer.totalAdvanceGiven || 0) + advanceAmount).toFixed(2));
      farmer.currentAdvanceBalance = Number(((farmer.currentAdvanceBalance || 0) + advanceAmount).toFixed(2));
      farmer.lastAdvanceDate = advance.advanceDate;
      farmer.lastTransactionDate = advance.advanceDate;
      await farmer.save();
    }

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'FARMER_ADVANCE_DISBURSED',
      entityType: 'FarmerAdvance',
      entityId: advance._id,
      details: {
        advanceNumber,
        farmer: finalFarmerName,
        amount: advanceAmount,
        method: paymentMethod,
        isWalkIn,
        newAdvanceBalance: farmer ? farmer.currentAdvanceBalance : advanceAmount
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: `Advance of ₹${advanceAmount.toLocaleString('en-IN')} disbursed to ${finalFarmerName} successfully.`,
      data: {
        advance,
        farmer,
        currentAdvanceBalance: farmer ? farmer.currentAdvanceBalance : advanceAmount
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get paginated list of farmer advances
 */
const getAdvances = async (req, res, next) => {
  try {
    const { farmerId, status, paymentMethod, page = 1, limit = 25 } = req.query || {};

    const query = {};
    if (farmerId) query.farmerId = farmerId;
    if (status) query.status = status;
    if (paymentMethod) query.paymentMethod = paymentMethod;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [advances, totalCount, totals] = await Promise.all([
      FarmerAdvance.find(query)
        .populate('farmerId', 'farmerId name mobileNumber village currentAdvanceBalance')
        .populate('recordedBy', 'name')
        .sort({ advanceDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      FarmerAdvance.countDocuments(query),
      FarmerAdvance.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalDisbursed: { $sum: '$amount' },
            totalAdjusted: { $sum: '$adjustedAmount' },
            totalUnadjusted: { $sum: '$remainingUnadjusted' }
          }
        }
      ])
    ]);

    const aggregateTotals = totals[0] || { totalDisbursed: 0, totalAdjusted: 0, totalUnadjusted: 0 };

    res.status(200).json({
      success: true,
      data: {
        advances,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum) || 1
        },
        summary: {
          totalDisbursed: Number(aggregateTotals.totalDisbursed.toFixed(2)),
          totalAdjusted: Number(aggregateTotals.totalAdjusted.toFixed(2)),
          totalUnadjusted: Number(aggregateTotals.totalUnadjusted.toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Farmer 360° Profile & Chronological Running Ledger
 */
const getFarmerProfile360 = async (req, res, next) => {
  try {
    const farmer = await Farmer.findById(req.params.id).populate('partyId');
    if (!farmer) {
      return res.status(404).json({
        success: false,
        message: 'Farmer not found.',
        error: 'FARMER_NOT_FOUND'
      });
    }

    const advances = await FarmerAdvance.find({ farmerId: farmer._id }).sort({ advanceDate: -1 });
    const procurements = await PaddyProcurement.find({ farmerId: farmer._id }).sort({ procurementDate: -1 });

    // Build unified chronological running ledger
    const rawEvents = [];

    // Advances Given: Money advanced to farmer (Pre-harvest Debit to farmer)
    advances.forEach((adv) => {
      rawEvents.push({
        _id: adv._id,
        date: adv.advanceDate,
        type: 'ADVANCE_GIVEN',
        referenceNumber: adv.advanceNumber,
        description: `Pre-Harvest Advance (${adv.paymentMethod}${adv.transactionRef ? ' - ' + adv.transactionRef : ''})`,
        debit: adv.amount, // Advance given
        credit: 0,
        status: adv.status,
        notes: adv.notes
      });
    });

    // Paddy Procurements: Paddy supplied by farmer (Credit to farmer)
    procurements.forEach((proc) => {
      rawEvents.push({
        _id: proc._id,
        date: proc.procurementDate,
        type: 'PADDY_PROCURED',
        referenceNumber: proc.procurementNumber,
        description: `Paddy Delivery: ${proc.netWeight} ${proc.inputUnit} (${proc.variety}) @ ₹${proc.ratePerUnit}/${proc.inputUnit}${proc.advanceAdjusted > 0 ? ` [Adv Adjusted: ₹${proc.advanceAdjusted}]` : ''}`,
        debit: proc.instantPaidAmount || 0, // Instant cash paid
        credit: proc.grossPurchaseValue, // Value of paddy supplied
        status: proc.paymentStatus,
        notes: proc.notes,
        remainingDue: proc.remainingPayableDue
      });
    });

    // Sort ascending by date to compute chronological balance
    rawEvents.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let runningAdvance = 0;
    const ledger = rawEvents.map((item) => {
      runningAdvance = Number((runningAdvance + item.debit - item.credit).toFixed(2));
      return {
        ...item,
        runningAdvance
      };
    });

    res.status(200).json({
      success: true,
      data: {
        farmer,
        kpis: {
          totalAdvanceGiven: farmer.totalAdvanceGiven || 0,
          totalAdvanceAdjusted: farmer.totalAdvanceAdjusted || 0,
          currentAdvanceBalance: farmer.currentAdvanceBalance || 0,
          totalPaddySuppliedKg: farmer.totalPaddySuppliedKg || 0,
          totalPaddyQuintals: Number(((farmer.totalPaddySuppliedKg || 0) / 100).toFixed(2)),
          totalProcurementValue: farmer.totalProcurementValue || 0,
          totalPaymentsReceived: farmer.totalPaymentsReceived || 0,
          outstandingPayableBalance: farmer.outstandingPayableBalance || 0,
          advancesCount: advances.length
        },
        advances,
        ledger: [...ledger].reverse(),
        ledgerChronological: ledger
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFarmers,
  getFarmerById,
  createFarmer,
  updateFarmer,
  disburseAdvance,
  getAdvances,
  getFarmerProfile360
};
