const PaddyBuyer = require('../models/PaddyBuyer');
const PaddySale = require('../models/PaddySale');
const PaddyInventory = require('../models/PaddyInventory');
const PaddyStockMovement = require('../models/PaddyStockMovement');
const Party = require('../models/Party');
const { generateVoucherNumber } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');
const { parseTransactionDate } = require('../utils/dateUtils');

// Helper to generate sequential Buyer ID (e.g. BUY-1001)
const generateBuyerId = async () => {
  const count = await PaddyBuyer.countDocuments();
  return `BUY-${String(count + 1001)}`;
};

/**
 * Get paginated Paddy Buyers list
 */
const getBuyers = async (req, res, next) => {
  try {
    const { search, destinationCity, status, hasDue, page = 1, limit = 25 } = req.query || {};

    const query = {};
    if (status) query.status = status;
    if (destinationCity) query.destinationCity = { $regex: destinationCity, $options: 'i' };
    if (hasDue === 'true' || hasDue === true) {
      query.outstandingDueBalance = { $gt: 0 };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { businessName: { $regex: search, $options: 'i' } },
        { mobileNumber: { $regex: search, $options: 'i' } },
        { buyerId: { $regex: search, $options: 'i' } },
        { destinationCity: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [buyers, totalCount, totals] = await Promise.all([
      PaddyBuyer.find(query).sort({ name: 1 }).skip(skip).limit(limitNum),
      PaddyBuyer.countDocuments(query),
      PaddyBuyer.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalDueSum: { $sum: '$outstandingDueBalance' },
            totalSalesSum: { $sum: '$totalPurchasesValue' },
            totalPaidSum: { $sum: '$totalPaymentsMade' },
            totalPaddyKgSum: { $sum: '$totalPaddyPurchasedKg' }
          }
        }
      ])
    ]);

    const aggregateTotals = totals[0] || {
      totalDueSum: 0,
      totalSalesSum: 0,
      totalPaidSum: 0,
      totalPaddyKgSum: 0
    };

    res.status(200).json({
      success: true,
      data: {
        buyers,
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
          totalPaddyKgSum: Number(aggregateTotals.totalPaddyKgSum.toFixed(2)),
          totalPaddyQuintals: Number((aggregateTotals.totalPaddyKgSum / 100).toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single buyer by ID
 */
const getBuyerById = async (req, res, next) => {
  try {
    const buyer = await PaddyBuyer.findById(req.params.id).populate('partyId');
    if (!buyer) {
      return res.status(404).json({
        success: false,
        message: 'Buyer not found.',
        error: 'BUYER_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { buyer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Register a new wholesale buyer and sync with Common Party Master
 */
const createBuyer = async (req, res, next) => {
  try {
    const { name, businessName, mobileNumber, address, destinationCity, gstin, notes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Buyer name is required.',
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

    const cleanMobile = mobileNumber.trim();
    const buyerId = await generateBuyerId();

    // Check Common Party Master
    let party = await Party.findOne({ primaryMobile: cleanMobile });
    if (!party) {
      const partyCount = await Party.countDocuments();
      party = await Party.create({
        partyId: `PTY-${String(partyCount + 1001)}`,
        name: name.trim(),
        primaryMobile: cleanMobile,
        address: (address || '').trim(),
        referenceInfo: (businessName || '').trim(),
        notes: 'Created via Rice Trading Buyer Registration'
      });
    }

    const buyer = await PaddyBuyer.create({
      buyerId,
      partyId: party._id,
      name: name.trim(),
      businessName: (businessName || '').trim(),
      mobileNumber: cleanMobile,
      address: (address || '').trim(),
      destinationCity: (destinationCity || '').trim(),
      gstin: (gstin || '').trim(),
      notes: (notes || '').trim(),
      status: 'ACTIVE'
    });

    party.linkedAccounts.riceBuyerId = buyer._id;
    await party.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'BUYER_REGISTERED',
      entityType: 'PaddyBuyer',
      entityId: buyer._id,
      details: { buyerId, name: buyer.name, businessName: buyer.businessName, mobile: buyer.mobileNumber },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Buyer registered successfully and linked to Common Party Master.',
      data: { buyer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update buyer details
 */
const updateBuyer = async (req, res, next) => {
  try {
    const { name, businessName, mobileNumber, address, destinationCity, gstin, notes, status } = req.body;
    const buyer = await PaddyBuyer.findById(req.params.id);

    if (!buyer) {
      return res.status(404).json({
        success: false,
        message: 'Buyer not found.',
        error: 'BUYER_NOT_FOUND'
      });
    }

    if (name) buyer.name = name.trim();
    if (businessName !== undefined) buyer.businessName = businessName.trim();
    if (mobileNumber) buyer.mobileNumber = mobileNumber.trim();
    if (address !== undefined) buyer.address = address.trim();
    if (destinationCity !== undefined) buyer.destinationCity = destinationCity.trim();
    if (gstin !== undefined) buyer.gstin = gstin.trim();
    if (notes !== undefined) buyer.notes = notes.trim();
    if (status) buyer.status = status;

    await buyer.save();

    res.status(200).json({
      success: true,
      message: 'Buyer updated successfully.',
      data: { buyer }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Buyer 360° Profile & Chronological Sales / Due Ledger
 */
const getBuyerProfile360 = async (req, res, next) => {
  try {
    const buyer = await PaddyBuyer.findById(req.params.id).populate('partyId');
    if (!buyer) {
      return res.status(404).json({
        success: false,
        message: 'Buyer not found.',
        error: 'BUYER_NOT_FOUND'
      });
    }

    const sales = await PaddySale.find({ buyerId: buyer._id }).sort({ saleDate: -1, createdAt: -1 });

    const rawEvents = [];
    sales.forEach((s) => {
      rawEvents.push({
        _id: s._id,
        date: s.saleDate,
        type: 'WHOLESALE_SALE',
        referenceNumber: s.saleNumber,
        description: `Paddy Wholesale Sale: ${s.quantitySold} ${s.inputUnit} (${s.variety}) @ ₹${s.saleRatePerUnit}/${s.inputUnit}`,
        debit: s.grossSaleValue, // Buyer owes this
        credit: s.amountPaid || 0, // Paid upfront
        due: s.remainingDueAmount,
        status: s.paymentStatus,
        destination: s.destination,
        vehicleNumber: s.vehicleNumber,
        notes: s.notes
      });
    });

    rawEvents.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let runningDue = 0;
    const ledger = rawEvents.map((item) => {
      runningDue = Number((runningDue + item.debit - item.credit).toFixed(2));
      return {
        ...item,
        runningDue
      };
    });

    res.status(200).json({
      success: true,
      data: {
        buyer,
        sales,
        kpis: {
          totalPurchasesValue: buyer.totalPurchasesValue || 0,
          totalPaymentsMade: buyer.totalPaymentsMade || 0,
          outstandingDueBalance: buyer.outstandingDueBalance || 0,
          totalPaddyPurchasedKg: buyer.totalPaddyPurchasedKg || 0,
          totalPaddyPurchasedQuintals: Number(((buyer.totalPaddyPurchasedKg || 0) / 100).toFixed(2)),
          salesCount: sales.length
        },
        ledger: [...ledger].reverse(),
        ledgerChronological: ledger
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Record a Wholesale Paddy Sale & Dispatch
 */
const recordPaddySale = async (req, res, next) => {
  try {
    const {
      buyerId,
      saleDate,
      variety = 'General Paddy',
      qualityGrade = 'STANDARD',
      inputUnit = 'QUINTAL',
      quantitySold,
      saleRatePerUnit,
      transportMode = 'TRUCK',
      vehicleNumber,
      driverName,
      driverPhone,
      destination,
      transportCost = 0,
      transportPaidBy = 'BUYER',
      ewayBillNumber,
      bagCount = 0,
      amountPaid = 0,
      paymentMethod = 'CASH',
      transactionRef,
      notes
    } = req.body;

    const buyer = await PaddyBuyer.findById(buyerId);
    if (!buyer) {
      return res.status(404).json({
        success: false,
        message: 'Buyer not found.',
        error: 'BUYER_NOT_FOUND'
      });
    }

    const qty = Number(quantitySold);
    const rate = Number(saleRatePerUnit);

    if (!qty || qty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Quantity sold must be greater than zero.',
        error: 'INVALID_QUANTITY'
      });
    }

    if (!rate || rate <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Sale rate must be greater than zero.',
        error: 'INVALID_RATE'
      });
    }

    // Weight Normalization in KG
    let soldWeightKg = 0;
    let saleRatePerKg = 0;

    if (inputUnit === 'QUINTAL') {
      soldWeightKg = Number((qty * 100).toFixed(2));
      saleRatePerKg = Number((rate / 100).toFixed(4));
    } else if (inputUnit === 'TON') {
      soldWeightKg = Number((qty * 1000).toFixed(2));
      saleRatePerKg = Number((rate / 1000).toFixed(4));
    } else {
      soldWeightKg = qty;
      saleRatePerKg = rate;
    }

    const soldWeightQuintals = Number((soldWeightKg / 100).toFixed(2));
    const soldWeightTons = Number((soldWeightKg / 1000).toFixed(3));
    const grossSaleValue = Number((qty * rate).toFixed(2));

    // Verify Stock Availability from Inventory
    const inventory = await PaddyInventory.findOne({ variety: variety.trim() });
    if (!inventory || inventory.currentStockKg < soldWeightKg) {
      const availQtl = inventory ? inventory.currentStockQuintals : 0;
      return res.status(400).json({
        success: false,
        message: `Insufficient paddy stock for variety "${variety}". Requested: ${soldWeightQuintals} Qtl, Available in godown: ${availQtl} Qtl.`,
        error: 'INSUFFICIENT_STOCK'
      });
    }

    // Deduct Stock from Inventory
    const prevStockKg = Number(inventory.currentStockKg);
    const newStockKg = Number((prevStockKg - soldWeightKg).toFixed(2));
    const costRatePerKg = inventory.averageCostPerKg || 0;
    const newValuation = Number((newStockKg * costRatePerKg).toFixed(2));

    inventory.currentStockKg = newStockKg;
    inventory.currentStockQuintals = Number((newStockKg / 100).toFixed(2));
    inventory.currentStockTons = Number((newStockKg / 1000).toFixed(3));
    inventory.totalValuation = newValuation;
    inventory.totalSoldKg = Number(((inventory.totalSoldKg || 0) + soldWeightKg).toFixed(2));
    inventory.totalSalesRevenue = Number(((inventory.totalSalesRevenue || 0) + grossSaleValue).toFixed(2));
    inventory.lastSaleDate = saleDate ? new Date(saleDate) : new Date();
    await inventory.save();

    // Financial calculations
    const paid = Number(amountPaid) || 0;
    const remainingDueAmount = Math.max(0, Number((grossSaleValue - paid).toFixed(2)));

    let paymentStatus = 'DUE';
    if (remainingDueAmount <= 0) {
      paymentStatus = 'PAID';
    } else if (paid > 0) {
      paymentStatus = 'PARTIALLY_PAID';
    }

    const saleNumber = await generateVoucherNumber('PSALE', PaddySale);

    // Create Paddy Sale Record
    const sale = await PaddySale.create({
      saleNumber,
      saleDate: parseTransactionDate(saleDate),
      buyerId: buyer._id,
      buyerName: buyer.name,
      businessName: buyer.businessName,
      mobileNumber: buyer.mobileNumber,
      variety: variety.trim(),
      qualityGrade,
      inputUnit,
      quantitySold: qty,
      quantitySoldKg: soldWeightKg,
      quantitySoldQuintals: soldWeightQuintals,
      quantitySoldTons: soldWeightTons,
      saleRatePerUnit: rate,
      saleRatePerKg,
      grossSaleValue,
      transportMode,
      vehicleNumber: (vehicleNumber || '').trim(),
      driverName: (driverName || '').trim(),
      driverPhone: (driverPhone || '').trim(),
      destination: (destination || buyer.destinationCity || '').trim(),
      transportCost: Number(transportCost) || 0,
      transportPaidBy,
      ewayBillNumber: (ewayBillNumber || '').trim(),
      bagCount: Number(bagCount) || 0,
      amountPaid: paid,
      paymentMethod,
      transactionRef: (transactionRef || '').trim(),
      remainingDueAmount,
      paymentStatus,
      notes: (notes || '').trim(),
      recordedBy: req.user._id
    });

    // Record Stock Movement Ledger
    await PaddyStockMovement.create({
      movementDate: sale.saleDate,
      variety: inventory.variety,
      movementType: 'WHOLESALE_SALE',
      referenceModel: 'RiceSale',
      referenceId: sale._id,
      referenceNumber: saleNumber,
      quantityChangedKg: -soldWeightKg,
      quantityChangedQuintals: -soldWeightQuintals,
      previousStockKg: prevStockKg,
      newStockKg,
      costRatePerKg,
      costRatePerQuintal: Number((costRatePerKg * 100).toFixed(2)),
      totalTransactionValue: grossSaleValue,
      notes: `Wholesale dispatch to ${buyer.name} (${qty} ${inputUnit})`,
      recordedBy: req.user._id
    });

    // Update Buyer Account
    buyer.totalPurchasesValue = Number(((buyer.totalPurchasesValue || 0) + grossSaleValue).toFixed(2));
    buyer.totalPaymentsMade = Number(((buyer.totalPaymentsMade || 0) + paid).toFixed(2));
    buyer.outstandingDueBalance = Number(((buyer.outstandingDueBalance || 0) + remainingDueAmount).toFixed(2));
    buyer.totalPaddyPurchasedKg = Number(((buyer.totalPaddyPurchasedKg || 0) + soldWeightKg).toFixed(2));
    buyer.totalPaddyPurchasedQuintals = Number(((buyer.totalPaddyPurchasedKg || 0) / 100).toFixed(2));
    buyer.lastSaleDate = sale.saleDate;
    if (paid > 0) buyer.lastPaymentDate = sale.saleDate;
    await buyer.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PADDY_WHOLESALE_SOLD',
      entityType: 'PaddySale',
      entityId: sale._id,
      details: {
        saleNumber,
        buyer: buyer.name,
        soldWeightKg,
        grossSaleValue,
        remainingDueAmount,
        newStockKg
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    await sale.populate([
      { path: 'buyerId', select: 'buyerId name businessName mobileNumber outstandingDueBalance' },
      { path: 'recordedBy', select: 'name' }
    ]);

    res.status(201).json({
      success: true,
      message: `Paddy wholesale sale ${saleNumber} recorded and dispatched successfully.`,
      data: {
        sale,
        inventorySummary: {
          remainingStockKg: inventory.currentStockKg,
          remainingStockQuintals: inventory.currentStockQuintals
        },
        buyerSummary: {
          outstandingDueBalance: buyer.outstandingDueBalance
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get paginated Paddy Sales list
 */
const getPaddySales = async (req, res, next) => {
  try {
    const { buyerId, variety, paymentStatus, search, page = 1, limit = 25 } = req.query || {};

    const query = {};
    if (buyerId) query.buyerId = buyerId;
    if (variety) query.variety = variety;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    if (search) {
      query.$or = [
        { saleNumber: { $regex: search, $options: 'i' } },
        { buyerName: { $regex: search, $options: 'i' } },
        { businessName: { $regex: search, $options: 'i' } },
        { vehicleNumber: { $regex: search, $options: 'i' } },
        { destination: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [sales, totalCount, totals] = await Promise.all([
      PaddySale.find(query)
        .populate('buyerId', 'buyerId name businessName mobileNumber outstandingDueBalance')
        .populate('recordedBy', 'name')
        .sort({ saleDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      PaddySale.countDocuments(query),
      PaddySale.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalSalesValue: { $sum: '$grossSaleValue' },
            totalPaidAmount: { $sum: '$amountPaid' },
            totalDueAmount: { $sum: '$remainingDueAmount' },
            totalWeightKg: { $sum: '$quantitySoldKg' }
          }
        }
      ])
    ]);

    const aggregateTotals = totals[0] || {
      totalSalesValue: 0,
      totalPaidAmount: 0,
      totalDueAmount: 0,
      totalWeightKg: 0
    };

    res.status(200).json({
      success: true,
      data: {
        sales,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalCount / limitNum) || 1
        },
        summary: {
          totalSalesValue: Number(aggregateTotals.totalSalesValue.toFixed(2)),
          totalPaidAmount: Number(aggregateTotals.totalPaidAmount.toFixed(2)),
          totalDueAmount: Number(aggregateTotals.totalDueAmount.toFixed(2)),
          totalWeightKg: Number(aggregateTotals.totalWeightKg.toFixed(2)),
          totalWeightQuintals: Number((aggregateTotals.totalWeightKg / 100).toFixed(2))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single sale by ID
 */
const getPaddySaleById = async (req, res, next) => {
  try {
    const sale = await PaddySale.findById(req.params.id)
      .populate('buyerId')
      .populate('recordedBy', 'name email');

    if (!sale) {
      return res.status(404).json({
        success: false,
        message: 'Paddy sale record not found.',
        error: 'NOT_FOUND'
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

/**
 * Pay due amount on wholesale sale
 */
const paySaleDue = async (req, res, next) => {
  try {
    const { amount, paymentMethod = 'CASH', transactionRef, paymentDate } = req.body;
    const sale = await PaddySale.findById(req.params.id);

    if (!sale) {
      return res.status(404).json({
        success: false,
        message: 'Sale record not found.',
        error: 'NOT_FOUND'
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

    if (payAmount > sale.remainingDueAmount) {
      return res.status(400).json({
        success: false,
        message: `Payment amount (₹${payAmount}) exceeds invoice due (₹${sale.remainingDueAmount}).`,
        error: 'EXCEEDS_DUE'
      });
    }

    sale.amountPaid = Number((sale.amountPaid + payAmount).toFixed(2));
    sale.remainingDueAmount = Math.max(0, Number((sale.remainingDueAmount - payAmount).toFixed(2)));
    sale.paymentStatus = sale.remainingDueAmount <= 0 ? 'PAID' : 'PARTIALLY_PAID';
    await sale.save();

    const buyer = await PaddyBuyer.findById(sale.buyerId);
    if (buyer) {
      buyer.totalPaymentsMade = Number(((buyer.totalPaymentsMade || 0) + payAmount).toFixed(2));
      buyer.outstandingDueBalance = Math.max(0, Number(((buyer.outstandingDueBalance || 0) - payAmount).toFixed(2)));
      buyer.lastPaymentDate = paymentDate ? new Date(paymentDate) : new Date();
      await buyer.save();
    }

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PADDY_SALE_DUE_COLLECTED',
      entityType: 'PaddySale',
      entityId: sale._id,
      details: {
        saleNumber: sale.saleNumber,
        collected: payAmount,
        method: paymentMethod,
        remainingDue: sale.remainingDueAmount
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Due payment of ₹${payAmount.toLocaleString('en-IN')} recorded successfully.`,
      data: { sale }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get dedicated Transport & Logistics Dispatches view (Section 5.G)
 */
const getTransportDispatches = async (req, res, next) => {
  try {
    const { destination, deliveryStatus, vehicleNumber, search } = req.query || {};

    const query = { vehicleNumber: { $exists: true, $ne: '' } };
    if (destination) query.destination = { $regex: destination, $options: 'i' };
    if (deliveryStatus) query.deliveryStatus = deliveryStatus;
    if (vehicleNumber) query.vehicleNumber = { $regex: vehicleNumber, $options: 'i' };

    if (search) {
      query.$or = [
        { vehicleNumber: { $regex: search, $options: 'i' } },
        { driverName: { $regex: search, $options: 'i' } },
        { destination: { $regex: search, $options: 'i' } },
        { buyerName: { $regex: search, $options: 'i' } },
        { saleNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const dispatches = await PaddySale.find(query)
      .populate('buyerId', 'name businessName mobileNumber destinationCity')
      .sort({ saleDate: -1, createdAt: -1 })
      .limit(100);

    const totalFreightCost = dispatches.reduce((sum, d) => sum + (d.transportCost || 0), 0);
    const totalDispatchedQuintals = dispatches.reduce((sum, d) => sum + (d.quantitySoldQuintals || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        dispatches,
        summary: {
          totalTrips: dispatches.length,
          totalFreightCost,
          totalDispatchedQuintals
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getBuyers,
  getBuyerById,
  createBuyer,
  updateBuyer,
  getBuyerProfile360,
  recordPaddySale,
  getPaddySales,
  getPaddySaleById,
  paySaleDue,
  getTransportDispatches
};
