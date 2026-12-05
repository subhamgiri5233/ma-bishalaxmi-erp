const Sale = require('../models/Sale');
const {
  recordSale,
  updateSale,
  deleteSale,
  cancelSale
} = require('../services/inventoryService');

const getSales = async (req, res, next) => {
  try {
    const {
      customerId,
      categoryId,
      paymentType,
      paymentMethod,
      startDate,
      endDate,
      search,
      page = 1,
      limit = 25
    } = req.query || {};

    const query = {};

    if (customerId) query.customerId = customerId;
    if (categoryId) query.categoryId = categoryId;
    if (paymentType) query.paymentType = paymentType;
    if (paymentMethod) query.paymentMethod = paymentMethod;

    if (startDate || endDate) {
      query.salesDate = {};
      if (startDate) query.salesDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.salesDate.$lte = end;
      }
    }

    if (search) {
      query.$or = [
        { invoiceNumber: { $regex: search, $options: 'i' } },
        { customerCode: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { customerMobile: { $regex: search, $options: 'i' } },
        { categoryName: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [sales, total, totals] = await Promise.all([
      Sale.find(query)
        .populate('customerId', 'customerId name mobileNumber advanceBalance')
        .populate('categoryId', 'name code unit')
        .populate('recordedBy', 'name mobileNumber')
        .sort({ salesDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Sale.countDocuments(query),
      Sale.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalAmount' },
            totalAmountPaid: { $sum: '$amountPaid' },
            totalDueAmount: { $sum: '$dueAmount' },
            totalGrossProfit: { $sum: '$grossProfit' },
            totalQty: { $sum: '$quantity' }
          }
        }
      ])
    ]);

    const aggregate = totals[0] || {
      totalRevenue: 0,
      totalAmountPaid: 0,
      totalDueAmount: 0,
      totalGrossProfit: 0,
      totalQty: 0
    };

    res.status(200).json({
      success: true,
      data: {
        sales,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit)) || 1,
          limit: Number(limit)
        },
        summary: {
          totalRevenue: Number(aggregate.totalRevenue.toFixed(2)),
          totalAmountPaid: Number(aggregate.totalAmountPaid.toFixed(2)),
          totalDueAmount: Number(aggregate.totalDueAmount.toFixed(2)),
          totalGrossProfit: Number(aggregate.totalGrossProfit.toFixed(2)),
          totalQty: Number(aggregate.totalQty.toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const createSaleHandler = async (req, res, next) => {
  try {
    const sale = await recordSale({
      ...req.body,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(201).json({
      success: true,
      message: 'Sale transaction recorded successfully.',
      data: { sale }
    });
  } catch (error) {
    next(error);
  }
};

const getSaleById = async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('customerId', 'customerId name mobileNumber address outstandingBalance')
      .populate('categoryId', 'name code unit currentStock')
      .populate('recordedBy', 'name mobileNumber');

    if (!sale) {
      return res.status(404).json({
        success: false,
        message: 'Sale record not found.',
        error: 'SALE_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { sale }
    });
  } catch (error) {
    next(error);
  }
};

const cancelSaleHandler = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const sale = await cancelSale({
      saleId: req.params.id,
      reason,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Sale cancelled, category stock restored, and customer balance adjusted.',
      data: { sale }
    });
  } catch (error) {
    next(error);
  }
};

const updateSaleHandler = async (req, res, next) => {
  try {
    const sale = await updateSale({
      saleId: req.params.id,
      ...req.body,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Sale updated, stock and customer balance adjusted successfully.',
      data: { sale }
    });
  } catch (error) {
    next(error);
  }
};

const deleteSaleHandler = async (req, res, next) => {
  try {
    const result = await deleteSale({
      saleId: req.params.id,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Sale deleted and stock/customer balance restored.',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSales,
  createSale: createSaleHandler,
  getSaleById,
  updateSale: updateSaleHandler,
  deleteSale: deleteSaleHandler,
  cancelSale: cancelSaleHandler
};
