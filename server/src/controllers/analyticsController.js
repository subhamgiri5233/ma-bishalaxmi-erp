const mongoose = require('mongoose');
const Sale = require('../models/Sale');
const Purchase = require('../models/Purchase');
const Category = require('../models/Category');
const Customer = require('../models/Customer');
const { ensureCustomerModuleSeparation } = require('./customerController');

// Helper to calculate start and end dates based on filter preset in Asia/Kolkata
const getDateRange = (range = 'thismonth', customStart, customEnd) => {
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);

  switch (range.toLowerCase()) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;

    case 'yesterday':
      start.setDate(now.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(now.getDate() - 1);
      end.setHours(23, 59, 59, 999);
      break;

    case 'last7days':
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;

    case 'thismonth':
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;

    case 'lastmonth':
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      break;

    case 'thisyear':
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;

    case 'custom':
      if (customStart) {
        start = new Date(customStart);
        start.setHours(0, 0, 0, 0);
      } else {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
      }
      if (customEnd) {
        end = new Date(customEnd);
        end.setHours(23, 59, 59, 999);
      } else {
        end.setHours(23, 59, 59, 999);
      }
      break;

    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;
  }

  return { start, end };
};

// 1. TOP KPI SUMMARY AGGREGATION
const getKPISummary = async (req, res, next) => {
  try {
    await ensureCustomerModuleSeparation();

    const { range = 'thismonth', startDate, endDate } = req.query || {};
    const { start, end } = getDateRange(range, startDate, endDate);

    const [salesAgg, purchaseAgg, categoryStats, customerStats] = await Promise.all([
      // Aggregation on Sales
      Sale.aggregate([
        {
          $match: {
            status: 'COMPLETED',
            salesDate: { $gte: start, $lte: end }
          }
        },
        {
          $group: {
            _id: null,
            totalSalesRevenue: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
            totalCogs: { $sum: '$totalCogs' },
            estimatedGrossProfit: { $sum: { $ifNull: ['$grossProfit', '$estimatedGrossProfit'] } },
            totalPaid: { $sum: '$amountPaid' },
            totalDue: { $sum: '$dueAmount' },
            salesCount: { $sum: 1 },
            totalItemsSold: { $sum: { $ifNull: ['$quantity', '$totalQuantity'] } }
          }
        }
      ]),

      // Aggregation on Purchases
      Purchase.aggregate([
        {
          $match: {
            status: 'COMPLETED',
            purchaseDate: { $gte: start, $lte: end }
          }
        },
        {
          $group: {
            _id: null,
            totalPurchaseAmount: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
            purchasesCount: { $sum: 1 },
            totalItemsPurchased: { $sum: { $ifNull: ['$quantity', '$totalQuantity'] } }
          }
        }
      ]),

      // Aggregate on Current Category Inventory
      Category.aggregate([
        { $match: { status: 'ACTIVE' } },
        {
          $group: {
            _id: null,
            totalCategories: { $sum: 1 },
            totalStockQuantity: { $sum: '$currentStock' },
            totalStockValuation: {
              $sum: { $multiply: ['$currentStock', '$averagePurchaseRate'] }
            },
            lowStockCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ['$currentStock', 0] },
                      { $lte: ['$currentStock', '$minimumStockAlert'] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            outOfStockCount: {
              $sum: {
                $cond: [{ $lte: ['$currentStock', 0] }, 1, 0]
              }
            }
          }
        }
      ]),

      // Aggregate on Enterprise Customer Outstanding Dues only (exclude Jewellery)
      Customer.aggregate([
        {
          $match: {
            status: 'ACTIVE',
            businessModule: 'BUSINESS',
            name: {
              $nin: [
                'Walk-in Customer',
                'সাধারণ নগদ গ্রাহক',
                'সাধারণ গ্রাহক (Walk-in)',
                'সাধারণ গ্রাহক (Walk-in Customer)'
              ]
            }
          }
        },
        {
          $group: {
            _id: null,
            totalOutstandingDue: { $sum: '$outstandingBalance' },
            customersWithDueCount: {
              $sum: { $cond: [{ $gt: ['$outstandingBalance', 0] }, 1, 0] }
            }
          }
        }
      ])
    ]);

    const salesData = salesAgg[0] || {
      totalSalesRevenue: 0,
      totalCogs: 0,
      estimatedGrossProfit: 0,
      totalPaid: 0,
      totalDue: 0,
      salesCount: 0,
      totalItemsSold: 0
    };

    const purchaseData = purchaseAgg[0] || {
      totalPurchaseAmount: 0,
      purchasesCount: 0,
      totalItemsPurchased: 0
    };

    const invData = categoryStats[0] || {
      totalCategories: 0,
      totalStockQuantity: 0,
      totalStockValuation: 0,
      lowStockCount: 0,
      outOfStockCount: 0
    };

    const custData = customerStats[0] || {
      totalOutstandingDue: 0,
      customersWithDueCount: 0
    };

    res.status(200).json({
      success: true,
      data: {
        range,
        dateRange: { start, end },
        kpis: {
          totalPurchaseAmount: Number(purchaseData.totalPurchaseAmount.toFixed(2)),
          totalSalesRevenue: Number(salesData.totalSalesRevenue.toFixed(2)),
          costOfGoodsSold: Number(salesData.totalCogs.toFixed(2)),
          estimatedGrossProfit: Number(salesData.estimatedGrossProfit.toFixed(2)),
          totalPaid: Number(salesData.totalPaid.toFixed(2)),
          totalDueAdded: Number(salesData.totalDue.toFixed(2)),
          totalOutstandingDue: Number(custData.totalOutstandingDue.toFixed(2)),
          customersWithDueCount: custData.customersWithDueCount,
          totalCategories: invData.totalCategories,
          totalProducts: invData.totalCategories, // Alias for backward compatibility
          totalStockQuantity: Number(invData.totalStockQuantity.toFixed(2)),
          totalStockValuation: Number(invData.totalStockValuation.toFixed(2)),
          lowStockProducts: invData.lowStockCount,
          outOfStockProducts: invData.outOfStockCount,
          salesCount: salesData.salesCount,
          purchasesCount: purchaseData.purchasesCount
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// 2. SALES VS PROFIT TREND (TIME-SERIES)
const getSalesTrend = async (req, res, next) => {
  try {
    const { range = 'thismonth', startDate, endDate, interval = 'daily' } = req.query || {};
    const { start, end } = getDateRange(range, startDate, endDate);

    let format = '%Y-%m-%d';
    if (interval === 'monthly') format = '%Y-%m';
    if (interval === 'yearly') format = '%Y';

    const trend = await Sale.aggregate([
      {
        $match: {
          status: 'COMPLETED',
          salesDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format, date: '$salesDate', timezone: 'Asia/Kolkata' } },
          revenue: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
          cogs: { $sum: '$totalCogs' },
          profit: { $sum: { $ifNull: ['$grossProfit', '$estimatedGrossProfit'] } },
          orders: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          revenue: { $round: ['$revenue', 2] },
          cogs: { $round: ['$cogs', 2] },
          profit: { $round: ['$profit', 2] },
          orders: 1
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: { trend }
    });
  } catch (error) {
    next(error);
  }
};

// 3. PURCHASE EXPENDITURES TREND
const getPurchaseTrend = async (req, res, next) => {
  try {
    const { range = 'thismonth', startDate, endDate, interval = 'daily' } = req.query || {};
    const { start, end } = getDateRange(range, startDate, endDate);

    let format = '%Y-%m-%d';
    if (interval === 'monthly') format = '%Y-%m';
    if (interval === 'yearly') format = '%Y';

    const trend = await Purchase.aggregate([
      {
        $match: {
          status: 'COMPLETED',
          purchaseDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format, date: '$purchaseDate', timezone: 'Asia/Kolkata' } },
          amount: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
          quantity: { $sum: { $ifNull: ['$quantity', '$totalQuantity'] } },
          vouchers: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          amount: { $round: ['$amount', 2] },
          quantity: { $round: ['$quantity', 2] },
          vouchers: 1
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: { trend }
    });
  } catch (error) {
    next(error);
  }
};

// 4. TOP SELLING CATEGORIES
const getTopProducts = async (req, res, next) => {
  try {
    const { range = 'thismonth', startDate, endDate, limit = 5, by = 'quantity' } = req.query || {};
    const { start, end } = getDateRange(range, startDate, endDate);

    const sortField = by === 'revenue' ? 'totalRevenue' : 'quantitySold';

    const topCategories = await Sale.aggregate([
      {
        $match: {
          status: 'COMPLETED',
          salesDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: '$categoryId',
          name: { $first: '$categoryName' },
          unit: { $first: '$unit' },
          quantitySold: { $sum: '$quantity' },
          totalRevenue: { $sum: '$totalAmount' },
          totalProfit: { $sum: '$grossProfit' }
        }
      },
      { $sort: { [sortField]: -1 } },
      { $limit: Number(limit) },
      {
        $project: {
          _id: 1,
          name: { $ifNull: ['$name', 'Category'] },
          unit: { $ifNull: ['$unit', 'Unit'] },
          quantitySold: { $round: ['$quantitySold', 2] },
          totalRevenue: { $round: ['$totalRevenue', 2] },
          totalProfit: { $round: ['$totalProfit', 2] }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: { topProducts: topCategories }
    });
  } catch (error) {
    next(error);
  }
};

// 5. CATEGORY DISTRIBUTION (SALES & INVENTORY)
const getCategoryDistribution = async (req, res, next) => {
  try {
    const { range = 'thismonth', startDate, endDate } = req.query || {};
    const { start, end } = getDateRange(range, startDate, endDate);

    // Sales by Category
    const salesByCategory = await Sale.aggregate([
      {
        $match: {
          status: 'COMPLETED',
          salesDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: '$categoryId',
          name: { $first: '$categoryName' },
          revenue: { $sum: '$totalAmount' },
          quantity: { $sum: '$quantity' }
        }
      },
      { $sort: { revenue: -1 } },
      {
        $project: {
          _id: 1,
          name: { $ifNull: ['$name', 'General'] },
          revenue: { $round: ['$revenue', 2] },
          quantity: { $round: ['$quantity', 2] }
        }
      }
    ]);

    // Inventory Valuation by Category
    const inventoryByCategory = await Category.aggregate([
      { $match: { status: 'ACTIVE' } },
      {
        $project: {
          _id: 1,
          name: '$name',
          totalStock: { $round: ['$currentStock', 2] },
          totalValuation: {
            $round: [{ $multiply: ['$currentStock', '$averagePurchaseRate'] }, 2]
          },
          unit: '$unit'
        }
      },
      { $sort: { totalValuation: -1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        salesByCategory,
        inventoryByCategory
      }
    });
  } catch (error) {
    next(error);
  }
};

// 6. URGENT LOW STOCK ALERTS
const getLowStockAlerts = async (req, res, next) => {
  try {
    const categories = await Category.find({
      status: 'ACTIVE',
      $expr: { $lte: ['$currentStock', '$minimumStockAlert'] }
    })
      .sort({ currentStock: 1 })
      .limit(10);

    const formattedAlerts = categories.map((c) => ({
      _id: c._id,
      name: c.name,
      productCode: c.code,
      categoryName: c.name,
      currentStock: c.currentStock,
      minimumStockLevel: c.minimumStockAlert,
      unit: c.unit,
      isOutOfStock: c.currentStock <= 0,
      stockValue: Number(((c.currentStock || 0) * (c.averagePurchaseRate || 0)).toFixed(2))
    }));

    res.status(200).json({
      success: true,
      data: { alerts: formattedAlerts }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getKPISummary,
  getSalesTrend,
  getPurchaseTrend,
  getTopProducts,
  getCategoryDistribution,
  getLowStockAlerts
};
