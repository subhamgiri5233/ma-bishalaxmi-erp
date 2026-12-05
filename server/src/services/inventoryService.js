const Category = require('../models/Category');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const Customer = require('../models/Customer');
const Mahajon = require('../models/Mahajon');
const Payment = require('../models/Payment');
const StockMovement = require('../models/StockMovement');
const StockAdjustment = require('../models/StockAdjustment');
const { MOVEMENT_TYPES } = require('../constants/movementTypes');
const { logAudit } = require('./auditService');
const { parseTransactionDate } = require('../utils/dateUtils');

// Helper to generate readable sequential voucher numbers
const generateVoucherNumber = async (prefix, Model) => {
  const date = new Date();
  const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const count = await Model.countDocuments();
  const sequence = String(count + 1).padStart(4, '0');
  return `${prefix}-${yearMonth}-${sequence}`;
};

// Helper to generate readable sequential customer ID scoped by business section
const generateCustomerId = async (businessModule = 'BUSINESS') => {
  const prefix = businessModule === 'JEWELLERY' ? 'JCUST-' : 'CUST-';
  const lastCustomer = await Customer.findOne({ customerId: { $regex: `^${prefix}` } })
    .sort({ customerId: -1 })
    .select('customerId')
    .lean();

  if (lastCustomer && lastCustomer.customerId) {
    const num = parseInt(lastCustomer.customerId.replace(prefix, ''), 10);
    if (!isNaN(num)) {
      return `${prefix}${num + 1}`;
    }
  }

  const count = await Customer.countDocuments();
  return `${prefix}${String(count + 1001)}`;
};

/**
 * Record a Category-Direct Purchase
 */
// Resolve dual-unit quantities into base stock unit (1 [txUnit] = factor * [category.unit])
const resolveUnitConversion = (category, requestedUnit, quantity, requestedFactor) => {
  const qty = Number(quantity);
  const baseUnit = category.unit;
  const txUnit = (requestedUnit && String(requestedUnit).trim()) || baseUnit;

  let factor = 1;
  if (txUnit !== baseUnit) {
    const parsedFactor = Number(requestedFactor);
    if (Number.isFinite(parsedFactor) && parsedFactor > 0) {
      factor = parsedFactor;
    } else if (category.secondaryUnit === txUnit && Number(category.conversionFactor) > 0) {
      factor = Number(category.conversionFactor);
    } else {
      const error = new Error(
        `Conversion factor is required to transact '${category.name}' in ${txUnit} (base unit: ${baseUnit}).`
      );
      error.statusCode = 400;
      error.errorCode = 'MISSING_CONVERSION_FACTOR';
      throw error;
    }
  }

  const baseQuantity = Number((qty * factor).toFixed(3));
  return { qty, txUnit, baseUnit, factor, baseQuantity };
};

const recordPurchase = async ({
  categoryId,
  quantity,
  unit,
  conversionFactor,
  totalAmount,
  purchaseDate,
  mahajonId = null,
  supplierName,
  invoiceRefNumber,
  advanceAdjusted = 0,
  paidAmount,
  paymentMode = 'CASH',
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    const error = new Error('Category not found.');
    error.statusCode = 404;
    throw error;
  }

  const prevStock = Number(category.currentStock || 0);
  const prevAvgCost = Number(category.averagePurchaseRate || 0);
  const qty = Number(quantity);
  const total = Number(totalAmount);

  if (qty <= 0) {
    const error = new Error('Purchase quantity must be greater than zero.');
    error.statusCode = 400;
    throw error;
  }

  if (total < 0) {
    const error = new Error('Total purchase amount cannot be negative.');
    error.statusCode = 400;
    throw error;
  }

  // Resolve optional Mahajon & validate advance adjustment BEFORE stock update
  let resolvedMahajon = null;
  let finalSupplierName = (supplierName || '').trim();
  const reqAdvance = Math.max(0, Number(advanceAdjusted) || 0);
  let appliedAdvance = 0;

  if (mahajonId) {
    resolvedMahajon = await Mahajon.findById(mahajonId);
    if (!resolvedMahajon) {
      const error = new Error('Selected Mahajon not found.');
      error.statusCode = 404;
      throw error;
    }
    if (!finalSupplierName) {
      finalSupplierName = resolvedMahajon.name;
    }
    if (reqAdvance > 0) {
      const availAdv = Number(resolvedMahajon.advanceBalance || 0);
      if (reqAdvance > availAdv + 0.01) {
        const error = new Error(
          `Requested advance adjustment (₹${reqAdvance.toFixed(2)}) exceeds Mahajon's available advance balance (₹${availAdv.toFixed(2)}).`
        );
        error.statusCode = 400;
        throw error;
      }
      appliedAdvance = Number(Math.min(total, availAdv, reqAdvance).toFixed(2));
    }
  } else if (reqAdvance > 0) {
    const error = new Error('Select a registered Mahajon to adjust an advance balance.');
    error.statusCode = 400;
    throw error;
  }

  const netPayableAfterAdv = Math.max(0, Number((total - appliedAdvance).toFixed(2)));
  const paidNow =
    paidAmount !== undefined && paidAmount !== '' && paidAmount !== null
      ? Math.max(0, Math.min(netPayableAfterAdv, Number(paidAmount) || 0))
      : netPayableAfterAdv;
  const dueToMahajon = Math.max(0, Number((netPayableAfterAdv - paidNow).toFixed(2)));

  const { txUnit, baseUnit, factor, baseQuantity } = resolveUnitConversion(
    category,
    unit,
    qty,
    conversionFactor
  );

  // Auto-calculated Cost per transaction unit & per base stock unit
  const unitRate = Number((total / qty).toFixed(2));
  const baseUnitRate = Number((total / baseQuantity).toFixed(2));

  // Moving Weighted Average Cost (WAC) Calculation in base stock unit
  let newAvgCost = baseUnitRate;
  if (prevStock > 0 && prevAvgCost > 0) {
    newAvgCost = Number((((prevStock * prevAvgCost) + total) / (prevStock + baseQuantity)).toFixed(2));
  }

  const newStock = Number((prevStock + baseQuantity).toFixed(3));

  // Update Category stock state (strictly in base unit)
  category.currentStock = newStock;
  category.averagePurchaseRate = newAvgCost;
  category.latestPurchaseRate = baseUnitRate;
  await category.save();

  // Create Purchase voucher
  const purchaseNumber = await generateVoucherNumber('PUR', Purchase);
  const now = new Date();
  const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const autoInvoiceRef = invoiceRefNumber && invoiceRefNumber.trim()
    ? invoiceRefNumber.trim()
    : `PINV-${yyyymmdd}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  const parsedPurchaseDate = parseTransactionDate(purchaseDate);

  const purchase = await Purchase.create({
    purchaseNumber,
    purchaseDate: parsedPurchaseDate,
    categoryId: category._id,
    categoryName: category.name,
    quantity: qty,
    unit: txUnit,
    baseQuantity,
    baseUnit,
    totalAmount: total,
    unitRate,
    supplierName: finalSupplierName,
    mahajonId: resolvedMahajon ? resolvedMahajon._id : null,
    advanceAdjusted: appliedAdvance,
    paidAmount: Number(paidNow.toFixed(2)),
    dueToMahajon,
    paymentMode: paymentMode || 'CASH',
    invoiceRefNumber: autoInvoiceRef,
    notes: notes || '',
    recordedBy: user._id,
    prevAvgCost,
    newAvgCost,
    status: 'COMPLETED'
  });

  // Update Mahajon balance if linked
  if (resolvedMahajon) {
    resolvedMahajon.advanceBalance = Math.max(
      0,
      Number(((resolvedMahajon.advanceBalance || 0) - appliedAdvance).toFixed(2))
    );
    resolvedMahajon.totalPurchasesAmount = Number(
      ((resolvedMahajon.totalPurchasesAmount || 0) + total).toFixed(2)
    );
    resolvedMahajon.totalAmountPaid = Number(
      ((resolvedMahajon.totalAmountPaid || 0) + appliedAdvance + paidNow).toFixed(2)
    );
    resolvedMahajon.payableBalance = Number(
      ((resolvedMahajon.payableBalance || 0) + dueToMahajon).toFixed(2)
    );
    resolvedMahajon.lastTransactionDate = parsedPurchaseDate;
    await resolvedMahajon.save();
  }

  // Log immutable Stock Movement ledger entry (in base unit)
  await StockMovement.create({
    movementDate: purchase.purchaseDate,
    categoryId: category._id,
    categoryName: category.name,
    movementType: MOVEMENT_TYPES.PURCHASE,
    referenceModel: 'Purchase',
    referenceId: purchase._id,
    referenceNumber: purchase.purchaseNumber,
    quantityChanged: baseQuantity,
    unit: baseUnit,
    previousStock: prevStock,
    newStock,
    unitRate: baseUnitRate,
    totalValuationImpact: total,
    performedBy: user._id,
    notes: `Category purchase: ${category.name} (${qty} ${txUnit}${txUnit !== baseUnit ? ` = ${baseQuantity} ${baseUnit}, factor ${factor}` : ''}) from ${finalSupplierName || 'Supplier'} (Voucher ${purchaseNumber})`
  });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'PURCHASE_RECORDED',
    entityType: 'Purchase',
    entityId: purchase._id,
    details: { purchaseNumber, category: category.name, quantity: qty, unit: txUnit, baseQuantity, baseUnit, unitRate, totalAmount: total, advanceAdjusted: appliedAdvance },
    ipAddress,
    userAgent
  });

  await purchase.populate([
    { path: 'mahajonId', select: 'mahajonId name firmName mobileNumber advanceBalance' },
    { path: 'recordedBy', select: 'name mobileNumber' }
  ]);
  return purchase;
};

/**
 * Record a Sale with Single OR Multiple Category Items & Dual Payment
 */
const recordSale = async ({
  customerId,
  customerName,
  customerMobile,
  items, // Array of { categoryId, quantity, sellingRate }
  categoryId, // Fallback for single item
  quantity, // Fallback for single item
  sellingRate, // Fallback for single item
  paymentType,
  paymentMethod,
  advanceAdjusted = 0,
  amountPaid = 0,
  dueAmount = 0,
  dueDate = null,
  onlineDetails = {},
  offlineDetails = {},
  creditDetails = {},
  salesDate,
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  // 1. Normalize items array
  let rawItems = [];
  if (Array.isArray(items) && items.length > 0) {
    rawItems = items;
  } else if (categoryId) {
    rawItems = [{ categoryId, quantity, sellingRate }];
  } else {
    const error = new Error('At least one category item is required for the sale.');
    error.statusCode = 400;
    throw error;
  }

  // Validate requested advance adjustment upfront before mutating stock
  const reqAdvance = Math.max(0, Number(advanceAdjusted) || 0);
  if (reqAdvance > 0) {
    if (!customerId) {
      const error = new Error('Select a registered customer to adjust an advance balance.');
      error.statusCode = 400;
      throw error;
    }
    const checkCust = await Customer.findById(customerId);
    if (!checkCust) {
      const error = new Error('Selected customer not found.');
      error.statusCode = 404;
      throw error;
    }
    const availAdv = Number(checkCust.advanceBalance || 0);
    if (reqAdvance > availAdv + 0.01) {
      const error = new Error(
        `Requested advance adjustment (₹${reqAdvance.toFixed(2)}) exceeds customer's available advance balance (₹${availAdv.toFixed(2)}).`
      );
      error.statusCode = 400;
      throw error;
    }
  }

  // 2. Validate and process each item
  const processedItems = [];
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const cat = await Category.findById(item.categoryId);
    if (!cat) {
      const error = new Error(`Category item #${i + 1} not found.`);
      error.statusCode = 404;
      throw error;
    }

    const { qty, txUnit, baseUnit, baseQuantity } = resolveUnitConversion(
      cat,
      item.unit,
      item.quantity,
      item.conversionFactor
    );
    const rate = Number(item.sellingRate);

    if (!qty || qty <= 0) {
      const error = new Error(`Quantity for '${cat.name}' must be greater than zero.`);
      error.statusCode = 400;
      throw error;
    }

    if (rate < 0) {
      const error = new Error(`Selling rate for '${cat.name}' cannot be negative.`);
      error.statusCode = 400;
      throw error;
    }

    const availableStock = Number(cat.currentStock || 0);
    if (availableStock < baseQuantity) {
      const error = new Error(
        `Insufficient stock for '${cat.name}'. Available: ${availableStock} ${baseUnit}, Requested: ${qty} ${txUnit}${txUnit !== baseUnit ? ` (${baseQuantity} ${baseUnit})` : ''}.`
      );
      error.statusCode = 400;
      throw error;
    }

    const prevStock = availableStock;
    const unitCostAtSale = Number(cat.averagePurchaseRate || 0);
    const itemTotal = Number((qty * rate).toFixed(2));
    const itemCogs = Number((baseQuantity * unitCostAtSale).toFixed(2));
    const itemProfit = Number((itemTotal - itemCogs).toFixed(2));

    // Atomic stock decrement in category base unit
    const updatedCategory = await Category.findOneAndUpdate(
      { _id: item.categoryId, currentStock: { $gte: baseQuantity } },
      { $inc: { currentStock: -baseQuantity } },
      { returnDocument: 'after' }
    );

    if (!updatedCategory) {
      const error = new Error(
        `Stock check conflict: Stock for '${cat.name}' was modified concurrently. Please refresh and try again.`
      );
      error.statusCode = 409;
      throw error;
    }

    const newStock = Number(updatedCategory.currentStock.toFixed(3));

    processedItems.push({
      categoryId: cat._id,
      categoryName: cat.name,
      unit: txUnit,
      quantity: qty,
      baseQuantity,
      baseUnit,
      sellingRate: rate,
      totalAmount: itemTotal,
      unitCostAtSale,
      totalCogs: itemCogs,
      grossProfit: itemProfit,
      prevStock,
      newStock
    });
  }

  // 3. Aggregate totals
  const totalAmount = Number(processedItems.reduce((sum, it) => sum + it.totalAmount, 0).toFixed(2));
  const totalCogs = Number(processedItems.reduce((sum, it) => sum + it.totalCogs, 0).toFixed(2));
  const grossProfit = Number((totalAmount - totalCogs).toFixed(2));
  const totalQuantity = Number(processedItems.reduce((sum, it) => sum + it.quantity, 0).toFixed(3));

  // 4. Resolve Customer Account first so advance balance is known
  let resolvedCustomer = null;
  const targetCustName = (customerName || '').trim();
  const targetCustMobile = (customerMobile || '').trim();
  const lowerName = targetCustName.toLowerCase();
  const isWalkInName =
    !targetCustName ||
    lowerName === 'others' ||
    lowerName.includes('walk-in') ||
    targetCustName === 'সাধারণ নগদ গ্রাহক' ||
    targetCustName === 'সাধারণ গ্রাহক';

  if (customerId) {
    resolvedCustomer = await Customer.findById(customerId);
    if (resolvedCustomer && !resolvedCustomer.businessModule) {
      resolvedCustomer.businessModule = 'BUSINESS';
    }
  } else if (!isWalkInName) {
    if (targetCustMobile) {
      resolvedCustomer = await Customer.findOne({
        mobileNumber: targetCustMobile,
        $or: [{ businessModule: 'BUSINESS' }, { businessModule: { $exists: false } }]
      });
    }
    if (!resolvedCustomer) {
      const generatedId = await generateCustomerId('BUSINESS');
      resolvedCustomer = await Customer.create({
        customerId: generatedId,
        businessModule: 'BUSINESS',
        name: targetCustName,
        mobileNumber: targetCustMobile,
        status: 'ACTIVE'
      });
    }
  }

  // 5. Resolve Advance Adjusted & Payment numbers
  const appliedAdvance = resolvedCustomer && reqAdvance > 0
    ? Number(Math.min(totalAmount, resolvedCustomer.advanceBalance || 0, reqAdvance).toFixed(2))
    : 0;
  const netPayableAfterAdvance = Math.max(0, Number((totalAmount - appliedAdvance).toFixed(2)));

  let resolvedPaid = 0;
  let resolvedDue = 0;
  let resolvedDueDate = dueDate ? new Date(dueDate) : null;

  if (paymentType === 'INSTANT') {
    resolvedPaid = netPayableAfterAdvance;
    resolvedDue = 0;
  } else {
    // CREDIT / BORROW (বাকি)
    resolvedPaid = Number(creditDetails.paidNow !== undefined ? creditDetails.paidNow : amountPaid) || 0;
    if (resolvedPaid < 0) resolvedPaid = 0;
    if (resolvedPaid > netPayableAfterAdvance) resolvedPaid = netPayableAfterAdvance;
    resolvedDue = Math.max(0, Number((netPayableAfterAdvance - resolvedPaid).toFixed(2)));
    if (creditDetails.dueDate) resolvedDueDate = new Date(creditDetails.dueDate);
  }

  // 6. Update Customer Khata balance
  if (resolvedCustomer) {
    resolvedCustomer.advanceBalance = Math.max(
      0,
      Number(((resolvedCustomer.advanceBalance || 0) - appliedAdvance).toFixed(2))
    );
    resolvedCustomer.totalPurchasesAmount = Number(
      ((resolvedCustomer.totalPurchasesAmount || 0) + totalAmount).toFixed(2)
    );
    resolvedCustomer.totalAmountPaid = Number(
      ((resolvedCustomer.totalAmountPaid || 0) + appliedAdvance + resolvedPaid).toFixed(2)
    );
    resolvedCustomer.outstandingBalance = Number(
      ((resolvedCustomer.outstandingBalance || 0) + resolvedDue).toFixed(2)
    );
    const parsedSalesDate = parseTransactionDate(salesDate);
    resolvedCustomer.lastTransactionDate = parsedSalesDate;
    if (resolvedPaid > 0) {
      resolvedCustomer.lastPaymentDate = parsedSalesDate;
    }
    await resolvedCustomer.save();
  }

  // 7. Create Sale record
  const invoiceNumber = await generateVoucherNumber('INV', Sale);
  const sale = await Sale.create({
    invoiceNumber,
    salesDate: parseTransactionDate(salesDate),
    customerId: resolvedCustomer ? resolvedCustomer._id : null,
    customerCode: resolvedCustomer ? resolvedCustomer.customerId : '',
    customerName: resolvedCustomer ? resolvedCustomer.name : (targetCustName || 'Walk-in Customer'),
    customerMobile: resolvedCustomer ? (resolvedCustomer.mobileNumber || targetCustMobile) : targetCustMobile,
    items: processedItems,
    // Convenience fields
    categoryId: processedItems[0]?.categoryId,
    categoryName: processedItems.map((i) => i.categoryName).join(', '),
    quantity: totalQuantity,
    unit: processedItems[0]?.unit || 'Unit',
    sellingRate: processedItems[0]?.sellingRate || 0,
    totalAmount,
    totalQuantity,
    totalCogs,
    grossProfit,
    paymentType,
    paymentMethod: paymentMethod || (paymentType === 'INSTANT' ? 'CASH' : 'CREDIT'),
    advanceAdjusted: appliedAdvance,
    amountPaid: resolvedPaid,
    dueAmount: resolvedDue,
    dueDate: resolvedDueDate,
    onlineDetails: {
      utrNumber: onlineDetails.utrNumber || '',
      paymentStatus: onlineDetails.paymentStatus || 'COMPLETED'
    },
    offlineDetails: {
      receivedBy: offlineDetails.receivedBy || '',
      signatureData: offlineDetails.signatureData || ''
    },
    creditDetails: {
      paidNow: resolvedPaid,
      remainingDue: resolvedDue,
      dueDate: resolvedDueDate
    },
    notes: notes || '',
    recordedBy: user._id,
    status: 'COMPLETED'
  });

  // 8. If upfront payment collected, create Payment receipt
  if (resolvedPaid > 0) {
    const receiptNumber = await generateVoucherNumber('PAY', Payment);
    await Payment.create({
      receiptNumber,
      paymentDate: sale.salesDate,
      customerId: resolvedCustomer ? resolvedCustomer._id : null,
      customerName: sale.customerName,
      customerMobile: sale.customerMobile,
      saleId: sale._id,
      amount: resolvedPaid,
      paymentMode: paymentMethod === 'ONLINE' ? 'ONLINE' : 'CASH',
      paymentSource: 'SALE_INSTANT',
      utrNumber: onlineDetails.utrNumber || '',
      receivedBy: offlineDetails.receivedBy || (user.name || ''),
      signatureData: offlineDetails.signatureData || '',
      notes: `Payment for Sale Invoice ${invoiceNumber}`,
      recordedBy: user._id
    });
  }

  // 9. Log immutable Stock Movement ledger entry for each item sold (in base stock unit)
  for (const it of processedItems) {
    await StockMovement.create({
      movementDate: sale.salesDate,
      categoryId: it.categoryId,
      categoryName: it.categoryName,
      movementType: MOVEMENT_TYPES.SALE,
      referenceModel: 'Sale',
      referenceId: sale._id,
      referenceNumber: sale.invoiceNumber,
      quantityChanged: -it.baseQuantity,
      unit: it.baseUnit,
      previousStock: it.prevStock,
      newStock: it.newStock,
      unitRate: it.unitCostAtSale,
      totalValuationImpact: -it.totalCogs,
      performedBy: user._id,
      notes: `Sale to ${sale.customerName} (${it.quantity} ${it.unit}${it.unit !== it.baseUnit ? ` = ${it.baseQuantity} ${it.baseUnit}` : ''} ${it.categoryName})`
    });
  }

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'SALE_RECORDED',
    entityType: 'Sale',
    entityId: sale._id,
    details: {
      invoiceNumber,
      categoriesCount: processedItems.length,
      categories: processedItems.map((i) => `${i.quantity} ${i.unit} ${i.categoryName}`).join(', '),
      totalAmount,
      paymentType,
      paid: resolvedPaid,
      due: resolvedDue
    },
    ipAddress,
    userAgent
  });

  await sale.populate([
    { path: 'customerId', select: 'customerId name mobileNumber address outstandingBalance' },
    { path: 'recordedBy', select: 'name mobileNumber' }
  ]);
  return sale;
};

/**
 * Cancel a Purchase Voucher and reverse Category stock
 */
const cancelPurchase = async ({ purchaseId, reason, user, ipAddress, userAgent }) => {
  const purchase = await Purchase.findById(purchaseId);
  if (!purchase) {
    const error = new Error('Purchase record not found.');
    error.statusCode = 404;
    throw error;
  }

  if (purchase.status === 'CANCELLED') {
    const error = new Error('This purchase has already been cancelled.');
    error.statusCode = 400;
    throw error;
  }

  const category = await Category.findById(purchase.categoryId);
  const reverseQty = Number(purchase.baseQuantity || purchase.quantity);
  const reverseUnit = purchase.baseUnit || purchase.unit;
  if (!category || category.currentStock < reverseQty) {
    const error = new Error(
      `Cannot cancel purchase: Current stock for '${purchase.categoryName}' (${category ? category.currentStock : 0} ${reverseUnit}) is less than purchased quantity (${reverseQty} ${reverseUnit}). Some goods have already been sold.`
    );
    error.statusCode = 400;
    throw error;
  }

  const prevStock = Number(category.currentStock);
  const newStock = Number((prevStock - reverseQty).toFixed(3));
  category.currentStock = newStock;
  await category.save();

  await StockMovement.create({
    movementDate: new Date(),
    categoryId: category._id,
    categoryName: category.name,
    movementType: MOVEMENT_TYPES.PURCHASE_CANCEL,
    referenceModel: 'Purchase',
    referenceId: purchase._id,
    referenceNumber: purchase.purchaseNumber,
    quantityChanged: -reverseQty,
    unit: reverseUnit,
    previousStock: prevStock,
    newStock,
    unitRate: purchase.unitRate,
    totalValuationImpact: -purchase.totalAmount,
    performedBy: user._id,
    notes: `Reversal of purchase ${purchase.purchaseNumber}. Reason: ${reason}`
  });

  purchase.status = 'CANCELLED';
  purchase.cancelledAt = new Date();
  purchase.cancellationReason = reason;
  await purchase.save();

  // Reverse Mahajon ledger if linked
  if (purchase.mahajonId) {
    const mahajon = await Mahajon.findById(purchase.mahajonId);
    if (mahajon) {
      const advAdj = Number(purchase.advanceAdjusted || 0);
      const paidAmt = Number(purchase.paidAmount || 0);
      const dueAmt = Number(purchase.dueToMahajon || 0);
      mahajon.advanceBalance = Number(((mahajon.advanceBalance || 0) + advAdj).toFixed(2));
      mahajon.totalPurchasesAmount = Math.max(0, Number(((mahajon.totalPurchasesAmount || 0) - (purchase.totalAmount || 0)).toFixed(2)));
      mahajon.totalAmountPaid = Math.max(0, Number(((mahajon.totalAmountPaid || 0) - (advAdj + paidAmt)).toFixed(2)));
      mahajon.payableBalance = Math.max(0, Number(((mahajon.payableBalance || 0) - dueAmt).toFixed(2)));
      await mahajon.save();
    }
  }

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'PURCHASE_CANCELLED',
    entityType: 'Purchase',
    entityId: purchase._id,
    details: { purchaseNumber: purchase.purchaseNumber, reason },
    ipAddress,
    userAgent
  });

  return purchase;
};

/**
 * Cancel a Sale Voucher and restore Category stock for all items & customer khata
 */
const cancelSale = async ({ saleId, reason, user, ipAddress, userAgent }) => {
  const sale = await Sale.findById(saleId);
  if (!sale) {
    const error = new Error('Sale invoice not found.');
    error.statusCode = 404;
    throw error;
  }

  if (sale.status === 'CANCELLED') {
    const error = new Error('This sale has already been cancelled.');
    error.statusCode = 400;
    throw error;
  }

  const itemsToRestore =
    sale.items && sale.items.length > 0
      ? sale.items
      : [
          {
            categoryId: sale.categoryId,
            categoryName: sale.categoryName,
            quantity: sale.quantity,
            baseQuantity: sale.quantity,
            unit: sale.unit,
            baseUnit: sale.unit,
            sellingRate: sale.sellingRate,
            totalCogs: sale.totalCogs
          }
        ];

  for (const it of itemsToRestore) {
    if (!it.categoryId) continue;
    const cat = await Category.findById(it.categoryId);
    const restoreQty = Number(it.baseQuantity || it.quantity);
    const restoreUnit = it.baseUnit || it.unit || (cat ? cat.unit : 'Unit');
    const prevStock = Number(cat ? cat.currentStock : 0);
    const newStock = Number((prevStock + restoreQty).toFixed(3));

    if (cat) {
      cat.currentStock = newStock;
      await cat.save();
    }

    await StockMovement.create({
      movementDate: new Date(),
      categoryId: it.categoryId,
      categoryName: it.categoryName,
      movementType: MOVEMENT_TYPES.SALE_CANCEL,
      referenceModel: 'Sale',
      referenceId: sale._id,
      referenceNumber: sale.invoiceNumber,
      quantityChanged: restoreQty,
      unit: restoreUnit,
      previousStock: prevStock,
      newStock,
      unitRate: it.sellingRate,
      totalValuationImpact: it.totalCogs || 0,
      performedBy: user._id,
      notes: `Reversal of sale ${sale.invoiceNumber} for ${it.categoryName}. Reason: ${reason}`
    });
  }

  // Restore customer balance if linked
  if (sale.customerId) {
    const customer = await Customer.findById(sale.customerId);
    if (customer) {
      const advAdj = Number(sale.advanceAdjusted || 0);
      customer.advanceBalance = Number(((customer.advanceBalance || 0) + advAdj).toFixed(2));
      customer.totalPurchasesAmount = Math.max(
        0,
        Number(((customer.totalPurchasesAmount || 0) - sale.totalAmount).toFixed(2))
      );
      customer.totalAmountPaid = Math.max(
        0,
        Number(((customer.totalAmountPaid || 0) - (advAdj + sale.amountPaid)).toFixed(2))
      );
      customer.outstandingBalance = Math.max(
        0,
        Number(((customer.outstandingBalance || 0) - sale.dueAmount).toFixed(2))
      );
      await customer.save();
    }
  }

  sale.status = 'CANCELLED';
  sale.cancelledAt = new Date();
  sale.cancellationReason = reason;
  await sale.save();

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'SALE_CANCELLED',
    entityType: 'Sale',
    entityId: sale._id,
    details: { invoiceNumber: sale.invoiceNumber, reason },
    ipAddress,
    userAgent
  });

  return sale;
};

/**
 * Record a Manual Category Stock Adjustment
 */
const recordAdjustment = async ({
  categoryId,
  adjustmentType,
  quantity,
  reason,
  date,
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    const error = new Error('Category not found.');
    error.statusCode = 404;
    throw error;
  }

  const prevStock = Number(category.currentStock || 0);
  const qty = Number(quantity);

  if (adjustmentType === 'DECREASE' && prevStock < qty) {
    const error = new Error(
      `Cannot decrease stock by ${qty} ${category.unit}. Current available stock is only ${prevStock} ${category.unit}.`
    );
    error.statusCode = 400;
    throw error;
  }

  const newStock = Number(
    (adjustmentType === 'INCREASE' ? prevStock + qty : prevStock - qty).toFixed(3)
  );

  category.currentStock = newStock;
  await category.save();

  const adjustmentNumber = await generateVoucherNumber('ADJ', StockAdjustment);
  const adjustment = await StockAdjustment.create({
    adjustmentNumber,
    date: date ? new Date(date) : new Date(),
    categoryId: category._id,
    categoryName: category.name,
    adjustmentType,
    quantity: qty,
    reason,
    previousStock: prevStock,
    newStock,
    approvedBy: user._id,
    notes: notes || ''
  });

  await StockMovement.create({
    movementDate: adjustment.date,
    categoryId: category._id,
    categoryName: category.name,
    movementType:
      adjustmentType === 'INCREASE'
        ? MOVEMENT_TYPES.ADJUSTMENT_ADD
        : MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
    referenceModel: 'StockAdjustment',
    referenceId: adjustment._id,
    referenceNumber: adjustment.adjustmentNumber,
    quantityChanged: adjustmentType === 'INCREASE' ? qty : -qty,
    unit: category.unit,
    previousStock: prevStock,
    newStock,
    unitRate: category.averagePurchaseRate,
    totalValuationImpact: (adjustmentType === 'INCREASE' ? qty : -qty) * (category.averagePurchaseRate || 0),
    performedBy: user._id,
    notes: `Manual adjustment: ${reason} (Voucher ${adjustmentNumber})`
  });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'STOCK_ADJUSTED',
    entityType: 'StockAdjustment',
    entityId: adjustment._id,
    details: { adjustmentNumber, category: category.name, type: adjustmentType, quantity: qty, reason },
    ipAddress,
    userAgent
  });

  return adjustment;
};

/**
 * Edit an existing active Purchase Voucher and recalculate Category stock & Moving WAC
 */
const updatePurchase = async ({
  purchaseId,
  categoryId,
  quantity,
  unit,
  conversionFactor,
  totalAmount,
  purchaseDate,
  mahajonId = null,
  supplierName,
  invoiceRefNumber,
  advanceAdjusted = 0,
  paidAmount,
  paymentMode = 'CASH',
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  const purchase = await Purchase.findById(purchaseId);
  if (!purchase) {
    const error = new Error('Purchase record not found.');
    error.statusCode = 404;
    throw error;
  }
  if (purchase.status === 'CANCELLED') {
    const error = new Error('Cannot edit a cancelled purchase voucher.');
    error.statusCode = 400;
    throw error;
  }

  // Validate target Mahajon & advance adjustment upfront before stock changes
  let resolvedMahajon = null;
  let finalSupplierName = supplierName !== undefined ? supplierName : purchase.supplierName;
  const reqAdvance = Math.max(0, Number(advanceAdjusted) || 0);
  if (mahajonId) {
    resolvedMahajon = await Mahajon.findById(mahajonId);
    if (!resolvedMahajon) {
      const error = new Error('Selected Mahajon not found.');
      error.statusCode = 404;
      throw error;
    }
    if (!finalSupplierName || !finalSupplierName.trim()) {
      finalSupplierName = resolvedMahajon.name;
    }
    const sameMahajonPrevAdv =
      purchase.mahajonId && String(purchase.mahajonId) === String(resolvedMahajon._id)
        ? Number(purchase.advanceAdjusted || 0)
        : 0;
    const availAdvAfterRev = Number(((resolvedMahajon.advanceBalance || 0) + sameMahajonPrevAdv).toFixed(2));
    if (reqAdvance > availAdvAfterRev + 0.01) {
      const error = new Error(
        `Requested advance adjustment (₹${reqAdvance.toFixed(2)}) exceeds Mahajon's available advance balance (₹${availAdvAfterRev.toFixed(2)}).`
      );
      error.statusCode = 400;
      throw error;
    }
  } else if (reqAdvance > 0) {
    const error = new Error('Select a registered Mahajon to adjust an advance balance.');
    error.statusCode = 400;
    throw error;
  }

  const oldCat = await Category.findById(purchase.categoryId);
  if (!oldCat) {
    const error = new Error('Original purchase category not found.');
    error.statusCode = 404;
    throw error;
  }

  const targetCat = categoryId && String(categoryId) !== String(oldCat._id)
    ? await Category.findById(categoryId)
    : oldCat;

  if (!targetCat) {
    const error = new Error('Selected category not found.');
    error.statusCode = 404;
    throw error;
  }

  const qty = Number(quantity);
  const total = Number(totalAmount);
  if (!qty || qty <= 0) {
    const error = new Error('Purchase quantity must be greater than zero.');
    error.statusCode = 400;
    throw error;
  }
  if (total < 0) {
    const error = new Error('Total purchase amount cannot be negative.');
    error.statusCode = 400;
    throw error;
  }

  const { txUnit, baseUnit, factor, baseQuantity } = resolveUnitConversion(
    targetCat,
    unit,
    qty,
    conversionFactor
  );
  const oldBaseQty = Number(purchase.baseQuantity || purchase.quantity || 0);
  const oldTotal = Number(purchase.totalAmount || 0);
  const unitRate = Number((total / qty).toFixed(2));
  const baseUnitRate = Number((total / baseQuantity).toFixed(2));

  let newAvgCost = baseUnitRate;
  let newStock = 0;
  let prevStockBeforeNew = Number(targetCat.currentStock || 0);

  if (String(oldCat._id) === String(targetCat._id)) {
    const currStock = Number(oldCat.currentStock || 0);
    const currAvg = Number(oldCat.averagePurchaseRate || 0);
    newStock = Number((currStock - oldBaseQty + baseQuantity).toFixed(3));
    if (newStock < 0) {
      const error = new Error(
        `Cannot reduce purchase below already sold stock. Available stock (${currStock} ${oldCat.unit}) cannot cover reversal of ${oldBaseQty} ${oldCat.unit}.`
      );
      error.statusCode = 400;
      throw error;
    }

    const totalValuation = Math.max(0, (currStock * currAvg) - oldTotal + total);
    newAvgCost = newStock > 0 ? Number((totalValuation / newStock).toFixed(2)) : baseUnitRate;

    oldCat.currentStock = newStock;
    oldCat.averagePurchaseRate = newAvgCost;
    oldCat.latestPurchaseRate = baseUnitRate;
    await oldCat.save();
    prevStockBeforeNew = Number((currStock - oldBaseQty).toFixed(3));
  } else {
    const oldStock = Number(oldCat.currentStock || 0);
    if (oldStock < oldBaseQty) {
      const error = new Error(
        `Cannot change category: Original category '${oldCat.name}' only has ${oldStock} ${oldCat.unit} remaining (need ${oldBaseQty} ${oldCat.unit}).`
      );
      error.statusCode = 400;
      throw error;
    }

    const oldValuation = Math.max(0, (oldStock * Number(oldCat.averagePurchaseRate || 0)) - oldTotal);
    const revertedOldStock = Number((oldStock - oldBaseQty).toFixed(3));
    oldCat.currentStock = revertedOldStock;
    oldCat.averagePurchaseRate = revertedOldStock > 0 ? Number((oldValuation / revertedOldStock).toFixed(2)) : 0;
    await oldCat.save();

    const targetPrevStock = Number(targetCat.currentStock || 0);
    const targetPrevAvg = Number(targetCat.averagePurchaseRate || 0);
    newStock = Number((targetPrevStock + baseQuantity).toFixed(3));
    newAvgCost = targetPrevStock > 0 && targetPrevAvg > 0
      ? Number((((targetPrevStock * targetPrevAvg) + total) / newStock).toFixed(2))
      : baseUnitRate;

    targetCat.currentStock = newStock;
    targetCat.averagePurchaseRate = newAvgCost;
    targetCat.latestPurchaseRate = baseUnitRate;
    await targetCat.save();
    prevStockBeforeNew = targetPrevStock;
  }

  // Reverse old Mahajon balances before applying edited purchase
  if (purchase.mahajonId) {
    const oldMahajon =
      resolvedMahajon && String(purchase.mahajonId) === String(resolvedMahajon._id)
        ? resolvedMahajon
        : await Mahajon.findById(purchase.mahajonId);
    if (oldMahajon) {
      const prevAdv = Number(purchase.advanceAdjusted || 0);
      const prevPaid = Number(purchase.paidAmount || 0);
      const prevDue = Number(purchase.dueToMahajon || 0);
      oldMahajon.advanceBalance = Number(((oldMahajon.advanceBalance || 0) + prevAdv).toFixed(2));
      oldMahajon.totalPurchasesAmount = Math.max(0, Number(((oldMahajon.totalPurchasesAmount || 0) - (purchase.totalAmount || 0)).toFixed(2)));
      oldMahajon.totalAmountPaid = Math.max(0, Number(((oldMahajon.totalAmountPaid || 0) - (prevAdv + prevPaid)).toFixed(2)));
      oldMahajon.payableBalance = Math.max(0, Number(((oldMahajon.payableBalance || 0) - prevDue).toFixed(2)));
      if (oldMahajon !== resolvedMahajon) {
        await oldMahajon.save();
      }
    }
  }

  const appliedAdvance = resolvedMahajon && reqAdvance > 0
    ? Number(Math.min(total, resolvedMahajon.advanceBalance || 0, reqAdvance).toFixed(2))
    : 0;
  const netPayableAfterAdv = Math.max(0, Number((total - appliedAdvance).toFixed(2)));
  const paidNow =
    paidAmount !== undefined && paidAmount !== '' && paidAmount !== null
      ? Math.max(0, Math.min(netPayableAfterAdv, Number(paidAmount) || 0))
      : netPayableAfterAdv;
  const dueToMahajon = Math.max(0, Number((netPayableAfterAdv - paidNow).toFixed(2)));

  purchase.categoryId = targetCat._id;
  purchase.categoryName = targetCat.name;
  purchase.purchaseDate = purchaseDate ? parseTransactionDate(purchaseDate) : purchase.purchaseDate;
  purchase.quantity = qty;
  purchase.unit = txUnit;
  purchase.baseQuantity = baseQuantity;
  purchase.baseUnit = baseUnit;
  purchase.totalAmount = total;
  purchase.unitRate = unitRate;
  purchase.supplierName = finalSupplierName !== undefined ? finalSupplierName : purchase.supplierName;
  purchase.mahajonId = resolvedMahajon ? resolvedMahajon._id : null;
  purchase.advanceAdjusted = appliedAdvance;
  purchase.paidAmount = Number(paidNow.toFixed(2));
  purchase.dueToMahajon = dueToMahajon;
  purchase.paymentMode = paymentMode || purchase.paymentMode || 'CASH';
  purchase.invoiceRefNumber = invoiceRefNumber !== undefined ? invoiceRefNumber : purchase.invoiceRefNumber;
  purchase.notes = notes !== undefined ? notes : purchase.notes;
  purchase.newAvgCost = newAvgCost;
  await purchase.save();

  if (resolvedMahajon) {
    resolvedMahajon.advanceBalance = Math.max(0, Number(((resolvedMahajon.advanceBalance || 0) - appliedAdvance).toFixed(2)));
    resolvedMahajon.totalPurchasesAmount = Number(((resolvedMahajon.totalPurchasesAmount || 0) + total).toFixed(2));
    resolvedMahajon.totalAmountPaid = Number(((resolvedMahajon.totalAmountPaid || 0) + appliedAdvance + paidNow).toFixed(2));
    resolvedMahajon.payableBalance = Number(((resolvedMahajon.payableBalance || 0) + dueToMahajon).toFixed(2));
    resolvedMahajon.lastTransactionDate = purchase.purchaseDate;
    await resolvedMahajon.save();
  }

  await StockMovement.deleteMany({ referenceModel: 'Purchase', referenceId: purchase._id });
  await StockMovement.create({
    movementDate: purchase.purchaseDate,
    categoryId: targetCat._id,
    categoryName: targetCat.name,
    movementType: MOVEMENT_TYPES.PURCHASE,
    referenceModel: 'Purchase',
    referenceId: purchase._id,
    referenceNumber: purchase.purchaseNumber,
    quantityChanged: baseQuantity,
    unit: baseUnit,
    previousStock: prevStockBeforeNew,
    newStock,
    unitRate: baseUnitRate,
    totalValuationImpact: total,
    performedBy: user._id,
    notes: `Edited purchase: ${targetCat.name} (${qty} ${txUnit}${txUnit !== baseUnit ? ` = ${baseQuantity} ${baseUnit}, factor ${factor}` : ''}) from ${purchase.supplierName || 'Supplier'}`
  });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'PURCHASE_UPDATED',
    entityType: 'Purchase',
    entityId: purchase._id,
    details: { purchaseNumber: purchase.purchaseNumber, category: targetCat.name, quantity: qty, unit: txUnit, totalAmount: total },
    ipAddress,
    userAgent
  });

  await purchase.populate('recordedBy', 'name mobileNumber');
  return purchase;
};

/**
 * Permanently delete a Purchase Voucher (reverses stock if still COMPLETED)
 */
const deletePurchase = async ({ purchaseId, force = false, user, ipAddress, userAgent }) => {
  const purchase = await Purchase.findById(purchaseId);
  if (!purchase) {
    const error = new Error('Purchase record not found.');
    error.statusCode = 404;
    throw error;
  }

  if (purchase.status !== 'CANCELLED') {
    const category = await Category.findById(purchase.categoryId);
    const reverseQty = Number(purchase.baseQuantity || purchase.quantity || 0);
    const reverseUnit = purchase.baseUnit || purchase.unit;

    if (category) {
      const currStock = Number(category.currentStock || 0);
      if (currStock < reverseQty && !force) {
        const error = new Error(
          `Cannot delete purchase: Current stock for '${purchase.categoryName}' (${currStock} ${reverseUnit}) is less than purchased quantity (${reverseQty} ${reverseUnit}). Use Force Delete if goods were manually adjusted.`
        );
        error.statusCode = 400;
        error.errorCode = 'INSUFFICIENT_STOCK_TO_DELETE';
        throw error;
      }

      const nextStock = Math.max(0, Number((currStock - reverseQty).toFixed(3)));
      const nextVal = Math.max(0, (currStock * Number(category.averagePurchaseRate || 0)) - Number(purchase.totalAmount || 0));
      category.currentStock = nextStock;
      category.averagePurchaseRate = nextStock > 0 ? Number((nextVal / nextStock).toFixed(2)) : 0;
      await category.save();
    }

    if (purchase.mahajonId) {
      const mahajon = await Mahajon.findById(purchase.mahajonId);
      if (mahajon) {
        const advAdj = Number(purchase.advanceAdjusted || 0);
        const paidAmt = Number(purchase.paidAmount || 0);
        const dueAmt = Number(purchase.dueToMahajon || 0);
        mahajon.advanceBalance = Number(((mahajon.advanceBalance || 0) + advAdj).toFixed(2));
        mahajon.totalPurchasesAmount = Math.max(0, Number(((mahajon.totalPurchasesAmount || 0) - (purchase.totalAmount || 0)).toFixed(2)));
        mahajon.totalAmountPaid = Math.max(0, Number(((mahajon.totalAmountPaid || 0) - (advAdj + paidAmt)).toFixed(2)));
        mahajon.payableBalance = Math.max(0, Number(((mahajon.payableBalance || 0) - dueAmt).toFixed(2)));
        await mahajon.save();
      }
    }
  }

  await StockMovement.deleteMany({ referenceModel: 'Purchase', referenceId: purchase._id });
  await Purchase.findByIdAndDelete(purchase._id);

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'PURCHASE_DELETED',
    entityType: 'Purchase',
    entityId: purchase._id,
    details: { purchaseNumber: purchase.purchaseNumber, category: purchase.categoryName, forced: force },
    ipAddress,
    userAgent
  });

  return { purchaseId: purchase._id, purchaseNumber: purchase.purchaseNumber };
};

/**
 * Helper: Restore stock for every item in a Sale
 */
const restoreSaleStock = async (sale) => {
  const itemsToRestore =
    sale.items && sale.items.length > 0
      ? sale.items
      : [{ categoryId: sale.categoryId, quantity: sale.quantity, baseQuantity: sale.quantity }];

  for (const it of itemsToRestore) {
    if (!it.categoryId) continue;
    const restoreQty = Number(it.baseQuantity || it.quantity || 0);
    if (restoreQty <= 0) continue;
    await Category.findByIdAndUpdate(it.categoryId, { $inc: { currentStock: restoreQty } });
  }
};

/**
 * Helper: Adjust Customer running khata totals safely
 */
const adjustCustomerKhata = async (customerId, { salesDelta = 0, paidDelta = 0, dueDelta = 0, advanceDelta = 0, transactionDate = null }) => {
  if (!customerId) return null;
  const customer = await Customer.findById(customerId);
  if (!customer) return null;

  customer.advanceBalance = Math.max(0, Number(((customer.advanceBalance || 0) + advanceDelta).toFixed(2)));
  customer.totalPurchasesAmount = Math.max(0, Number(((customer.totalPurchasesAmount || 0) + salesDelta).toFixed(2)));
  customer.totalAmountPaid = Math.max(0, Number(((customer.totalAmountPaid || 0) + paidDelta).toFixed(2)));
  customer.outstandingBalance = Math.max(0, Number(((customer.outstandingBalance || 0) + dueDelta).toFixed(2)));
  if (transactionDate) {
    customer.lastTransactionDate = new Date(transactionDate);
  }
  await customer.save();
  return customer;
};

/**
 * Edit an existing active Sale Invoice (atomically swaps stock & adjusts customer ledger)
 */
const updateSale = async ({
  saleId,
  customerId,
  customerName,
  customerMobile,
  items,
  categoryId,
  quantity,
  sellingRate,
  paymentType,
  paymentMethod,
  advanceAdjusted = 0,
  amountPaid = 0,
  dueAmount = 0,
  dueDate = null,
  onlineDetails = {},
  offlineDetails = {},
  creditDetails = {},
  salesDate,
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  const sale = await Sale.findById(saleId);
  if (!sale) {
    const error = new Error('Sale invoice not found.');
    error.statusCode = 404;
    throw error;
  }
  if (sale.status === 'CANCELLED') {
    const error = new Error('Cannot edit a cancelled sale invoice.');
    error.statusCode = 400;
    throw error;
  }

  let rawItems = [];
  if (Array.isArray(items) && items.length > 0) {
    rawItems = items;
  } else if (categoryId) {
    rawItems = [{ categoryId, quantity, sellingRate }];
  } else {
    const error = new Error('At least one category item is required for the sale.');
    error.statusCode = 400;
    throw error;
  }

  // Backup old values for rollback if validation/stock check fails
  const oldSnapshot = {
    customerId: sale.customerId,
    totalAmount: sale.totalAmount,
    advanceAdjusted: sale.advanceAdjusted || 0,
    amountPaid: sale.amountPaid,
    dueAmount: sale.dueAmount,
    items: sale.items && sale.items.length > 0 ? sale.items : [{ categoryId: sale.categoryId, quantity: sale.quantity, baseQuantity: sale.quantity }]
  };

  // Step 1: Reverse old stock temporarily
  await restoreSaleStock(sale);

  const processedItems = [];
  try {
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      const cat = await Category.findById(item.categoryId);
      if (!cat) {
        const err = new Error(`Category item #${i + 1} not found.`);
        err.statusCode = 404;
        throw err;
      }

      const { qty, txUnit, baseUnit, baseQuantity } = resolveUnitConversion(
        cat,
        item.unit,
        item.quantity,
        item.conversionFactor
      );
      const rate = Number(item.sellingRate);
      if (!qty || qty <= 0 || rate < 0) {
        const err = new Error(`Invalid quantity or rate for '${cat.name}'.`);
        err.statusCode = 400;
        throw err;
      }

      const availableStock = Number(cat.currentStock || 0);
      if (availableStock < baseQuantity) {
        const err = new Error(
          `Insufficient stock for '${cat.name}'. Available: ${availableStock} ${baseUnit}, Requested: ${qty} ${txUnit}.`
        );
        err.statusCode = 400;
        throw err;
      }

      const unitCostAtSale = Number(cat.averagePurchaseRate || 0);
      const itemTotal = Number((qty * rate).toFixed(2));
      const itemCogs = Number((baseQuantity * unitCostAtSale).toFixed(2));
      const itemProfit = Number((itemTotal - itemCogs).toFixed(2));

      const updatedCat = await Category.findOneAndUpdate(
        { _id: item.categoryId, currentStock: { $gte: baseQuantity } },
        { $inc: { currentStock: -baseQuantity } },
        { returnDocument: 'after' }
      );
      if (!updatedCat) {
        const err = new Error(`Stock conflict for '${cat.name}'. Please retry.`);
        err.statusCode = 409;
        throw err;
      }

      processedItems.push({
        categoryId: cat._id,
        categoryName: cat.name,
        unit: txUnit,
        quantity: qty,
        baseQuantity,
        baseUnit,
        sellingRate: rate,
        totalAmount: itemTotal,
        unitCostAtSale,
        totalCogs: itemCogs,
        grossProfit: itemProfit,
        prevStock: availableStock,
        newStock: Number(updatedCat.currentStock.toFixed(3))
      });
    }
  } catch (err) {
    // Rollback: re-deduct any new items we already decremented, then re-deduct old items
    for (const p of processedItems) {
      await Category.findByIdAndUpdate(p.categoryId, { $inc: { currentStock: p.baseQuantity } });
    }
    for (const oldIt of oldSnapshot.items) {
      if (!oldIt.categoryId) continue;
      await Category.findByIdAndUpdate(oldIt.categoryId, { $inc: { currentStock: -Number(oldIt.baseQuantity || oldIt.quantity || 0) } });
    }
    throw err;
  }

  // Step 2: Reverse old customer ledger & resolve target customer
  await adjustCustomerKhata(oldSnapshot.customerId, {
    advanceDelta: oldSnapshot.advanceAdjusted,
    salesDelta: -oldSnapshot.totalAmount,
    paidDelta: -(oldSnapshot.advanceAdjusted + oldSnapshot.amountPaid),
    dueDelta: -oldSnapshot.dueAmount
  });

  const totalAmount = Number(processedItems.reduce((sum, it) => sum + it.totalAmount, 0).toFixed(2));
  const totalCogs = Number(processedItems.reduce((sum, it) => sum + it.totalCogs, 0).toFixed(2));
  const grossProfit = Number((totalAmount - totalCogs).toFixed(2));
  const totalQuantity = Number(processedItems.reduce((sum, it) => sum + it.quantity, 0).toFixed(3));

  let resolvedCustomer = null;
  const targetCustName = (customerName || '').trim();
  const targetCustMobile = (customerMobile || '').trim();
  const lowerName = targetCustName.toLowerCase();
  const isWalkInName =
    !targetCustName ||
    lowerName === 'others' ||
    lowerName.includes('walk-in') ||
    targetCustName === 'সাধারণ নগদ গ্রাহক' ||
    targetCustName === 'সাধারণ গ্রাহক';

  if (customerId) {
    resolvedCustomer = await Customer.findById(customerId);
  } else if (!isWalkInName) {
    if (targetCustMobile) {
      resolvedCustomer = await Customer.findOne({
        mobileNumber: targetCustMobile,
        $or: [{ businessModule: 'BUSINESS' }, { businessModule: { $exists: false } }]
      });
    }
    if (!resolvedCustomer) {
      const generatedId = await generateCustomerId('BUSINESS');
      resolvedCustomer = await Customer.create({
        customerId: generatedId,
        businessModule: 'BUSINESS',
        name: targetCustName,
        mobileNumber: targetCustMobile,
        status: 'ACTIVE'
      });
    }
  }

  const reqAdvance = Math.max(0, Number(advanceAdjusted) || 0);
  const availAdv = resolvedCustomer ? Number(resolvedCustomer.advanceBalance || 0) : 0;
  const appliedAdvance = resolvedCustomer && reqAdvance > 0
    ? Number(Math.min(totalAmount, availAdv, reqAdvance).toFixed(2))
    : 0;
  const netPayableAfterAdvance = Math.max(0, Number((totalAmount - appliedAdvance).toFixed(2)));

  let resolvedPaid = 0;
  let resolvedDue = 0;
  let resolvedDueDate = dueDate ? new Date(dueDate) : null;
  if (paymentType === 'INSTANT') {
    resolvedPaid = netPayableAfterAdvance;
    resolvedDue = 0;
  } else {
    resolvedPaid = Number(creditDetails.paidNow !== undefined ? creditDetails.paidNow : amountPaid) || 0;
    if (resolvedPaid < 0) resolvedPaid = 0;
    if (resolvedPaid > netPayableAfterAdvance) resolvedPaid = netPayableAfterAdvance;
    resolvedDue = Math.max(0, Number((netPayableAfterAdvance - resolvedPaid).toFixed(2)));
    if (creditDetails.dueDate) resolvedDueDate = new Date(creditDetails.dueDate);
  }

  if (resolvedCustomer) {
    const parsedEditDate = parseTransactionDate(salesDate);
    await adjustCustomerKhata(resolvedCustomer._id, {
      advanceDelta: -appliedAdvance,
      salesDelta: totalAmount,
      paidDelta: appliedAdvance + resolvedPaid,
      dueDelta: resolvedDue,
      transactionDate: parsedEditDate
    });
  }

  sale.salesDate = salesDate ? parseTransactionDate(salesDate) : sale.salesDate;
  sale.customerId = resolvedCustomer ? resolvedCustomer._id : null;
  sale.customerCode = resolvedCustomer ? resolvedCustomer.customerId : '';
  sale.customerName = resolvedCustomer ? resolvedCustomer.name : (targetCustName || 'Walk-in Customer');
  sale.customerMobile = resolvedCustomer ? (resolvedCustomer.mobileNumber || targetCustMobile) : targetCustMobile;
  sale.items = processedItems;
  sale.categoryId = processedItems[0]?.categoryId;
  sale.categoryName = processedItems.map((i) => i.categoryName).join(', ');
  sale.quantity = totalQuantity;
  sale.unit = processedItems[0]?.unit || 'Unit';
  sale.sellingRate = processedItems[0]?.sellingRate || 0;
  sale.totalAmount = totalAmount;
  sale.totalQuantity = totalQuantity;
  sale.totalCogs = totalCogs;
  sale.grossProfit = grossProfit;
  sale.paymentType = paymentType;
  sale.paymentMethod = paymentMethod || (paymentType === 'INSTANT' ? 'CASH' : 'CREDIT');
  sale.advanceAdjusted = appliedAdvance;
  sale.amountPaid = resolvedPaid;
  sale.dueAmount = resolvedDue;
  sale.dueDate = resolvedDueDate;
  sale.onlineDetails = {
    utrNumber: onlineDetails.utrNumber || '',
    paymentStatus: onlineDetails.paymentStatus || 'COMPLETED'
  };
  sale.offlineDetails = {
    receivedBy: offlineDetails.receivedBy || '',
    signatureData: offlineDetails.signatureData !== undefined ? offlineDetails.signatureData : sale.offlineDetails?.signatureData || ''
  };
  sale.creditDetails = {
    paidNow: resolvedPaid,
    remainingDue: resolvedDue,
    dueDate: resolvedDueDate
  };
  sale.notes = notes !== undefined ? notes : sale.notes;
  await sale.save();

  // Refresh upfront Payment & StockMovement records
  await Promise.all([
    Payment.deleteMany({ saleId: sale._id, paymentSource: 'SALE_INSTANT' }),
    StockMovement.deleteMany({ referenceModel: 'Sale', referenceId: sale._id })
  ]);

  if (resolvedPaid > 0) {
    const receiptNumber = await generateVoucherNumber('PAY', Payment);
    await Payment.create({
      receiptNumber,
      paymentDate: sale.salesDate,
      customerId: resolvedCustomer ? resolvedCustomer._id : null,
      customerName: sale.customerName,
      customerMobile: sale.customerMobile,
      saleId: sale._id,
      amount: resolvedPaid,
      paymentMode: sale.paymentMethod === 'ONLINE' ? 'ONLINE' : 'CASH',
      paymentSource: 'SALE_INSTANT',
      utrNumber: sale.onlineDetails.utrNumber || '',
      receivedBy: sale.offlineDetails.receivedBy || (user.name || ''),
      signatureData: sale.offlineDetails.signatureData || '',
      notes: `Payment for Edited Sale Invoice ${sale.invoiceNumber}`,
      recordedBy: user._id
    });
  }

  for (const it of processedItems) {
    await StockMovement.create({
      movementDate: sale.salesDate,
      categoryId: it.categoryId,
      categoryName: it.categoryName,
      movementType: MOVEMENT_TYPES.SALE,
      referenceModel: 'Sale',
      referenceId: sale._id,
      referenceNumber: sale.invoiceNumber,
      quantityChanged: -it.baseQuantity,
      unit: it.baseUnit,
      previousStock: it.prevStock,
      newStock: it.newStock,
      unitRate: it.unitCostAtSale,
      totalValuationImpact: -it.totalCogs,
      performedBy: user._id,
      notes: `Edited Sale to ${sale.customerName} (${it.quantity} ${it.unit})`
    });
  }

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'SALE_UPDATED',
    entityType: 'Sale',
    entityId: sale._id,
    details: { invoiceNumber: sale.invoiceNumber, customerName: sale.customerName, totalAmount },
    ipAddress,
    userAgent
  });

  await sale.populate([
    { path: 'customerId', select: 'customerId name mobileNumber address outstandingBalance' },
    { path: 'recordedBy', select: 'name mobileNumber' }
  ]);
  return sale;
};

/**
 * Permanently delete a Sale Invoice (restores stock & customer balance if active)
 */
const deleteSale = async ({ saleId, user, ipAddress, userAgent }) => {
  const sale = await Sale.findById(saleId);
  if (!sale) {
    const error = new Error('Sale invoice not found.');
    error.statusCode = 404;
    throw error;
  }

  if (sale.status !== 'CANCELLED') {
    const advAdj = Number(sale.advanceAdjusted || 0);
    await restoreSaleStock(sale);
    await adjustCustomerKhata(sale.customerId, {
      advanceDelta: advAdj,
      salesDelta: -sale.totalAmount,
      paidDelta: -(advAdj + sale.amountPaid),
      dueDelta: -sale.dueAmount
    });
  }

  await Promise.all([
    StockMovement.deleteMany({ referenceModel: 'Sale', referenceId: sale._id }),
    Payment.deleteMany({ saleId: sale._id, paymentSource: 'SALE_INSTANT' })
  ]);

  await Sale.findByIdAndDelete(sale._id);

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'SALE_DELETED',
    entityType: 'Sale',
    entityId: sale._id,
    details: { invoiceNumber: sale.invoiceNumber, customerName: sale.customerName, totalAmount: sale.totalAmount },
    ipAddress,
    userAgent
  });

  return { saleId: sale._id, invoiceNumber: sale.invoiceNumber };
};

module.exports = {
  recordPurchase,
  updatePurchase,
  deletePurchase,
  recordSale,
  updateSale,
  deleteSale,
  cancelPurchase,
  cancelSale,
  recordAdjustment,
  generateVoucherNumber,
  generateCustomerId
};
