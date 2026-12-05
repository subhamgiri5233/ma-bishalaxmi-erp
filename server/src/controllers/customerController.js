const Customer = require('../models/Customer');
const EnterpriseCustomerAdvance = require('../models/EnterpriseCustomerAdvance');
const Sale = require('../models/Sale');
const Payment = require('../models/Payment');
const JewelleryBill = require('../models/JewelleryBill');
const JewelleryAdvance = require('../models/JewelleryAdvance');
const { generateCustomerId } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');
const { parseTransactionDate } = require('../utils/dateUtils');

let moduleSeparationChecked = false;

/**
 * Ensures Customer records are cleanly assigned to 'JEWELLERY' or 'BUSINESS'
 * without cross-module due mixing (including legacy or JCUST- prefixed accounts).
 */
const ensureCustomerModuleSeparation = async () => {
  if (moduleSeparationChecked) return;
  try {
    // 1. Any JCUST- customer must always belong to JEWELLERY
    await Customer.updateMany(
      { customerId: { $regex: /^JCUST-/i }, businessModule: { $ne: 'JEWELLERY' } },
      { $set: { businessModule: 'JEWELLERY' } }
    );

    // 2. Check customers with Jewellery bills/advances (or missing/default businessModule)
    const [untagged, jewelleryBillCustIds, jewelleryAdvCustIds] = await Promise.all([
      Customer.find({
        $or: [
          { businessModule: { $exists: false } },
          { businessModule: null },
          { businessModule: '' }
        ]
      })
        .select('_id')
        .lean(),
      JewelleryBill.distinct('customerId', { customerId: { $ne: null } }),
      JewelleryAdvance.distinct('customerId', { customerId: { $ne: null } })
    ]);

    const jewelleryLinkedIds = [
      ...new Set([
        ...jewelleryBillCustIds.map((id) => String(id)),
        ...jewelleryAdvCustIds.map((id) => String(id))
      ])
    ];

    const candidateIds = [
      ...new Set([
        ...untagged.map((c) => String(c._id)),
        ...jewelleryLinkedIds
      ])
    ];

    if (candidateIds.length > 0) {
      const [saleCustIds] = await Promise.all([
        Sale.distinct('customerId', { customerId: { $in: candidateIds } })
      ]);

      const saleSet = new Set(saleCustIds.map((id) => String(id)));
      const jewellerySet = new Set(jewelleryLinkedIds);

      const jewelleryOnlyIds = candidateIds.filter((id) => jewellerySet.has(id) && !saleSet.has(id));
      const businessIds = untagged
        .map((c) => String(c._id))
        .filter((id) => !jewelleryOnlyIds.includes(id));

      if (jewelleryOnlyIds.length > 0) {
        await Customer.updateMany(
          { _id: { $in: jewelleryOnlyIds }, businessModule: { $ne: 'JEWELLERY' } },
          { $set: { businessModule: 'JEWELLERY' } }
        );
      }
      if (businessIds.length > 0) {
        await Customer.updateMany(
          { _id: { $in: businessIds } },
          { $set: { businessModule: 'BUSINESS' } }
        );
      }
    }
    moduleSeparationChecked = true;
  } catch (err) {
    console.error('Customer module separation check error:', err.message);
  }
};

/**
 * Get paginated customers list with search and debt filtering (strictly section-isolated)
 */
const getCustomers = async (req, res, next) => {
  try {
    await ensureCustomerModuleSeparation();

    const { search, status, hasDue, businessModule = 'BUSINESS', page = 1, limit = 25, sort = 'name' } = req.query || {};

    const targetModule = businessModule === 'JEWELLERY' ? 'JEWELLERY' : 'BUSINESS';
    const query = {
      businessModule: targetModule,
      name: {
        $nin: ['Walk-in Customer', 'সাধারণ নগদ গ্রাহক', 'সাধারণ গ্রাহক (Walk-in)', 'সাধারণ গ্রাহক (Walk-in Customer)']
      }
    };

    if (status) query.status = status;
    if (hasDue === 'true' || hasDue === true) {
      query.outstandingBalance = { $gt: 0 };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { mobileNumber: { $regex: search, $options: 'i' } },
        { customerId: { $regex: search, $options: 'i' } }
      ];
    }

    const sortOptions = {};
    if (sort === 'balance_desc') {
      sortOptions.outstandingBalance = -1;
    } else if (sort === 'balance_asc') {
      sortOptions.outstandingBalance = 1;
    } else if (sort === 'recent') {
      sortOptions.updatedAt = -1;
    } else {
      sortOptions.name = 1;
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [customers, totalCount, totals] = await Promise.all([
      Customer.find(query).sort(sortOptions).skip(skip).limit(limitNum),
      Customer.countDocuments(query),
      Customer.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalDueSum: { $sum: '$outstandingBalance' },
            totalSalesSum: { $sum: '$totalPurchasesAmount' },
            totalPaidSum: { $sum: '$totalAmountPaid' },
            totalAdvanceSum: { $sum: '$advanceBalance' }
          }
        }
      ])
    ]);

    const aggregateTotals = totals[0] || {
      totalDueSum: 0,
      totalSalesSum: 0,
      totalPaidSum: 0,
      totalAdvanceSum: 0
    };

    res.status(200).json({
      success: true,
      data: {
        customers,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum) || 1
        },
        summary: {
          totalDueSum: Number(aggregateTotals.totalDueSum.toFixed(2)),
          totalSalesSum: Number(aggregateTotals.totalSalesSum.toFixed(2)),
          totalPaidSum: Number(aggregateTotals.totalPaidSum.toFixed(2)),
          totalAdvanceSum: Number(aggregateTotals.totalAdvanceSum.toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get customer by ID
 */
const getCustomerById = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: 'CUSTOMER_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { customer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new Customer
 */
const createCustomer = async (req, res, next) => {
  try {
    const { name, mobileNumber, address, notes, businessModule = 'BUSINESS' } = req.body;
    const targetModule = businessModule === 'JEWELLERY' ? 'JEWELLERY' : 'BUSINESS';

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Customer name is required.',
        error: 'NAME_REQUIRED'
      });
    }

    const customerId = await generateCustomerId(targetModule);
    const customer = await Customer.create({
      customerId,
      businessModule: targetModule,
      name: name.trim(),
      mobileNumber: (mobileNumber || '').trim(),
      address: (address || '').trim(),
      notes: (notes || '').trim(),
      status: 'ACTIVE'
    });

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'CUSTOMER_CREATED',
      entityType: 'Customer',
      entityId: customer._id,
      details: { customerId, businessModule: targetModule, name: customer.name, mobile: customer.mobileNumber },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Customer created successfully.',
      data: { customer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update Customer details
 */
const updateCustomer = async (req, res, next) => {
  try {
    const { name, mobileNumber, address, notes, status } = req.body;
    const customer = await Customer.findById(req.params.id);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: 'CUSTOMER_NOT_FOUND'
      });
    }

    if (name) customer.name = name.trim();
    if (mobileNumber !== undefined) customer.mobileNumber = mobileNumber.trim();
    if (address !== undefined) customer.address = address.trim();
    if (notes !== undefined) customer.notes = notes.trim();
    if (status) customer.status = status;

    await customer.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'CUSTOMER_UPDATED',
      entityType: 'Customer',
      entityId: customer._id,
      details: { name: customer.name, mobile: customer.mobileNumber, status: customer.status },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: 'Customer updated successfully.',
      data: { customer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Customer 360° Profile & Chronological Ledger
 */
const getCustomerProfile360 = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: 'CUSTOMER_NOT_FOUND'
      });
    }

    const [sales, payments, enterpriseAdvances] = await Promise.all([
      Sale.find({ customerId: customer._id, status: { $ne: 'CANCELLED' } }).sort({ salesDate: -1 }),
      Payment.find({ customerId: customer._id }).sort({ paymentDate: -1 }),
      EnterpriseCustomerAdvance.find({ customerId: customer._id }).sort({ advanceDate: -1, createdAt: -1 })
    ]);

    // Build unified chronological running ledger
    const rawEvents = [];

    // Sales events represent DEBITS (customer owes money)
    sales.forEach((s) => {
      rawEvents.push({
        _id: s._id,
        date: s.salesDate,
        type: 'SALE',
        referenceNumber: s.invoiceNumber,
        categoryName: s.categoryName,
        quantity: s.quantity,
        unit: s.unit,
        rate: s.sellingRate,
        description: `Sale: ${s.quantity} ${s.unit} ${s.categoryName} @ ₹${s.sellingRate}`,
        debit: s.totalAmount,
        credit: 0,
        paymentType: s.paymentType,
        notes: s.notes
      });
    });

    // Payment events represent CREDITS (customer reduces debt)
    payments.forEach((p) => {
      rawEvents.push({
        _id: p._id,
        date: p.paymentDate,
        type: 'PAYMENT',
        referenceNumber: p.receiptNumber,
        paymentMode: p.paymentMode,
        paymentSource: p.paymentSource,
        utrNumber: p.utrNumber,
        receivedBy: p.receivedBy,
        signatureData: p.signatureData,
        description:
          p.paymentSource === 'SALE_INSTANT'
            ? `Paid on Sale (${p.paymentMode}${p.utrNumber ? ' - UTR: ' + p.utrNumber : ''})`
            : `Due Khata Payment (${p.paymentMode}${p.utrNumber ? ' - UTR: ' + p.utrNumber : ''})`,
        debit: 0,
        credit: p.amount,
        notes: p.notes
      });
    });

    // Sort strictly chronological (ascending by date) to compute running balance
    rawEvents.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let runningBalance = 0;
    const ledger = rawEvents.map((item) => {
      runningBalance = Number((runningBalance + item.debit - item.credit).toFixed(2));
      return {
        ...item,
        runningBalance
      };
    });

    // Return chronological ledger + reversed view for quick table display
    res.status(200).json({
      success: true,
      data: {
        customer,
        kpis: {
          totalPurchasesAmount: customer.totalPurchasesAmount || 0,
          totalAmountPaid: customer.totalAmountPaid || 0,
          outstandingBalance: customer.outstandingBalance || 0,
          advanceBalance: customer.advanceBalance || 0,
          totalAdvanceDeposited: customer.totalAdvanceDeposited || 0,
          totalSalesCount: sales.length,
          totalPaymentsCount: payments.length
        },
        sales,
        payments,
        enterpriseAdvances,
        ledger: [...ledger].reverse(), // Newest first for UI table
        ledgerChronological: ledger // Ascending for printable statements
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a customer (with protection if active transactions/dues exist unless force=true)
 */
const deleteCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: 'CUSTOMER_NOT_FOUND'
      });
    }

    const force = req.query.force === 'true' || req.body?.force === true;
    const [activeSalesCount, jewelleryBillsCount, jewelleryAdvancesCount, enterpriseAdvancesCount] = await Promise.all([
      Sale.countDocuments({ customerId: customer._id, status: { $ne: 'CANCELLED' } }),
      JewelleryBill.countDocuments({ customerId: customer._id }),
      JewelleryAdvance.countDocuments({ customerId: customer._id }),
      EnterpriseCustomerAdvance.countDocuments({ customerId: customer._id })
    ]);

    if (
      !force &&
      (activeSalesCount > 0 ||
        jewelleryBillsCount > 0 ||
        jewelleryAdvancesCount > 0 ||
        enterpriseAdvancesCount > 0 ||
        (customer.outstandingBalance || 0) > 0 ||
        (customer.advanceBalance || 0) > 0)
    ) {
      return res.status(400).json({
        success: false,
        message: `Customer has ${activeSalesCount} sale(s), ${jewelleryBillsCount} jewellery bill(s), ${enterpriseAdvancesCount + jewelleryAdvancesCount} advance receipt(s), ₹${Number(customer.advanceBalance || 0).toLocaleString('en-IN')} advance, and ₹${Number(customer.outstandingBalance || 0).toLocaleString('en-IN')} due. Confirm forced deletion if you still want to delete this customer.`,
        error: 'CUSTOMER_HAS_TRANSACTIONS',
        hasTransactions: true
      });
    }

    if (force) {
      await Promise.all([
        Sale.updateMany({ customerId: customer._id }, { $set: { customerId: null } }),
        Payment.updateMany({ customerId: customer._id }, { $set: { customerId: null } }),
        JewelleryBill.updateMany({ customerId: customer._id }, { $set: { customerId: null } }),
        JewelleryAdvance.deleteMany({ customerId: customer._id }),
        EnterpriseCustomerAdvance.deleteMany({ customerId: customer._id })
      ]);
    }

    await Customer.findByIdAndDelete(customer._id);

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'CUSTOMER_DELETED',
      entityType: 'Customer',
      entityId: customer._id,
      details: {
        customerId: customer.customerId,
        name: customer.name,
        businessModule: customer.businessModule,
        forced: force
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Customer '${customer.name}' deleted successfully.`,
      data: { customerId: customer._id }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Helper to generate sequential Enterprise Customer Advance Number: EADV-YYYYMM-XXXX
 */
const generateEnterpriseAdvanceNumber = async () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `EADV-${year}${month}-`;

  const lastAdvance = await EnterpriseCustomerAdvance.findOne({
    receiptNumber: { $regex: `^${prefix}` }
  })
    .sort({ receiptNumber: -1 })
    .lean();

  if (!lastAdvance) return `${prefix}0001`;
  const parts = lastAdvance.receiptNumber.split('-');
  const seq = parseInt(parts[2], 10) || 0;
  return `${prefix}${String(seq + 1).padStart(4, '0')}`;
};

/**
 * List Enterprise Customer Advance Deposits
 */
const getEnterpriseAdvances = async (req, res, next) => {
  try {
    const { search = '', customerId = '', limit = 150 } = req.query || {};
    const query = {};
    if (customerId) query.customerId = customerId;

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { receiptNumber: { $regex: s, $options: 'i' } },
        { customerName: { $regex: s, $options: 'i' } },
        { customerMobile: { $regex: s, $options: 'i' } },
        { customerCode: { $regex: s, $options: 'i' } },
        { purpose: { $regex: s, $options: 'i' } }
      ];
    }

    const [advances, agg] = await Promise.all([
      EnterpriseCustomerAdvance.find(query)
        .sort({ advanceDate: -1, createdAt: -1 })
        .limit(parseInt(limit, 10) || 150)
        .populate('customerId', 'customerId name mobileNumber address advanceBalance totalAdvanceDeposited outstandingBalance')
        .populate('recordedBy', 'name role mobileNumber')
        .lean(),
      EnterpriseCustomerAdvance.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalAdvancesCollected: { $sum: '$amount' },
            totalAdvancesCount: { $sum: 1 }
          }
        }
      ])
    ]);

    res.status(200).json({
      success: true,
      data: {
        advances,
        summary: agg[0] || { totalAdvancesCollected: 0, totalAdvancesCount: 0 }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Record an Enterprise Customer Advance Deposit
 */
const recordEnterpriseAdvance = async (req, res, next) => {
  try {
    const {
      customerSelectionType = 'EXISTING',
      customerId,
      customerName,
      customerMobile,
      address,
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

    let customer = null;
    if (customerSelectionType === 'EXISTING' || (customerId && customerSelectionType !== 'NEW')) {
      if (!customerId) {
        return res.status(400).json({
          success: false,
          message: 'Please select an existing customer.',
          error: 'CUSTOMER_ID_REQUIRED'
        });
      }
      customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: 'Selected customer not found.',
          error: 'CUSTOMER_NOT_FOUND'
        });
      }
    } else {
      const cleanName = (customerName || '').trim();
      const cleanMobile = (customerMobile || '').trim();
      const cleanAddress = (address || '').trim();

      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: 'Customer name is required.',
          error: 'NAME_REQUIRED'
        });
      }

      if (cleanMobile) {
        customer = await Customer.findOne({ mobileNumber: cleanMobile, businessModule: 'BUSINESS' });
      }

      if (!customer) {
        const customerCode = await generateCustomerId('BUSINESS');
        customer = await Customer.create({
          customerId: customerCode,
          businessModule: 'BUSINESS',
          name: cleanName,
          mobileNumber: cleanMobile,
          address: cleanAddress,
          status: 'ACTIVE',
          advanceBalance: 0,
          totalAdvanceDeposited: 0
        });
      }
    }

    const receiptNumber = await generateEnterpriseAdvanceNumber();

    const advance = await EnterpriseCustomerAdvance.create({
      receiptNumber,
      advanceDate: parseTransactionDate(advanceDate),
      customerId: customer._id,
      customerCode: customer.customerId || '',
      customerName: customer.name,
      customerMobile: customer.mobileNumber || '',
      address: (address || customer.address || '').trim(),
      amount: Number(cleanAmount.toFixed(2)),
      paymentMethod,
      transactionRef: (transactionRef || '').trim(),
      purpose: (purpose || '').trim(),
      notes: (notes || '').trim(),
      recordedBy: req.user?._id || null
    });

    customer.advanceBalance = Number(((customer.advanceBalance || 0) + cleanAmount).toFixed(2));
    customer.totalAdvanceDeposited = Number(((customer.totalAdvanceDeposited || 0) + cleanAmount).toFixed(2));
    await customer.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'ENTERPRISE_CUSTOMER_ADVANCE_RECORDED',
      entityType: 'EnterpriseCustomerAdvance',
      entityId: advance._id,
      details: { receiptNumber, customerName: customer.name, amount: advance.amount, paymentMethod },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    await advance.populate([
      { path: 'customerId', select: 'customerId name mobileNumber address advanceBalance totalAdvanceDeposited' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Customer advance receipt recorded successfully.',
      data: { advance, customer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update an Enterprise Customer Advance Deposit
 */
const updateEnterpriseAdvance = async (req, res, next) => {
  try {
    const advance = await EnterpriseCustomerAdvance.findById(req.params.id);
    if (!advance) {
      return res.status(404).json({
        success: false,
        message: 'Advance receipt not found.',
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
    const customer = await Customer.findById(advance.customerId);

    if (customer && delta < 0 && (customer.advanceBalance || 0) + delta < -0.01) {
      return res.status(400).json({
        success: false,
        message: `Cannot reduce advance by ₹${Math.abs(delta).toFixed(2)} because part of this advance has already been used in billing (Available balance: ₹${Number(customer.advanceBalance || 0).toFixed(2)}).`,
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

    if (customer) {
      customer.advanceBalance = Math.max(0, Number(((customer.advanceBalance || 0) + delta).toFixed(2)));
      customer.totalAdvanceDeposited = Math.max(0, Number(((customer.totalAdvanceDeposited || 0) + delta).toFixed(2)));
      await customer.save();
    }

    await advance.populate([
      { path: 'customerId', select: 'customerId name mobileNumber address advanceBalance totalAdvanceDeposited' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Advance receipt updated successfully.',
      data: { advance }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete an Enterprise Customer Advance Deposit
 */
const deleteEnterpriseAdvance = async (req, res, next) => {
  try {
    const advance = await EnterpriseCustomerAdvance.findById(req.params.id);
    if (!advance) {
      return res.status(404).json({
        success: false,
        message: 'Advance receipt not found.',
        error: 'ADVANCE_NOT_FOUND'
      });
    }

    const force = req.query.force === 'true';
    const customer = await Customer.findById(advance.customerId);
    if (customer && (customer.advanceBalance || 0) + 0.01 < advance.amount && !force) {
      const usedAmount = Number(Math.max(0, advance.amount - (customer.advanceBalance || 0)).toFixed(2));
      return res.status(400).json({
        success: false,
        message: `₹${usedAmount.toLocaleString('en-IN')} of this advance has already been adjusted in billing (Remaining: ₹${Number(customer.advanceBalance || 0).toLocaleString('en-IN')}). Force delete anyway?`,
        error: 'ADVANCE_ALREADY_USED',
        hasUsedAmount: true
      });
    }

    if (customer) {
      customer.advanceBalance = Math.max(0, Number(((customer.advanceBalance || 0) - advance.amount).toFixed(2)));
      customer.totalAdvanceDeposited = Math.max(0, Number(((customer.totalAdvanceDeposited || 0) - advance.amount).toFixed(2)));
      await customer.save();
    }

    await EnterpriseCustomerAdvance.findByIdAndDelete(advance._id);

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'ENTERPRISE_CUSTOMER_ADVANCE_DELETED',
      entityType: 'EnterpriseCustomerAdvance',
      entityId: advance._id,
      details: { receiptNumber: advance.receiptNumber, customerName: advance.customerName, amount: advance.amount, forced: force },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Advance receipt '${advance.receiptNumber}' deleted successfully.`,
      data: { advanceId: advance._id }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerProfile360,
  ensureCustomerModuleSeparation,
  getEnterpriseAdvances,
  recordEnterpriseAdvance,
  updateEnterpriseAdvance,
  deleteEnterpriseAdvance
};

