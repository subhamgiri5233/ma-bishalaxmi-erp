const Payment = require('../models/Payment');
const Customer = require('../models/Customer');
const Sale = require('../models/Sale');
const { generateVoucherNumber } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

/**
 * Record a Customer Due Collection Payment
 */
const recordPayment = async (req, res, next) => {
  try {
    const {
      customerId,
      amount,
      paymentMode,
      utrNumber,
      receivedBy,
      signatureData,
      paymentDate,
      notes
    } = req.body;

    if (!customerId) {
      return res.status(400).json({
        success: false,
        message: 'Customer ID is required.',
        error: 'CUSTOMER_ID_REQUIRED'
      });
    }

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: 'CUSTOMER_NOT_FOUND'
      });
    }

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be greater than zero.',
        error: 'INVALID_AMOUNT'
      });
    }

    if (payAmount > (customer.outstandingBalance || 0)) {
      return res.status(400).json({
        success: false,
        message: `Payment amount (₹${payAmount}) cannot exceed outstanding due balance (₹${customer.outstandingBalance}).`,
        error: 'AMOUNT_EXCEEDS_DUE'
      });
    }

    if (!['ONLINE', 'CASH'].includes(paymentMode)) {
      return res.status(400).json({
        success: false,
        message: 'Payment mode must be either ONLINE or CASH.',
        error: 'INVALID_PAYMENT_MODE'
      });
    }

    if (paymentMode === 'ONLINE' && (!utrNumber || !utrNumber.trim())) {
      return res.status(400).json({
        success: false,
        message: 'UTR / Transaction Reference number is required for online payments.',
        error: 'UTR_REQUIRED'
      });
    }

    const receiptNumber = await generateVoucherNumber('PAY', Payment);
    const payment = await Payment.create({
      receiptNumber,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      customerId: customer._id,
      customerName: customer.name,
      customerMobile: customer.mobileNumber,
      amount: payAmount,
      paymentMode,
      paymentSource: 'DUE_COLLECTION',
      utrNumber: utrNumber ? utrNumber.trim() : '',
      receivedBy: receivedBy ? receivedBy.trim() : req.user.name,
      signatureData: signatureData || '',
      notes: notes ? notes.trim() : '',
      recordedBy: req.user._id
    });

    // Update Customer Khata balance
    customer.outstandingBalance = Number(((customer.outstandingBalance || 0) - payAmount).toFixed(2));
    customer.totalAmountPaid = Number(((customer.totalAmountPaid || 0) + payAmount).toFixed(2));
    customer.lastPaymentDate = payment.paymentDate;
    await customer.save();

    // Allocate payment against customer's unpaid credit sales in FIFO order
    let unallocated = payAmount;
    const unpaidSales = await Sale.find({
      customerId: customer._id,
      status: 'COMPLETED',
      dueAmount: { $gt: 0 }
    }).sort({ salesDate: 1, createdAt: 1 });

    for (const s of unpaidSales) {
      if (unallocated <= 0) break;
      const alloc = Math.min(unallocated, s.dueAmount);
      s.amountPaid = Number(((s.amountPaid || 0) + alloc).toFixed(2));
      s.dueAmount = Number(((s.dueAmount || 0) - alloc).toFixed(2));
      if (s.creditDetails) {
        s.creditDetails.remainingDue = s.dueAmount;
        s.creditDetails.paidNow = Number(((s.creditDetails.paidNow || 0) + alloc).toFixed(2));
      }
      await s.save();
      unallocated = Number((unallocated - alloc).toFixed(2));
    }

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PAYMENT_COLLECTED',
      entityType: 'Payment',
      entityId: payment._id,
      details: {
        receiptNumber,
        customer: customer.name,
        amount: payAmount,
        mode: paymentMode,
        remainingDue: customer.outstandingBalance
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Payment recorded successfully.',
      data: {
        payment,
        remainingDue: customer.outstandingBalance
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get paginated payments list
 */
const getPayments = async (req, res, next) => {
  try {
    const {
      customerId,
      paymentMode,
      search,
      startDate,
      endDate,
      page = 1,
      limit = 25
    } = req.query || {};

    const query = {};

    if (customerId) query.customerId = customerId;
    if (paymentMode) query.paymentMode = paymentMode;

    if (startDate || endDate) {
      query.paymentDate = {};
      if (startDate) query.paymentDate.$gte = new Date(startDate);
      if (endDate) query.paymentDate.$lte = new Date(endDate);
    }

    if (search) {
      query.$or = [
        { receiptNumber: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { utrNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [payments, totalCount, totals] = await Promise.all([
      Payment.find(query).sort({ paymentDate: -1 }).skip(skip).limit(limitNum),
      Payment.countDocuments(query),
      Payment.aggregate([
        { $match: query },
        { $group: { _id: null, totalCollected: { $sum: '$amount' } } }
      ])
    ]);

    const totalCollected = totals[0]?.totalCollected || 0;

    res.status(200).json({
      success: true,
      data: {
        payments,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum) || 1
        },
        summary: {
          totalCollected: Number(totalCollected.toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get payment receipt details by ID
 */
const getPaymentById = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('customerId', 'customerId name mobileNumber address outstandingBalance')
      .populate('recordedBy', 'name role');

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment receipt not found.',
        error: 'PAYMENT_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { payment }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  recordPayment,
  getPayments,
  getPaymentById
};

