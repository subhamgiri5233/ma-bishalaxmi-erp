const JewelleryBill = require('../models/JewelleryBill');
const JewelleryAdvance = require('../models/JewelleryAdvance');
const JewelleryRate = require('../models/JewelleryRate');
const JewelleryItem = require('../models/JewelleryItem');
const Customer = require('../models/Customer');
const Party = require('../models/Party');
const AuditLog = require('../models/AuditLog');
const { generateCustomerId } = require('../services/inventoryService');
const { ensureCustomerModuleSeparation } = require('./customerController');
const { parseTransactionDate } = require('../utils/dateUtils');

/**
 * Helper to generate sequential Jewellery Bill Number: JWL-YYYYMM-XXXX
 */
const generateJewelleryBillNumber = async () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `JWL-${year}${month}-`;

  const lastBill = await JewelleryBill.findOne({
    billNumber: { $regex: `^${prefix}` }
  })
    .sort({ billNumber: -1 })
    .lean();

  if (!lastBill) {
    return `${prefix}0001`;
  }

  const parts = lastBill.billNumber.split('-');
  const seq = parseInt(parts[2], 10) || 0;
  return `${prefix}${String(seq + 1).padStart(4, '0')}`;
};

/**
 * Helper to generate sequential Jewellery Advance Receipt Number: JADV-YYYYMM-XXXX
 */
const generateJewelleryAdvanceNumber = async () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `JADV-${year}${month}-`;

  const lastAdvance = await JewelleryAdvance.findOne({
    receiptNumber: { $regex: `^${prefix}` }
  })
    .sort({ receiptNumber: -1 })
    .lean();

  if (!lastAdvance) {
    return `${prefix}0001`;
  }

  const parts = lastAdvance.receiptNumber.split('-');
  const seq = parseInt(parts[2], 10) || 0;
  return `${prefix}${String(seq + 1).padStart(4, '0')}`;
};

/**
 * Helper to reverse a previously saved Jewellery Bill's effect on a Customer
 */
const reverseJewelleryBillFromCustomer = (customer, bill) => {
  if (!customer || !bill) return;
  const advAdj = Number(bill.advanceAdjusted) || 0;
  const paidCash = Number(bill.instantPaidAmount) || 0;
  customer.advanceBalance = Number(((customer.advanceBalance || 0) + advAdj).toFixed(2));
  customer.totalPurchasesAmount = Math.max(
    0,
    Number(((customer.totalPurchasesAmount || 0) - (bill.finalBillAmount || 0)).toFixed(2))
  );
  customer.totalAmountPaid = Math.max(
    0,
    Number(((customer.totalAmountPaid || 0) - (advAdj + paidCash)).toFixed(2))
  );
  customer.outstandingBalance = Math.max(
    0,
    Number(((customer.outstandingBalance || 0) - (bill.remainingDueAmount || 0)).toFixed(2))
  );
};

/**
 * Helper to apply a Jewellery Bill's amounts (including Advance Adjusted) onto a Customer
 */
const applyJewelleryBillToCustomer = (customer, { finalBillAmount, advanceAdjusted = 0, paid = 0, remainingDue = 0 }) => {
  if (!customer) return;
  customer.advanceBalance = Math.max(
    0,
    Number(((customer.advanceBalance || 0) - advanceAdjusted).toFixed(2))
  );
  customer.totalPurchasesAmount = Number(((customer.totalPurchasesAmount || 0) + finalBillAmount).toFixed(2));
  customer.totalAmountPaid = Number(((customer.totalAmountPaid || 0) + advanceAdjusted + paid).toFixed(2));
  customer.outstandingBalance = Number(((customer.outstandingBalance || 0) + remainingDue).toFixed(2));
};

/**
 * 1. Get current daily gold & silver rates
 */
const getDailyRates = async (req, res, next) => {
  try {
    let rate = await JewelleryRate.findOne().sort({ effectiveDate: -1, createdAt: -1 });

    // Seed initial standard rates if none exist
    if (!rate) {
      rate = await JewelleryRate.create({
        effectiveDate: new Date(),
        goldRate24K: 8150,
        goldRate22K: 7480,
        goldRate18K: 6120,
        goldRate14K: 4760,
        silverRate: 98,
        silverRate925: 105,
        notes: 'Initial standard market indicative rates'
      });
    }

    res.status(200).json({
      success: true,
      data: { rate }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 2. Update daily gold & silver rates
 */
const updateDailyRates = async (req, res, next) => {
  try {
    const {
      goldRate24K,
      goldRate22K,
      goldRate18K,
      goldRate14K,
      silverRate,
      silverRate925,
      notes
    } = req.body;

    if (!goldRate22K || !silverRate) {
      return res.status(400).json({
        success: false,
        message: '22K Gold Rate and Silver Rate are required.',
        error: 'RATES_REQUIRED'
      });
    }

    const newRate = await JewelleryRate.create({
      effectiveDate: new Date(),
      goldRate24K: Number(goldRate24K) || Math.round(Number(goldRate22K) * (24 / 22)),
      goldRate22K: Number(goldRate22K),
      goldRate18K: Number(goldRate18K) || Math.round(Number(goldRate22K) * (18 / 22)),
      goldRate14K: Number(goldRate14K) || Math.round(Number(goldRate22K) * (14 / 22)),
      silverRate: Number(silverRate),
      silverRate925: Number(silverRate925) || Math.round(Number(silverRate) * 1.08),
      notes: (notes || '').trim(),
      updatedBy: req.user?._id || null
    });

    if (req.user) {
      await AuditLog.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'JEWELLERY_RATES_UPDATED',
        entityType: 'JewelleryRate',
        entityId: newRate._id,
        details: {
          goldRate22K: newRate.goldRate22K,
          silverRate: newRate.silverRate
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
    }

    res.status(200).json({
      success: true,
      message: 'Daily Gold & Silver market rates updated successfully.',
      data: { rate: newRate }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 3. Create Computerized Jewellery Bill
 */
const createBill = async (req, res, next) => {
  try {
    const {
      customerSelectionType = 'WALKIN', // 'EXISTING', 'NEW', 'WALKIN'
      customerId,
      customerName,
      customerMobile,
      village,
      address,
      customerPan,
      customerAadhaar,
      billDate,
      billType = 'TAX_INVOICE',
      items = [],
      oldGoldExchange = {},
      discountAmount = 0,
      taxRatePercentage = 3, // 3% GST (1.5% CGST + 1.5% SGST)
      advanceAdjusted = 0,
      instantPaidAmount = 0,
      paymentMethod = 'CASH',
      transactionRef = '',
      dueDate = null,
      notes = ''
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one jewellery item is required to generate bill.',
        error: 'ITEMS_REQUIRED'
      });
    }

    // Resolve Customer
    let customer = null;
    let finalPartyId = null;
    let finalCustomerName = '';
    let finalMobile = '';
    let finalVillage = '';
    let finalAddress = '';
    let isWalkIn = false;

    if (customerSelectionType === 'EXISTING' || (customerId && customerSelectionType !== 'NEW' && customerSelectionType !== 'WALKIN')) {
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
      finalCustomerName = customer.name;
      finalMobile = customer.mobileNumber || '';
      finalVillage = customer.address || '';
      finalAddress = customer.address || '';
      finalPartyId = customer.partyId || null;
    } else if (customerSelectionType === 'NEW') {
      const cleanName = (customerName || '').trim();
      const cleanMobile = (customerMobile || '').trim();
      const cleanAddress = (address || village || '').trim();

      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: 'Customer name is required for registration.',
          error: 'NAME_REQUIRED'
        });
      }

      if (cleanMobile) {
        customer = await Customer.findOne({ mobileNumber: cleanMobile, businessModule: 'JEWELLERY' });
      }

      if (!customer) {
        const customerCode = await generateCustomerId('JEWELLERY');

        let party = null;
        if (cleanMobile) {
          party = await Party.findOne({ primaryMobile: cleanMobile });
          if (!party) {
            const partyCount = await Party.countDocuments();
            party = await Party.create({
              partyId: `PTY-${String(partyCount + 1001)}`,
              name: cleanName,
              primaryMobile: cleanMobile,
              address: cleanAddress,
              notes: 'Auto-created via Maa Bishalaxmi Jewellery Works Billing'
            });
          }
        }

        customer = await Customer.create({
          customerId: customerCode,
          businessModule: 'JEWELLERY',
          name: cleanName,
          mobileNumber: cleanMobile,
          address: cleanAddress,
          partyId: party?._id || null,
          totalPurchasesAmount: 0,
          totalAmountPaid: 0,
          outstandingBalance: 0,
          advanceBalance: 0,
          totalAdvanceDeposited: 0
        });
      }

      finalCustomerName = customer.name;
      finalMobile = customer.mobileNumber || cleanMobile;
      finalVillage = cleanAddress || customer.address || '';
      finalAddress = cleanAddress || customer.address || '';
      finalPartyId = customer.partyId || null;
    } else {
      // WALKIN
      isWalkIn = true;
      finalCustomerName = (customerName || '').trim() || 'সাধারণ গ্রাহক (Walk-in Customer)';
      finalMobile = (customerMobile || '').trim();
      finalAddress = (address || village || '').trim();
      finalVillage = finalAddress;

      if (finalMobile) {
        customer = await Customer.findOne({ mobileNumber: finalMobile, businessModule: 'JEWELLERY' });
        if (customer) {
          finalPartyId = customer.partyId || null;
        }
      }
    }

    // Process Line Items
    let totalGrossWeight = 0;
    let totalStoneWeight = 0;
    let totalNetGoldWeight = 0;
    let totalNetSilverWeight = 0;
    let totalMetalValue = 0;
    let totalMakingCharges = 0;
    let totalStoneCharges = 0;

    const processedItems = items.map((it) => {
      const gross = Number(it.grossWeight) || 0;
      const stoneWt = Number(it.stoneWeight) || 0;
      const net = Math.max(0, Number((gross - stoneWt).toFixed(3)));
      const ratePerG = Number(it.metalRatePerGram) || 0;
      const metalVal = Number((net * ratePerG).toFixed(2));

      // Making charges calculation (Per Piece as standard for jewellery)
      let makingAmount = 0;
      const mcType = it.makingChargeType || 'PER_PIECE';
      const mcRate = Number(it.makingChargeRate) || 0;
      const qty = Number(it.quantity) || 1;

      if (mcType === 'PER_PIECE' || mcType === 'FLAT') {
        makingAmount = Number((mcRate * qty).toFixed(2));
      } else if (mcType === 'PER_GRAM') {
        makingAmount = Number((net * mcRate).toFixed(2));
      } else if (mcType === 'PERCENTAGE') {
        makingAmount = Number(((metalVal * mcRate) / 100).toFixed(2));
      } else {
        makingAmount = Number((mcRate * qty).toFixed(2));
      }

      const stoneVal = Number(it.stoneCharge) || 0;
      const itTotal = Number((metalVal + makingAmount + stoneVal).toFixed(2));

      totalGrossWeight += gross;
      totalStoneWeight += stoneWt;
      if (it.metalType === 'SILVER') {
        totalNetSilverWeight += net;
      } else {
        totalNetGoldWeight += net;
      }

      totalMetalValue += metalVal;
      totalMakingCharges += makingAmount;
      totalStoneCharges += stoneVal;

      return {
        ornamentType: (it.ornamentType || 'Ornament').trim(),
        metalType: it.metalType || 'GOLD',
        purity: it.purity || '22K (916 HALLMARK)',
        hsnCode: it.hsnCode || '7113',
        hallmarkHUID: (it.hallmarkHUID || '').trim().toUpperCase(),
        quantity: qty,
        grossWeight: gross,
        stoneWeight: stoneWt,
        netWeight: net,
        metalRatePerGram: ratePerG,
        metalAmount: metalVal,
        makingChargeType: mcType,
        makingChargeRate: mcRate,
        makingChargeAmount: makingAmount,
        stoneCharge: stoneVal,
        itemTotal: itTotal
      };
    });

    const grossBillAmount = Number(
      (totalMetalValue + totalMakingCharges + totalStoneCharges).toFixed(2)
    );

    // Old Gold / Silver Exchange
    let exchangeVal = 0;
    let processedExchange = { hasExchange: false };

    if (oldGoldExchange && oldGoldExchange.hasExchange) {
      const exGross = Number(oldGoldExchange.grossWeight) || 0;
      const exLoss = Number(oldGoldExchange.meltingLossWeight) || 0;
      const exNet = Math.max(0, Number((exGross - exLoss).toFixed(3)));
      const exPurity = Number(oldGoldExchange.purityPercentage) || 85;
      const exRate = Number(oldGoldExchange.ratePerGram) || 0;
      exchangeVal = Number(((exNet * (exPurity / 100)) * exRate).toFixed(2));

      processedExchange = {
        hasExchange: true,
        description: (oldGoldExchange.description || 'Old Gold Exchange').trim(),
        metalType: oldGoldExchange.metalType || 'GOLD',
        grossWeight: exGross,
        meltingLossWeight: exLoss,
        netWeight: exNet,
        purityPercentage: exPurity,
        ratePerGram: exRate,
        exchangeValue: exchangeVal
      };
    }

    // Discounts
    const discount = Number(discountAmount) || 0;
    const taxableAmount = Math.max(0, Number((grossBillAmount - discount).toFixed(2)));

    // Taxes (CGST & SGST)
    const taxRate = Number(taxRatePercentage) || 0;
    let cgst = 0;
    let sgst = 0;
    let totalTax = 0;

    if (taxRate > 0) {
      const halfRate = taxRate / 2;
      cgst = Number(((taxableAmount * halfRate) / 100).toFixed(2));
      sgst = Number(((taxableAmount * halfRate) / 100).toFixed(2));
      totalTax = Number((cgst + sgst).toFixed(2));
    }

    // Final Net Bill Amount
    const finalBillAmount = Math.max(
      0,
      Number((taxableAmount + totalTax - exchangeVal).toFixed(2))
    );

    // Advance Adjustment (only for registered customer with available advance balance)
    const requestedAdvance = Math.max(0, Number(advanceAdjusted) || 0);
    let appliedAdvance = 0;
    if (requestedAdvance > 0) {
      if (!customer) {
        return res.status(400).json({
          success: false,
          message: 'Advance adjustment is only supported for a registered customer.',
          error: 'CUSTOMER_REQUIRED_FOR_ADVANCE'
        });
      }
      const availableAdvance = Number(customer.advanceBalance) || 0;
      if (requestedAdvance > availableAdvance + 0.01) {
        return res.status(400).json({
          success: false,
          message: `Requested advance adjustment (₹${requestedAdvance.toFixed(2)}) exceeds customer's available advance balance (₹${availableAdvance.toFixed(2)}).`,
          error: 'ADVANCE_EXCEEDS_BALANCE'
        });
      }
      appliedAdvance = Number(Math.min(finalBillAmount, availableAdvance, requestedAdvance).toFixed(2));
    }

    // Payments & Dues
    const paid = Math.max(0, Number(instantPaidAmount) || 0);
    const remainingDue = Math.max(0, Number((finalBillAmount - appliedAdvance - paid).toFixed(2)));
    const totalSettled = Number((appliedAdvance + paid).toFixed(2));

    let paymentStatus = 'PAID';
    if (remainingDue === 0) {
      paymentStatus = 'PAID';
    } else if (totalSettled <= 0 && finalBillAmount > 0) {
      paymentStatus = 'DUE';
    } else if (remainingDue > 0) {
      paymentStatus = 'PARTIAL';
    }

    const billNumber = await generateJewelleryBillNumber();

    const newBill = await JewelleryBill.create({
      billNumber,
      billDate: parseTransactionDate(billDate),
      billType,
      customerId: customer?._id || null,
      partyId: finalPartyId,
      customerName: finalCustomerName,
      customerMobile: finalMobile,
      village: finalVillage,
      address: finalAddress,
      customerPan: (customerPan || '').trim().toUpperCase(),
      customerAadhaar: (customerAadhaar || '').trim(),
      isWalkIn,
      items: processedItems,
      totalGrossWeight: Number(totalGrossWeight.toFixed(3)),
      totalStoneWeight: Number(totalStoneWeight.toFixed(3)),
      totalNetGoldWeight: Number(totalNetGoldWeight.toFixed(3)),
      totalNetSilverWeight: Number(totalNetSilverWeight.toFixed(3)),
      totalMetalValue,
      totalMakingCharges,
      totalStoneCharges,
      grossBillAmount,
      oldGoldExchange: processedExchange,
      discountAmount: discount,
      taxRatePercentage: taxRate,
      cgstAmount: cgst,
      sgstAmount: sgst,
      totalTaxAmount: totalTax,
      finalBillAmount,
      advanceAdjusted: appliedAdvance,
      instantPaidAmount: paid,
      remainingDueAmount: remainingDue,
      paymentStatus,
      paymentMethod,
      transactionRef: (transactionRef || '').trim(),
      dueDate: dueDate ? new Date(dueDate) : null,
      notes: (notes || '').trim(),
      recordedBy: req.user?._id || null
    });

    // Update customer account if registered
    if (customer) {
      applyJewelleryBillToCustomer(customer, {
        finalBillAmount,
        advanceAdjusted: appliedAdvance,
        paid,
        remainingDue
      });
      await customer.save();
    }

    // Audit log
    if (req.user) {
      await AuditLog.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'JEWELLERY_BILL_CREATED',
        entityType: 'JewelleryBill',
        entityId: newBill._id,
        details: {
          billNumber,
          customerName: finalCustomerName,
          finalBillAmount,
          advanceAdjusted: appliedAdvance,
          paid,
          remainingDue
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
    }

    await newBill.populate([
      { path: 'customerId', select: 'customerId name mobileNumber advanceBalance' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Computerized Jewellery Bill generated successfully.',
      data: { bill: newBill }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 4. List all Jewellery Bills with search, filters & financial aggregates
 */
const getBills = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 50,
      search = '',
      paymentStatus = '',
      startDate,
      endDate
    } = req.query;

    const query = {};

    if (paymentStatus) {
      query.paymentStatus = paymentStatus;
    }

    if (startDate || endDate) {
      query.billDate = {};
      if (startDate) query.billDate.$gte = new Date(startDate);
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        query.billDate.$lte = e;
      }
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { billNumber: { $regex: s, $options: 'i' } },
        { customerName: { $regex: s, $options: 'i' } },
        { customerMobile: { $regex: s, $options: 'i' } },
        { village: { $regex: s, $options: 'i' } },
        { 'items.ornamentType': { $regex: s, $options: 'i' } },
        { 'items.hallmarkHUID': { $regex: s, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [bills, totalCount, aggregateData] = await Promise.all([
      JewelleryBill.find(query)
        .sort({ billDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .populate('customerId', 'customerId name mobileNumber')
        .populate('recordedBy', 'name role')
        .lean(),
      JewelleryBill.countDocuments(query),
      JewelleryBill.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalSalesRevenue: { $sum: '$finalBillAmount' },
            totalPaidAmount: { $sum: '$instantPaidAmount' },
            totalDueReceivable: { $sum: '$remainingDueAmount' },
            totalGoldWeightGrams: { $sum: '$totalNetGoldWeight' },
            totalSilverWeightGrams: { $sum: '$totalNetSilverWeight' },
            totalMakingCharges: { $sum: '$totalMakingCharges' },
            totalOldGoldExchanged: { $sum: '$oldGoldExchange.exchangeValue' }
          }
        }
      ])
    ]);

    const summary = aggregateData[0] || {
      totalSalesRevenue: 0,
      totalPaidAmount: 0,
      totalDueReceivable: 0,
      totalGoldWeightGrams: 0,
      totalSilverWeightGrams: 0,
      totalMakingCharges: 0,
      totalOldGoldExchanged: 0
    };

    res.status(200).json({
      success: true,
      data: {
        bills,
        pagination: {
          total: totalCount,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          pages: Math.ceil(totalCount / parseInt(limit, 10))
        },
        summary
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 5. Get single bill by ID
 */
const getBillById = async (req, res, next) => {
  try {
    const bill = await JewelleryBill.findById(req.params.id)
      .populate('customerId')
      .populate('recordedBy', 'name role');

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Jewellery bill not found.',
        error: 'BILL_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { bill }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 6. Record Due Payment for a Jewellery Bill
 */
const payBillDue = async (req, res, next) => {
  try {
    const { amount, paymentMethod = 'CASH', transactionRef = '', notes = '' } = req.body;
    const bill = await JewelleryBill.findById(req.params.id);

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Jewellery bill not found.',
        error: 'BILL_NOT_FOUND'
      });
    }

    const payAmt = Number(amount);
    if (!payAmt || payAmt <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be greater than zero.',
        error: 'INVALID_AMOUNT'
      });
    }

    if (payAmt > bill.remainingDueAmount) {
      return res.status(400).json({
        success: false,
        message: `Amount cannot exceed remaining due of ₹${bill.remainingDueAmount}.`,
        error: 'AMOUNT_EXCEEDS_DUE'
      });
    }

    bill.instantPaidAmount += payAmt;
    bill.remainingDueAmount = Math.max(0, Number((bill.remainingDueAmount - payAmt).toFixed(2)));

    if (bill.remainingDueAmount === 0) {
      bill.paymentStatus = 'PAID';
    } else {
      bill.paymentStatus = 'PARTIAL';
    }

    await bill.save();

    // Update customer if linked
    if (bill.customerId) {
      const customer = await Customer.findById(bill.customerId);
      if (customer) {
        customer.totalAmountPaid = (customer.totalAmountPaid || 0) + payAmt;
        customer.outstandingBalance = Math.max(0, (customer.outstandingBalance || 0) - payAmt);
        await customer.save();
      }
    }

    res.status(200).json({
      success: true,
      message: 'Due payment recorded successfully.',
      data: { bill }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 7. Ready Stock / Showcase Inventory
 */
const getInventory = async (req, res, next) => {
  try {
    const { category, metalType, status = 'AVAILABLE', search = '' } = req.query;
    const query = {};

    if (status) query.status = status;
    if (category) query.category = category;
    if (metalType) query.metalType = metalType;

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { itemCode: { $regex: s, $options: 'i' } },
        { hallmarkHUID: { $regex: s, $options: 'i' } }
      ];
    }

    const items = await JewelleryItem.find(query).sort({ createdAt: -1 }).lean();

    res.status(200).json({
      success: true,
      data: { items }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 8. Add ready stock item
 */
const addInventoryItem = async (req, res, next) => {
  try {
    const {
      name,
      category,
      metalType = 'GOLD',
      purity = '22K (916 HALLMARK)',
      grossWeight,
      stoneWeight = 0,
      defaultMakingChargePerGram = 500,
      hallmarkHUID = '',
      showcaseLocation = 'Main Showcase',
      notes = ''
    } = req.body;

    if (!name || !grossWeight) {
      return res.status(400).json({
        success: false,
        message: 'Item name and gross weight are required.',
        error: 'REQUIRED_FIELDS_MISSING'
      });
    }

    const gross = Number(grossWeight);
    const stone = Number(stoneWeight) || 0;
    const net = Math.max(0, Number((gross - stone).toFixed(3)));

    const count = await JewelleryItem.countDocuments();
    const itemCode = `JWL-${metalType.substring(0, 1)}T-${String(count + 1001)}`;

    const newItem = await JewelleryItem.create({
      itemCode,
      name: name.trim(),
      category: category || 'OTHER',
      metalType,
      purity,
      grossWeight: gross,
      stoneWeight: stone,
      netWeight: net,
      defaultMakingChargePerGram: Number(defaultMakingChargePerGram) || 0,
      hallmarkHUID: (hallmarkHUID || '').trim().toUpperCase(),
      showcaseLocation: (showcaseLocation || '').trim(),
      notes: (notes || '').trim()
    });

    res.status(201).json({
      success: true,
      message: 'Ornament item cataloged in ready showcase inventory.',
      data: { item: newItem }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 9. Executive Dashboard Metrics for Jewellery Works
 */
const getJewelleryDashboard = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [rate, totalAgg, todayAgg, advanceAgg, recentBills] = await Promise.all([
      JewelleryRate.findOne().sort({ effectiveDate: -1, createdAt: -1 }),
      JewelleryBill.aggregate([
        {
          $group: {
            _id: null,
            totalTurnover: { $sum: '$finalBillAmount' },
            totalCollected: { $sum: '$instantPaidAmount' },
            totalAdvanceAdjusted: { $sum: '$advanceAdjusted' },
            totalDueOutstanding: { $sum: '$remainingDueAmount' },
            totalGoldSoldGrams: { $sum: '$totalNetGoldWeight' },
            totalSilverSoldGrams: { $sum: '$totalNetSilverWeight' },
            totalMakingRevenue: { $sum: '$totalMakingCharges' },
            totalOldGoldAdjusted: { $sum: '$oldGoldExchange.exchangeValue' },
            totalBillsCount: { $sum: 1 }
          }
        }
      ]),
      JewelleryBill.aggregate([
        { $match: { billDate: { $gte: today } } },
        {
          $group: {
            _id: null,
            todaySalesRevenue: { $sum: '$finalBillAmount' },
            todayGoldSoldGrams: { $sum: '$totalNetGoldWeight' },
            todayBillsCount: { $sum: 1 }
          }
        }
      ]),
      Customer.aggregate([
        { $match: { businessModule: 'JEWELLERY', status: 'ACTIVE' } },
        {
          $group: {
            _id: null,
            totalAdvanceBalance: { $sum: '$advanceBalance' },
            totalAdvanceDeposited: { $sum: '$totalAdvanceDeposited' }
          }
        }
      ]),
      JewelleryBill.find()
        .sort({ billDate: -1, createdAt: -1 })
        .limit(8)
        .populate('customerId', 'name mobileNumber')
        .populate('recordedBy', 'name role')
        .lean()
    ]);

    const totals = {
      ...(totalAgg[0] || {
        totalTurnover: 0,
        totalCollected: 0,
        totalAdvanceAdjusted: 0,
        totalDueOutstanding: 0,
        totalGoldSoldGrams: 0,
        totalSilverSoldGrams: 0,
        totalMakingRevenue: 0,
        totalOldGoldAdjusted: 0,
        totalBillsCount: 0
      }),
      totalAdvanceBalance: advanceAgg[0]?.totalAdvanceBalance || 0,
      totalAdvanceDeposited: advanceAgg[0]?.totalAdvanceDeposited || 0
    };

    const todayMetrics = todayAgg[0] || {
      todaySalesRevenue: 0,
      todayGoldSoldGrams: 0,
      todayBillsCount: 0
    };

    res.status(200).json({
      success: true,
      data: {
        rates: rate,
        totals,
        todayMetrics,
        recentBills
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 10. List existing customers exclusively belonging to Jewellery Works
 */
const getJewelleryCustomers = async (req, res, next) => {
  try {
    await ensureCustomerModuleSeparation();

    const { search = '', limit = 500 } = req.query;
    const query = {
      businessModule: 'JEWELLERY',
      status: 'ACTIVE',
      name: {
        $nin: ['Walk-in Customer', 'সাধারণ নগদ গ্রাহক', 'সাধারণ গ্রাহক (Walk-in)', 'সাধারণ গ্রাহক (Walk-in Customer)']
      }
    };

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { mobileNumber: { $regex: s, $options: 'i' } },
        { customerId: { $regex: s, $options: 'i' } },
        { address: { $regex: s, $options: 'i' } }
      ];
    }

    const customers = await Customer.find(query)
      .sort({ name: 1 })
      .limit(parseInt(limit, 10) || 500)
      .lean();

    res.status(200).json({
      success: true,
      data: { customers }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Shared helper: Compute line item weights, making charges, exchange, GST, and payment status
 */
const computeJewelleryBillPayload = ({
  items = [],
  oldGoldExchange = {},
  discountAmount = 0,
  taxRatePercentage = 3,
  advanceAdjusted = 0,
  instantPaidAmount = 0
}) => {
  let totalGrossWeight = 0;
  let totalStoneWeight = 0;
  let totalNetGoldWeight = 0;
  let totalNetSilverWeight = 0;
  let totalMetalValue = 0;
  let totalMakingCharges = 0;
  let totalStoneCharges = 0;

  const processedItems = items.map((it) => {
    const gross = Number(it.grossWeight) || 0;
    const stoneWt = Number(it.stoneWeight) || 0;
    const net = Math.max(0, Number((gross - stoneWt).toFixed(3)));
    const ratePerG = Number(it.metalRatePerGram) || 0;
    const metalVal = Number((net * ratePerG).toFixed(2));

    let makingAmount = 0;
    const mcType = it.makingChargeType || 'PER_PIECE';
    const mcRate = Number(it.makingChargeRate) || 0;
    const qty = Math.max(1, Number(it.quantity) || 1);

    if (mcType === 'PER_PIECE' || mcType === 'FLAT') {
      makingAmount = Number((mcRate * qty).toFixed(2));
    } else if (mcType === 'PER_GRAM') {
      makingAmount = Number((net * mcRate).toFixed(2));
    } else if (mcType === 'PERCENTAGE') {
      makingAmount = Number(((metalVal * mcRate) / 100).toFixed(2));
    } else {
      makingAmount = Number((mcRate * qty).toFixed(2));
    }

    const stoneVal = Number(it.stoneCharge) || 0;
    const itTotal = Number((metalVal + makingAmount + stoneVal).toFixed(2));

    totalGrossWeight += gross;
    totalStoneWeight += stoneWt;
    if (it.metalType === 'SILVER') {
      totalNetSilverWeight += net;
    } else {
      totalNetGoldWeight += net;
    }

    totalMetalValue += metalVal;
    totalMakingCharges += makingAmount;
    totalStoneCharges += stoneVal;

    return {
      ornamentType: (it.ornamentType || 'Ornament').trim(),
      metalType: it.metalType || 'GOLD',
      purity: it.purity || '22K (916 HALLMARK)',
      hsnCode: it.hsnCode || '7113',
      hallmarkHUID: (it.hallmarkHUID || '').trim().toUpperCase(),
      quantity: qty,
      grossWeight: gross,
      stoneWeight: stoneWt,
      netWeight: net,
      metalRatePerGram: ratePerG,
      metalAmount: metalVal,
      makingChargeType: mcType,
      makingChargeRate: mcRate,
      makingChargeAmount: makingAmount,
      stoneCharge: stoneVal,
      itemTotal: itTotal
    };
  });

  const grossBillAmount = Number(
    (totalMetalValue + totalMakingCharges + totalStoneCharges).toFixed(2)
  );

  let exchangeVal = 0;
  let processedExchange = { hasExchange: false };

  if (oldGoldExchange && oldGoldExchange.hasExchange) {
    const exGross = Number(oldGoldExchange.grossWeight) || 0;
    const exLoss = Number(oldGoldExchange.meltingLossWeight) || 0;
    const exNet = Math.max(0, Number((exGross - exLoss).toFixed(3)));
    const exPurity = Number(oldGoldExchange.purityPercentage) || 85;
    const exRate = Number(oldGoldExchange.ratePerGram) || 0;
    exchangeVal = Number(((exNet * (exPurity / 100)) * exRate).toFixed(2));

    processedExchange = {
      hasExchange: true,
      description: (oldGoldExchange.description || 'Old Gold Exchange').trim(),
      metalType: oldGoldExchange.metalType || 'GOLD',
      grossWeight: exGross,
      meltingLossWeight: exLoss,
      netWeight: exNet,
      purityPercentage: exPurity,
      ratePerGram: exRate,
      exchangeValue: exchangeVal
    };
  }

  const discount = Number(discountAmount) || 0;
  const taxableAmount = Math.max(0, Number((grossBillAmount - discount).toFixed(2)));
  const taxRate = Number(taxRatePercentage) || 0;
  let cgst = 0;
  let sgst = 0;
  let totalTax = 0;

  if (taxRate > 0) {
    const halfRate = taxRate / 2;
    cgst = Number(((taxableAmount * halfRate) / 100).toFixed(2));
    sgst = Number(((taxableAmount * halfRate) / 100).toFixed(2));
    totalTax = Number((cgst + sgst).toFixed(2));
  }

  const finalBillAmount = Math.max(
    0,
    Number((taxableAmount + totalTax - exchangeVal).toFixed(2))
  );

  const appliedAdvance = Number(
    Math.min(finalBillAmount, Math.max(0, Number(advanceAdjusted) || 0)).toFixed(2)
  );
  const paid = Math.max(0, Number(instantPaidAmount) || 0);
  const remainingDue = Math.max(0, Number((finalBillAmount - appliedAdvance - paid).toFixed(2)));
  const totalSettled = Number((appliedAdvance + paid).toFixed(2));

  let paymentStatus = 'PAID';
  if (remainingDue === 0) {
    paymentStatus = 'PAID';
  } else if (totalSettled <= 0 && finalBillAmount > 0) {
    paymentStatus = 'DUE';
  } else if (remainingDue > 0) {
    paymentStatus = 'PARTIAL';
  }

  return {
    processedItems,
    totalGrossWeight: Number(totalGrossWeight.toFixed(3)),
    totalStoneWeight: Number(totalStoneWeight.toFixed(3)),
    totalNetGoldWeight: Number(totalNetGoldWeight.toFixed(3)),
    totalNetSilverWeight: Number(totalNetSilverWeight.toFixed(3)),
    totalMetalValue,
    totalMakingCharges,
    totalStoneCharges,
    grossBillAmount,
    processedExchange,
    discount,
    taxRate,
    cgst,
    sgst,
    totalTax,
    finalBillAmount,
    advanceAdjusted: appliedAdvance,
    paid,
    remainingDue,
    paymentStatus
  };
};

/**
 * 6b. Update an existing Computerized Jewellery Bill (adjusts customer & advance balance)
 */
const updateBill = async (req, res, next) => {
  try {
    const bill = await JewelleryBill.findById(req.params.id);
    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Jewellery bill not found.',
        error: 'BILL_NOT_FOUND'
      });
    }

    const {
      customerSelectionType = 'WALKIN',
      customerId,
      customerName,
      customerMobile,
      village,
      address,
      customerPan,
      customerAadhaar,
      billDate,
      billType = bill.billType || 'CASH_MEMO',
      items = [],
      oldGoldExchange = {},
      discountAmount = 0,
      taxRatePercentage = 0,
      advanceAdjusted = 0,
      instantPaidAmount = 0,
      paymentMethod = 'CASH',
      transactionRef = '',
      dueDate = null,
      notes = ''
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one jewellery item is required.',
        error: 'ITEMS_REQUIRED'
      });
    }

    // Resolve target customer first (without mutating oldCustomer until validated)
    let customer = null;
    let finalPartyId = bill.partyId || null;
    let finalCustomerName = (customerName || '').trim();
    let finalMobile = (customerMobile || '').trim();
    const resolvedLocation = (address || village || '').trim();
    let finalVillage = resolvedLocation;
    let finalAddress = resolvedLocation;
    let isWalkIn = false;

    if (customerSelectionType === 'EXISTING' && customerId) {
      customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: 'Selected customer not found.',
          error: 'CUSTOMER_NOT_FOUND'
        });
      }
      finalCustomerName = customer.name;
      finalMobile = customer.mobileNumber || '';
      finalAddress = customer.address || finalAddress;
      finalVillage = customer.address || finalVillage;
      finalPartyId = customer.partyId || null;
    } else if (customerSelectionType === 'NEW') {
      if (!finalCustomerName) {
        return res.status(400).json({
          success: false,
          message: 'Customer name is required.',
          error: 'NAME_REQUIRED'
        });
      }
      if (finalMobile) {
        customer = await Customer.findOne({ mobileNumber: finalMobile, businessModule: 'JEWELLERY' });
      }
      if (!customer) {
        const customerCode = await generateCustomerId('JEWELLERY');
        customer = await Customer.create({
          customerId: customerCode,
          businessModule: 'JEWELLERY',
          name: finalCustomerName,
          mobileNumber: finalMobile,
          address: finalAddress,
          advanceBalance: 0,
          totalAdvanceDeposited: 0
        });
      }
      finalPartyId = customer.partyId || null;
    } else {
      isWalkIn = true;
      finalCustomerName = finalCustomerName || 'সাধারণ গ্রাহক (Walk-in Customer)';
      if (finalMobile) {
        customer = await Customer.findOne({ mobileNumber: finalMobile, businessModule: 'JEWELLERY' });
        if (customer) {
          finalPartyId = customer.partyId || null;
        }
      }
    }

    // Validate requested advance adjustment before mutating balances
    const requestedAdvance = Math.max(0, Number(advanceAdjusted) || 0);
    if (requestedAdvance > 0) {
      if (!customer) {
        return res.status(400).json({
          success: false,
          message: 'Advance adjustment is only supported for a registered customer.',
          error: 'CUSTOMER_REQUIRED_FOR_ADVANCE'
        });
      }
      const sameCustomerPrevAdv =
        bill.customerId && bill.customerId.toString() === customer._id.toString()
          ? Number(bill.advanceAdjusted) || 0
          : 0;
      const availableAfterReversal = Number(((customer.advanceBalance || 0) + sameCustomerPrevAdv).toFixed(2));
      if (requestedAdvance > availableAfterReversal + 0.01) {
        return res.status(400).json({
          success: false,
          message: `Requested advance adjustment (₹${requestedAdvance.toFixed(2)}) exceeds customer's available advance balance (₹${availableAfterReversal.toFixed(2)}).`,
          error: 'ADVANCE_EXCEEDS_BALANCE'
        });
      }
    }

    const computed = computeJewelleryBillPayload({
      items,
      oldGoldExchange,
      discountAmount,
      taxRatePercentage,
      advanceAdjusted: requestedAdvance,
      instantPaidAmount
    });

    // Reverse old customer amounts (same or different customer)
    if (bill.customerId) {
      if (customer && bill.customerId.toString() === customer._id.toString()) {
        reverseJewelleryBillFromCustomer(customer, bill);
      } else {
        const oldCustomer = await Customer.findById(bill.customerId);
        if (oldCustomer) {
          reverseJewelleryBillFromCustomer(oldCustomer, bill);
          await oldCustomer.save();
        }
      }
    }

    bill.billDate = billDate ? parseTransactionDate(billDate) : bill.billDate;
    bill.billType = billType;
    bill.customerId = customer?._id || null;
    bill.partyId = finalPartyId;
    bill.customerName = finalCustomerName;
    bill.customerMobile = finalMobile;
    bill.village = finalVillage;
    bill.address = finalAddress;
    bill.customerPan = (customerPan || '').trim().toUpperCase();
    bill.customerAadhaar = (customerAadhaar || '').trim();
    bill.isWalkIn = isWalkIn;
    bill.items = computed.processedItems;
    bill.totalGrossWeight = computed.totalGrossWeight;
    bill.totalStoneWeight = computed.totalStoneWeight;
    bill.totalNetGoldWeight = computed.totalNetGoldWeight;
    bill.totalNetSilverWeight = computed.totalNetSilverWeight;
    bill.totalMetalValue = computed.totalMetalValue;
    bill.totalMakingCharges = computed.totalMakingCharges;
    bill.totalStoneCharges = computed.totalStoneCharges;
    bill.grossBillAmount = computed.grossBillAmount;
    bill.oldGoldExchange = computed.processedExchange;
    bill.discountAmount = computed.discount;
    bill.taxRatePercentage = computed.taxRate;
    bill.cgstAmount = computed.cgst;
    bill.sgstAmount = computed.sgst;
    bill.totalTaxAmount = computed.totalTax;
    bill.finalBillAmount = computed.finalBillAmount;
    bill.advanceAdjusted = computed.advanceAdjusted;
    bill.instantPaidAmount = computed.paid;
    bill.remainingDueAmount = computed.remainingDue;
    bill.paymentStatus = computed.paymentStatus;
    bill.paymentMethod = paymentMethod;
    bill.transactionRef = (transactionRef || '').trim();
    bill.dueDate = dueDate ? new Date(dueDate) : null;
    bill.notes = (notes || '').trim();
    await bill.save();

    if (customer) {
      applyJewelleryBillToCustomer(customer, {
        finalBillAmount: computed.finalBillAmount,
        advanceAdjusted: computed.advanceAdjusted,
        paid: computed.paid,
        remainingDue: computed.remainingDue
      });
      await customer.save();
    }

    if (req.user) {
      await AuditLog.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'JEWELLERY_BILL_UPDATED',
        entityType: 'JewelleryBill',
        entityId: bill._id,
        details: {
          billNumber: bill.billNumber,
          customerName: finalCustomerName,
          finalBillAmount: computed.finalBillAmount,
          advanceAdjusted: computed.advanceAdjusted,
          paid: computed.paid,
          remainingDue: computed.remainingDue
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
    }

    await bill.populate([
      { path: 'customerId', select: 'customerId name mobileNumber advanceBalance' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Jewellery bill updated successfully.',
      data: { bill }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 6c. Permanently delete a Jewellery Bill and adjust customer balance
 */
const deleteBill = async (req, res, next) => {
  try {
    const bill = await JewelleryBill.findById(req.params.id);
    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Jewellery bill not found.',
        error: 'BILL_NOT_FOUND'
      });
    }

    if (bill.customerId) {
      const customer = await Customer.findById(bill.customerId);
      if (customer) {
        reverseJewelleryBillFromCustomer(customer, bill);
        await customer.save();
      }
    }

    await JewelleryBill.findByIdAndDelete(bill._id);

    if (req.user) {
      await AuditLog.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'JEWELLERY_BILL_DELETED',
        entityType: 'JewelleryBill',
        entityId: bill._id,
        details: {
          billNumber: bill.billNumber,
          customerName: bill.customerName,
          finalBillAmount: bill.finalBillAmount,
          advanceAdjusted: bill.advanceAdjusted || 0
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
    }

    res.status(200).json({
      success: true,
      message: `Jewellery bill '${bill.billNumber}' deleted successfully.`,
      data: { billId: bill._id }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 11. Create a Jewellery Customer directly
 */
const createJewelleryCustomer = async (req, res, next) => {
  try {
    const { name, mobileNumber = '', address = '', notes = '' } = req.body;
    const cleanName = (name || '').trim();
    const cleanMobile = (mobileNumber || '').trim();
    const cleanAddress = (address || '').trim();

    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Customer name is required.',
        error: 'NAME_REQUIRED'
      });
    }

    if (cleanMobile) {
      const existing = await Customer.findOne({ mobileNumber: cleanMobile, businessModule: 'JEWELLERY' });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Jewellery customer with mobile ${cleanMobile} already exists (${existing.name}).`,
          error: 'CUSTOMER_EXISTS'
        });
      }
    }

    const customerCode = await generateCustomerId('JEWELLERY');

    let party = null;
    if (cleanMobile) {
      party = await Party.findOne({ primaryMobile: cleanMobile });
      if (!party) {
        const partyCount = await Party.countDocuments();
        party = await Party.create({
          partyId: `PTY-${String(partyCount + 1001)}`,
          name: cleanName,
          primaryMobile: cleanMobile,
          address: cleanAddress,
          notes: 'Created from Jewellery Customers'
        });
      }
    }

    const customer = await Customer.create({
      customerId: customerCode,
      businessModule: 'JEWELLERY',
      name: cleanName,
      mobileNumber: cleanMobile,
      address: cleanAddress,
      notes: (notes || '').trim(),
      partyId: party?._id || null,
      totalPurchasesAmount: 0,
      totalAmountPaid: 0,
      outstandingBalance: 0,
      advanceBalance: 0,
      totalAdvanceDeposited: 0
    });

    res.status(201).json({
      success: true,
      message: 'Jewellery customer registered successfully.',
      data: { customer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 12. List Jewellery Advance Booking Deposits
 */
const getAdvances = async (req, res, next) => {
  try {
    const { search = '', customerId = '', limit = 100 } = req.query;
    const query = {};

    if (customerId) {
      query.customerId = customerId;
    }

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
      JewelleryAdvance.find(query)
        .sort({ advanceDate: -1, createdAt: -1 })
        .limit(parseInt(limit, 10) || 100)
        .populate('customerId', 'customerId name mobileNumber address advanceBalance totalAdvanceDeposited outstandingBalance')
        .populate('recordedBy', 'name role mobileNumber')
        .lean(),
      JewelleryAdvance.aggregate([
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
 * 13. Record a Jewellery Customer Advance Deposit (Booking Money)
 */
const recordAdvance = async (req, res, next) => {
  try {
    const {
      customerSelectionType = 'EXISTING', // 'EXISTING' | 'NEW'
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
        customer = await Customer.findOne({ mobileNumber: cleanMobile, businessModule: 'JEWELLERY' });
      }

      if (!customer) {
        const customerCode = await generateCustomerId('JEWELLERY');
        let party = null;
        if (cleanMobile) {
          party = await Party.findOne({ primaryMobile: cleanMobile });
          if (!party) {
            const partyCount = await Party.countDocuments();
            party = await Party.create({
              partyId: `PTY-${String(partyCount + 1001)}`,
              name: cleanName,
              primaryMobile: cleanMobile,
              address: cleanAddress,
              notes: 'Auto-created via Jewellery Advance Receipt'
            });
          }
        }

        customer = await Customer.create({
          customerId: customerCode,
          businessModule: 'JEWELLERY',
          name: cleanName,
          mobileNumber: cleanMobile,
          address: cleanAddress,
          partyId: party?._id || null,
          totalPurchasesAmount: 0,
          totalAmountPaid: 0,
          outstandingBalance: 0,
          advanceBalance: 0,
          totalAdvanceDeposited: 0
        });
      }
    }

    const receiptNumber = await generateJewelleryAdvanceNumber();

    const advance = await JewelleryAdvance.create({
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

    if (req.user) {
      await AuditLog.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'JEWELLERY_ADVANCE_RECORDED',
        entityType: 'JewelleryAdvance',
        entityId: advance._id,
        details: {
          receiptNumber,
          customerName: customer.name,
          amount: advance.amount,
          paymentMethod
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
    }

    await advance.populate([
      { path: 'customerId', select: 'customerId name mobileNumber address advanceBalance totalAdvanceDeposited' },
      { path: 'recordedBy', select: 'name role mobileNumber' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Advance booking receipt recorded successfully.',
      data: { advance, customer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 14. Update an existing Jewellery Advance Deposit
 */
const updateAdvance = async (req, res, next) => {
  try {
    const advance = await JewelleryAdvance.findById(req.params.id);
    if (!advance) {
      return res.status(404).json({
        success: false,
        message: 'Advance receipt not found.',
        error: 'ADVANCE_NOT_FOUND'
      });
    }

    const {
      advanceDate,
      amount,
      paymentMethod,
      transactionRef,
      purpose,
      notes,
      address
    } = req.body;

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
        message: `Cannot reduce advance by ₹${Math.abs(delta).toFixed(2)} because part of this advance has already been adjusted in billing (Available balance: ₹${(customer.advanceBalance || 0).toFixed(2)}).`,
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
 * 15. Delete a Jewellery Advance Deposit
 */
const deleteAdvance = async (req, res, next) => {
  try {
    const advance = await JewelleryAdvance.findById(req.params.id);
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
        message: `₹${usedAmount.toLocaleString('en-IN')} of this advance has already been used in billing (Remaining unredeemed balance: ₹${Number(customer.advanceBalance || 0).toLocaleString('en-IN')}). Edit/delete the bill first or force delete.`,
        error: 'ADVANCE_ALREADY_USED',
        hasUsedAmount: true,
        availableBalance: customer.advanceBalance || 0,
        usedAmount
      });
    }

    if (customer) {
      customer.advanceBalance = Math.max(0, Number(((customer.advanceBalance || 0) - advance.amount).toFixed(2)));
      customer.totalAdvanceDeposited = Math.max(0, Number(((customer.totalAdvanceDeposited || 0) - advance.amount).toFixed(2)));
      await customer.save();
    }

    await JewelleryAdvance.findByIdAndDelete(advance._id);

    if (req.user) {
      await AuditLog.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'JEWELLERY_ADVANCE_DELETED',
        entityType: 'JewelleryAdvance',
        entityId: advance._id,
        details: {
          receiptNumber: advance.receiptNumber,
          customerName: advance.customerName,
          amount: advance.amount
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
    }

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
  getDailyRates,
  updateDailyRates,
  createBill,
  updateBill,
  deleteBill,
  getBills,
  getBillById,
  payBillDue,
  getInventory,
  addInventoryItem,
  getJewelleryDashboard,
  getJewelleryCustomers,
  createJewelleryCustomer,
  getAdvances,
  recordAdvance,
  updateAdvance,
  deleteAdvance
};
