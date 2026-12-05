const Purchase = require('../models/Purchase');
const {
  recordPurchase,
  updatePurchase,
  deletePurchase,
  cancelPurchase
} = require('../services/inventoryService');

const getPurchases = async (req, res, next) => {
  try {
    const { categoryId, startDate, endDate, search, page = 1, limit = 25 } = req.query || {};
    const query = {};

    if (categoryId) query.categoryId = categoryId;

    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.purchaseDate.$lte = end;
      }
    }

    if (search) {
      query.$or = [
        { purchaseNumber: { $regex: search, $options: 'i' } },
        { categoryName: { $regex: search, $options: 'i' } },
        { supplierName: { $regex: search, $options: 'i' } },
        { invoiceRefNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [purchases, total, totals] = await Promise.all([
      Purchase.find(query)
        .populate('categoryId', 'name code unit')
        .populate('mahajonId', 'mahajonId name firmName mobileNumber advanceBalance')
        .populate('recordedBy', 'name mobileNumber')
        .sort({ purchaseDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Purchase.countDocuments(query),
      Purchase.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalExpenditure: { $sum: '$totalAmount' },
            totalQty: { $sum: '$quantity' }
          }
        }
      ])
    ]);

    const aggregate = totals[0] || { totalExpenditure: 0, totalQty: 0 };

    res.status(200).json({
      success: true,
      data: {
        purchases,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit)) || 1,
          limit: Number(limit)
        },
        summary: {
          totalExpenditure: Number(aggregate.totalExpenditure.toFixed(2)),
          totalQty: Number(aggregate.totalQty.toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const createPurchaseHandler = async (req, res, next) => {
  try {
    const purchase = await recordPurchase({
      ...req.body,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(201).json({
      success: true,
      message: 'Inward category purchase recorded successfully.',
      data: { purchase }
    });
  } catch (error) {
    next(error);
  }
};

const getPurchaseById = async (req, res, next) => {
  try {
    const purchase = await Purchase.findById(req.params.id)
      .populate('categoryId', 'name code unit')
      .populate('recordedBy', 'name mobileNumber');

    if (!purchase) {
      return res.status(404).json({
        success: false,
        message: 'Purchase record not found.',
        error: 'PURCHASE_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { purchase }
    });
  } catch (error) {
    next(error);
  }
};

const cancelPurchaseHandler = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const purchase = await cancelPurchase({
      purchaseId: req.params.id,
      reason,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Purchase cancelled and category stock reversed successfully.',
      data: { purchase }
    });
  } catch (error) {
    next(error);
  }
};

const updatePurchaseHandler = async (req, res, next) => {
  try {
    const purchase = await updatePurchase({
      purchaseId: req.params.id,
      ...req.body,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Purchase updated and stock recalculated successfully.',
      data: { purchase }
    });
  } catch (error) {
    next(error);
  }
};

const deletePurchaseHandler = async (req, res, next) => {
  try {
    const force = req.query.force === 'true' || req.body?.force === true;
    const result = await deletePurchase({
      purchaseId: req.params.id,
      force,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Purchase deleted successfully.',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPurchases,
  createPurchase: createPurchaseHandler,
  getPurchaseById,
  updatePurchase: updatePurchaseHandler,
  deletePurchase: deletePurchaseHandler,
  cancelPurchase: cancelPurchaseHandler
};
