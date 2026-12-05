const Mahajon = require('../models/Mahajon');
const MahajonAdvance = require('../models/MahajonAdvance');
const Purchase = require('../models/Purchase');
const { logAudit } = require('../services/auditService');
const { parseTransactionDate } = require('../utils/dateUtils');

/**
 * Helper to generate sequential Mahajon ID: MAH-1001
 */
const generateMahajonId = async () => {
  const last = await Mahajon.findOne({ mahajonId: { $regex: /^MAH-/i } })
    .sort({ mahajonId: -1 })
    .select('mahajonId')
    .lean();

  if (last && last.mahajonId) {
    const num = parseInt(last.mahajonId.replace(/^MAH-/i, ''), 10);
    if (!Number.isNaN(num)) {
      return `MAH-${num + 1}`;
    }
  }
  const count = await Mahajon.countDocuments();
  return `MAH-${String(count + 1001)}`;
};

/**
 * Helper to generate sequential Mahajon Advance Voucher Number: MADV-YYYYMM-XXXX
 */
const generateMahajonAdvanceNumber = async () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `MADV-${year}${month}-`;

  const last = await MahajonAdvance.findOne({
    voucherNumber: { $regex: `^${prefix}` }
  })
    .sort({ voucherNumber: -1 })
    .lean();

  if (!last) return `${prefix}0001`;
  const parts = last.voucherNumber.split('-');
  const seq = parseInt(parts[2], 10) || 0;
  return `${prefix}${String(seq + 1).padStart(4, '0')}`;
};

/**
 * 1. List all Mahajons (Wholesalers / Suppliers) with search and KPIs
 */
const getMahajons = async (req, res, next) => {
  try {
    const { search = '', status, hasAdvance, hasPayable, limit = 500 } = req.query || {};
    const query = { businessModule: 'BUSINESS' };

    if (status) query.status = status;
    if (hasAdvance === 'true' || hasAdvance === true) query.advanceBalance = { $gt: 0 };
    if (hasPayable === 'true' || hasPayable === true) query.payableBalance = { $gt: 0 };

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { firmName: { $regex: s, $options: 'i' } },
        { mobileNumber: { $regex: s, $options: 'i' } },
        { mahajonId: { $regex: s, $options: 'i' } },
        { address: { $regex: s, $options: 'i' } }
      ];
    }

    const [mahajons, agg] = await Promise.all([
      Mahajon.find(query)
        .sort({ name: 1 })
        .limit(parseInt(limit, 10) || 500)
        .lean(),
      Mahajon.aggregate([
        { $match: { businessModule: 'BUSINESS', status: 'ACTIVE' } },
        {
          $group: {
            _id: null,
            totalAdvanceBalance: { $sum: '$advanceBalance' },
            totalAdvanceGiven: { $sum: '$totalAdvanceGiven' },
            totalPayableBalance: { $sum: '$payableBalance' },
            totalPurchasesAmount: { $sum: '$totalPurchasesAmount' }
          }
        }
      ])
    ]);

    const summary = agg[0] || {
      totalAdvanceBalance: 0,
      totalAdvanceGiven: 0,
      totalPayableBalance: 0,
      totalPurchasesAmount: 0
    };

    res.status(200).json({
      success: true,
      data: { mahajons, summary }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 2. Create a new Mahajon
 */
const createMahajon = async (req, res, next) => {
  try {
    const { name, firmName = '', mobileNumber = '', address = '', gstNumber = '', notes = '' } = req.body;
    const cleanName = (name || '').trim();
    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Mahajon name is required.',
        error: 'NAME_REQUIRED'
      });
    }

    const cleanMobile = (mobileNumber || '').trim();
    if (cleanMobile) {
      const existing = await Mahajon.findOne({ mobileNumber: cleanMobile, businessModule: 'BUSINESS' });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Mahajon with mobile '${cleanMobile}' already exists (${existing.name}).`,
          error: 'MAHAJON_EXISTS'
        });
      }
    }

    const mahajonId = await generateMahajonId();
    const mahajon = await Mahajon.create({
      mahajonId,
      businessModule: 'BUSINESS',
      name: cleanName,
      firmName: (firmName || '').trim(),
      mobileNumber: cleanMobile,
      address: (address || '').trim(),
      gstNumber: (gstNumber || '').trim().toUpperCase(),
      notes: (notes || '').trim(),
      status: 'ACTIVE'
    });

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'MAHAJON_CREATED',
      entityType: 'Mahajon',
      entityId: mahajon._id,
      details: { mahajonId, name: mahajon.name, firmName: mahajon.firmName },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Mahajon registered successfully.',
      data: { mahajon }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 3. Update a Mahajon
 */
const updateMahajon = async (req, res, next) => {
  try {
    const mahajon = await Mahajon.findById(req.params.id);
    if (!mahajon) {
      return res.status(404).json({
        success: false,
        message: 'Mahajon not found.',
        error: 'MAHAJON_NOT_FOUND'
      });
    }

    const { name, firmName, mobileNumber, address, gstNumber, notes, status } = req.body;
    if (name !== undefined && name.trim()) mahajon.name = name.trim();
    if (firmName !== undefined) mahajon.firmName = firmName.trim();
    if (mobileNumber !== undefined) mahajon.mobileNumber = mobileNumber.trim();
    if (address !== undefined) mahajon.address = address.trim();
    if (gstNumber !== undefined) mahajon.gstNumber = gstNumber.trim().toUpperCase();
    if (notes !== undefined) mahajon.notes = notes.trim();
    if (status) mahajon.status = status;

    await mahajon.save();

    res.status(200).json({
      success: true,
      message: 'Mahajon details updated successfully.',
      data: { mahajon }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 4. Conditional Delete Mahajon
 */
const deleteMahajon = async (req, res, next) => {
  try {
    const mahajon = await Mahajon.findById(req.params.id);
    if (!mahajon) {
      return res.status(404).json({
        success: false,
        message: 'Mahajon not found.',
        error: 'MAHAJON_NOT_FOUND'
      });
    }

    const force = req.query.force === 'true' || req.body?.force === true;
    const [purchasesCount, advancesCount] = await Promise.all([
      Purchase.countDocuments({ mahajonId: mahajon._id, status: { $ne: 'CANCELLED' } }),
      MahajonAdvance.countDocuments({ mahajonId: mahajon._id })
    ]);

    if (
      !force &&
      (purchasesCount > 0 ||
        advancesCount > 0 ||
        (mahajon.advanceBalance || 0) > 0 ||
        (mahajon.payableBalance || 0) > 0)
    ) {
      return res.status(400).json({
        success: false,
        message: `Mahajon '${mahajon.name}' has ${purchasesCount} purchase(s), ${advancesCount} advance voucher(s), ₹${Number(mahajon.advanceBalance || 0).toLocaleString('en-IN')} advance balance, and ₹${Number(mahajon.payableBalance || 0).toLocaleString('en-IN')} payable due. Confirm forced deletion if you still want to delete.`,
        error: 'MAHAJON_HAS_TRANSACTIONS',
        hasTransactions: true
      });
    }

    if (force) {
      await Promise.all([
        Purchase.updateMany({ mahajonId: mahajon._id }, { $set: { mahajonId: null } }),
        MahajonAdvance.deleteMany({ mahajonId: mahajon._id })
      ]);
    }

    await Mahajon.findByIdAndDelete(mahajon._id);

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'MAHAJON_DELETED',
      entityType: 'Mahajon',
      entityId: mahajon._id,
      details: { mahajonId: mahajon.mahajonId, name: mahajon.name, forced: force },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Mahajon '${mahajon.name}' deleted successfully.`,
      data: { mahajonId: mahajon._id }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 5. List Mahajon Advance Vouchers (Shop Owner -> Mahajon)
 */
const getMahajonAdvances = async (req, res, next) => {
  try {
    const { search = '', mahajonId = '', limit = 150 } = req.query || {};
    const query = {};
    if (mahajonId) query.mahajonId = mahajonId;

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { voucherNumber: { $regex: s, $options: 'i' } },
        { mahajonName: { $regex: s, $options: 'i' } },
        { mobileNumber: { $regex: s, $options: 'i' } },
        { mahajonCode: { $regex: s, $options: 'i' } },
        { purpose: { $regex: s, $options: 'i' } }
      ];
    }

    const [advances, agg] = await Promise.all([
      MahajonAdvance.find(query)
        .sort({ advanceDate: -1, createdAt: -1 })
        .limit(parseInt(limit, 10) || 150)
        .populate('mahajonId', 'mahajonId name firmName mobileNumber address advanceBalance totalAdvanceGiven payableBalance')
        .populate('recordedBy', 'name role mobileNumber')
        .lean(),
      MahajonAdvance.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalAdvancesPaid: { $sum: '$amount' },
            totalVouchersCount: { $sum: 1 }
          }
        }
      ])
    ]);

    res.status(200).json({
      success: true,
      data: {
        advances,
        summary: agg[0] || { totalAdvancesPaid: 0, totalVouchersCount: 0 }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 6. Record Advance Payment from Shop Owner to Mahajon
 */
const recordMahajonAdvance = async (req, res, next) => {
  try {
    const {
      mahajonSelectionType = 'EXISTING',
      mahajonId,
      name,
      firmName = '',
      mobileNumber = '',
      address = '',
      advanceDate,
      amount,
      paymentMethod = 'CASH',
      transactionRef = '',
      purpose = '',
      notes = ''
    } = req.body;

    const cleanAmount = Number(amount);
    if (!cleanAmount || cleanAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Advance amount must be greater than zero.',
        error: 'INVALID_AMOUNT'
      });
    }

    let mahajon = null;
    if (mahajonSelectionType === 'EXISTING' || (mahajonId && mahajonSelectionType !== 'NEW')) {
      if (!mahajonId) {
        return res.status(400).json({
          success: false,
          message: 'Please select an existing Mahajon.',
          error: 'MAHAJON_ID_REQUIRED'
        });
      }
      mahajon = await Mahajon.findById(mahajonId);
      if (!mahajon) {
        return res.status(404).json({
          success: false,
          message: 'Selected Mahajon not found.',
          error: 'MAHAJON_NOT_FOUND'
        });
      }
    } else {
      const cleanName = (name || '').trim();
      const cleanMobile = (mobileNumber || '').trim();
      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: 'Mahajon name is required.',
          error: 'NAME_REQUIRED'
        });
      }

      if (cleanMobile) {
        mahajon = await Mahajon.findOne({ mobileNumber: cleanMobile, businessModule: 'BUSINESS' });
      }

      if (!mahajon) {
        const newCode = await generateMahajonId();
        mahajon = await Mahajon.create({
          mahajonId: newCode,
          businessModule: 'BUSINESS',
          name: cleanName,
          firmName: (firmName || '').trim(),
          mobileNumber: cleanMobile,
          address: (address || '').trim(),
          status: 'ACTIVE'
        });
      }
    }

    const voucherNumber = await generateMahajonAdvanceNumber();

    const advance = await MahajonAdvance.create({
      voucherNumber,
      advanceDate: parseTransactionDate(advanceDate),
      mahajonId: mahajon._id,
      mahajonCode: mahajon.mahajonId || '',
      mahajonName: mahajon.name,
      mobileNumber: mahajon.mobileNumber || '',
      address: (address || mahajon.address || '').trim(),
      amount: Number(cleanAmount.toFixed(2)),
      paymentMethod,
      transactionRef: (transactionRef || '').trim(),
      purpose: (purpose || '').trim(),
      notes: (notes || '').trim(),
      recordedBy: req.user?._id || null
    });

    mahajon.advanceBalance = Number(((mahajon.advanceBalance || 0) + cleanAmount).toFixed(2));
    mahajon.totalAdvanceGiven = Number(((mahajon.totalAdvanceGiven || 0) + cleanAmount).toFixed(2));
    mahajon.lastTransactionDate = advance.advanceDate;
    await mahajon.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'MAHAJON_ADVANCE_RECORDED',
      entityType: 'MahajonAdvance',
      entityId: advance._id,
      details: { voucherNumber, mahajonName: mahajon.name, amount: advance.amount, paymentMethod },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    await advance.populate([
      { path: 'mahajonId', select: 'mahajonId name firmName mobileNumber address advanceBalance totalAdvanceGiven' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Mahajon advance voucher recorded successfully.',
      data: { advance, mahajon }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 7. Update Mahajon Advance Voucher
 */
const updateMahajonAdvance = async (req, res, next) => {
  try {
    const advance = await MahajonAdvance.findById(req.params.id);
    if (!advance) {
      return res.status(404).json({
        success: false,
        message: 'Mahajon advance voucher not found.',
        error: 'ADVANCE_NOT_FOUND'
      });
    }

    const { advanceDate, amount, paymentMethod, transactionRef, purpose, notes, address } = req.body;
    const newAmount = amount !== undefined ? Number(amount) : advance.amount;
    if (!newAmount || newAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Advance amount must be greater than zero.',
        error: 'INVALID_AMOUNT'
      });
    }

    const delta = Number((newAmount - (advance.amount || 0)).toFixed(2));
    const mahajon = await Mahajon.findById(advance.mahajonId);

    if (mahajon && delta < 0 && (mahajon.advanceBalance || 0) + delta < -0.01) {
      return res.status(400).json({
        success: false,
        message: `Cannot reduce advance by ₹${Math.abs(delta).toFixed(2)} because part of this advance has already been adjusted against a stock purchase (Available: ₹${Number(mahajon.advanceBalance || 0).toFixed(2)}).`,
        error: 'ADVANCE_ALREADY_USED'
      });
    }

    advance.advanceDate = advanceDate ? parseTransactionDate(advanceDate) : advance.advanceDate;
    advance.amount = Number(newAmount.toFixed(2));
    if (paymentMethod) advance.paymentMethod = paymentMethod;
    if (transactionRef !== undefined) advance.transactionRef = (transactionRef || '').trim();
    if (purpose !== undefined) advance.purpose = (purpose || '').trim();
    if (notes !== undefined) advance.notes = (notes || '').trim();
    if (address !== undefined) advance.address = (address || '').trim();
    await advance.save();

    if (mahajon) {
      mahajon.advanceBalance = Math.max(0, Number(((mahajon.advanceBalance || 0) + delta).toFixed(2)));
      mahajon.totalAdvanceGiven = Math.max(0, Number(((mahajon.totalAdvanceGiven || 0) + delta).toFixed(2)));
      await mahajon.save();
    }

    await advance.populate([
      { path: 'mahajonId', select: 'mahajonId name firmName mobileNumber address advanceBalance totalAdvanceGiven' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Mahajon advance voucher updated successfully.',
      data: { advance }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 8. Delete Mahajon Advance Voucher
 */
const deleteMahajonAdvance = async (req, res, next) => {
  try {
    const advance = await MahajonAdvance.findById(req.params.id);
    if (!advance) {
      return res.status(404).json({
        success: false,
        message: 'Mahajon advance voucher not found.',
        error: 'ADVANCE_NOT_FOUND'
      });
    }

    const force = req.query.force === 'true';
    const mahajon = await Mahajon.findById(advance.mahajonId);

    if (mahajon && (mahajon.advanceBalance || 0) + 0.01 < advance.amount && !force) {
      const usedAmt = Number(Math.max(0, advance.amount - (mahajon.advanceBalance || 0)).toFixed(2));
      return res.status(400).json({
        success: false,
        message: `₹${usedAmt.toLocaleString('en-IN')} of this advance has already been adjusted in stock purchases (Remaining advance: ₹${Number(mahajon.advanceBalance || 0).toLocaleString('en-IN')}). Force delete anyway?`,
        error: 'ADVANCE_ALREADY_USED',
        hasUsedAmount: true
      });
    }

    if (mahajon) {
      mahajon.advanceBalance = Math.max(0, Number(((mahajon.advanceBalance || 0) - advance.amount).toFixed(2)));
      mahajon.totalAdvanceGiven = Math.max(0, Number(((mahajon.totalAdvanceGiven || 0) - advance.amount).toFixed(2)));
      await mahajon.save();
    }

    await MahajonAdvance.findByIdAndDelete(advance._id);

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'MAHAJON_ADVANCE_DELETED',
      entityType: 'MahajonAdvance',
      entityId: advance._id,
      details: { voucherNumber: advance.voucherNumber, mahajonName: advance.mahajonName, amount: advance.amount, forced: force },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Mahajon advance voucher '${advance.voucherNumber}' deleted successfully.`,
      data: { advanceId: advance._id }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMahajons,
  createMahajon,
  updateMahajon,
  deleteMahajon,
  getMahajonAdvances,
  recordMahajonAdvance,
  updateMahajonAdvance,
  deleteMahajonAdvance
};
