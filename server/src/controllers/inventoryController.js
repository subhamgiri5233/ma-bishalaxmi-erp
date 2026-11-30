const Category = require('../models/Category');
const StockMovement = require('../models/StockMovement');
const StockAdjustment = require('../models/StockAdjustment');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const { recordAdjustment } = require('../services/inventoryService');

const getInventoryOverview = async (req, res, next) => {
  try {
    const { stockStatus, search } = req.query || {};
    const query = { status: 'ACTIVE' };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } }
      ];
    }

    if (stockStatus) {
      if (stockStatus === 'OUT_OF_STOCK') {
        query.currentStock = { $lte: 0 };
      } else if (stockStatus === 'LOW_STOCK') {
        query.currentStock = { $gt: 0 };
        query.$expr = { $lte: ['$currentStock', '$minimumStockAlert'] };
      } else if (stockStatus === 'IN_STOCK') {
        query.$expr = { $gt: ['$currentStock', '$minimumStockAlert'] };
      }
    }

    const categories = await Category.find(query).sort({ name: 1 });

    // Aggregate lifetime purchased and sold quantities per category
    const [purchasedTotals, soldTotals] = await Promise.all([
      Purchase.aggregate([
        { $match: { status: 'COMPLETED' } },
        {
          $group: {
            _id: '$categoryId',
            totalPurchasedQty: { $sum: '$quantity' },
            totalPurchasedAmount: { $sum: '$totalAmount' }
          }
        }
      ]),
      Sale.aggregate([
        { $match: { status: 'COMPLETED' } },
        {
          $group: {
            _id: '$categoryId',
            totalSoldQty: { $sum: '$quantity' },
            totalSoldAmount: { $sum: '$totalAmount' }
          }
        }
      ])
    ]);

    const purchasedMap = {};
    purchasedTotals.forEach((p) => {
      purchasedMap[p._id.toString()] = p;
    });

    const soldMap = {};
    soldTotals.forEach((s) => {
      soldMap[s._id.toString()] = s;
    });

    let totalValuation = 0;
    let totalStockQty = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const items = categories.map((c) => {
      const stock = c.currentStock || 0;
      const minAlert = c.minimumStockAlert || 10;
      const avgRate = c.averagePurchaseRate || 0;
      const val = Number((stock * avgRate).toFixed(2));

      totalValuation += val;
      totalStockQty += stock;

      let status = 'IN_STOCK';
      if (stock <= 0) {
        status = 'OUT_OF_STOCK';
        outOfStockCount++;
      } else if (stock <= minAlert) {
        status = 'LOW_STOCK';
        lowStockCount++;
      }

      const pData = purchasedMap[c._id.toString()] || { totalPurchasedQty: 0, totalPurchasedAmount: 0 };
      const sData = soldMap[c._id.toString()] || { totalSoldQty: 0, totalSoldAmount: 0 };

      return {
        _id: c._id,
        name: c.name,
        code: c.code,
        category: c.name,
        unit: c.unit,
        currentStock: stock,
        minimumStockLevel: minAlert,
        averagePurchaseRate: avgRate,
        latestPurchaseRate: c.latestPurchaseRate || 0,
        stockValuation: val,
        stockValue: val,
        stockStatus: status,
        totalPurchasedQty: Number(pData.totalPurchasedQty.toFixed(2)),
        totalPurchasedAmount: Number(pData.totalPurchasedAmount.toFixed(2)),
        totalSoldQty: Number(sData.totalSoldQty.toFixed(2)),
        totalSoldAmount: Number(sData.totalSoldAmount.toFixed(2))
      };
    });

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalCategories: categories.length,
          totalProducts: categories.length, // Alias for backward compatibility
          totalStockValuation: Number(totalValuation.toFixed(2)),
          overallStockValue: Number(totalValuation.toFixed(2)),
          totalStockQuantity: Number(totalStockQty.toFixed(2)),
          lowStockCount,
          outOfStockCount
        },
        items
      }
    });
  } catch (error) {
    next(error);
  }
};

const getStockMovements = async (req, res, next) => {
  try {
    const { categoryId, movementType, startDate, endDate, page = 1, limit = 50 } = req.query || {};
    const query = {};

    if (categoryId) query.categoryId = categoryId;
    if (movementType) query.movementType = movementType;

    if (startDate || endDate) {
      query.movementDate = {};
      if (startDate) query.movementDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.movementDate.$lte = end;
      }
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [movements, total] = await Promise.all([
      StockMovement.find(query)
        .populate('categoryId', 'name code unit')
        .populate('performedBy', 'name role')
        .sort({ movementDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      StockMovement.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        movements,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit)) || 1,
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const createAdjustmentHandler = async (req, res, next) => {
  try {
    const adjustment = await recordAdjustment({
      ...req.body,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(201).json({
      success: true,
      message: 'Stock adjustment recorded successfully.',
      data: { adjustment }
    });
  } catch (error) {
    next(error);
  }
};

const getStockAdjustments = async (req, res, next) => {
  try {
    const { categoryId, adjustmentType, page = 1, limit = 50 } = req.query || {};
    const query = {};

    if (categoryId) query.categoryId = categoryId;
    if (adjustmentType) query.adjustmentType = adjustmentType;

    const skip = (Number(page) - 1) * Number(limit);
    const [adjustments, total] = await Promise.all([
      StockAdjustment.find(query)
        .populate('categoryId', 'name code unit')
        .populate('approvedBy', 'name role')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      StockAdjustment.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        adjustments,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit)) || 1,
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getInventoryOverview,
  getStockMovements,
  getStockLedger: getStockMovements,
  getStockAdjustments,
  createAdjustment: createAdjustmentHandler,
  createStockAdjustment: createAdjustmentHandler
};
