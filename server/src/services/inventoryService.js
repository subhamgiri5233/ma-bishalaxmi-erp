const Category = require('../models/Category');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');
const StockMovement = require('../models/StockMovement');
const StockAdjustment = require('../models/StockAdjustment');
const { MOVEMENT_TYPES } = require('../constants/movementTypes');
const { logAudit } = require('./auditService');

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
const recordPurchase = async ({
  categoryId,
  quantity,
  totalAmount,
  purchaseDate,
  supplierName,
  invoiceRefNumber,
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

  // Auto-calculated Cost per unit = Total amount / Quantity
  const unitRate = Number((total / qty).toFixed(2));

  // Moving Weighted Average Cost (WAC) Calculation
  let newAvgCost = unitRate;
  if (prevStock > 0 && prevAvgCost > 0) {
    newAvgCost = Number((((prevStock * prevAvgCost) + total) / (prevStock + qty)).toFixed(2));
  }

  const newStock = Number((prevStock + qty).toFixed(3));

  // Update Category stock state
  category.currentStock = newStock;
  category.averagePurchaseRate = newAvgCost;
  category.latestPurchaseRate = unitRate;
  await category.save();

  // Create Purchase voucher
  const purchaseNumber = await generateVoucherNumber('PUR', Purchase);
  const now = new Date();
  const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const autoInvoiceRef = invoiceRefNumber && invoiceRefNumber.trim()
    ? invoiceRefNumber.trim()
    : `PINV-${yyyymmdd}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  const purchase = await Purchase.create({
    purchaseNumber,
    purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
    categoryId: category._id,
    categoryName: category.name,
    quantity: qty,
    unit: category.unit,
    totalAmount: total,
    unitRate,
    supplierName: supplierName || '',
    invoiceRefNumber: autoInvoiceRef,
    notes: notes || '',
    recordedBy: user._id,
    prevAvgCost,
    newAvgCost,
    status: 'COMPLETED'
  });

  // Log immutable Stock Movement ledger entry
  await StockMovement.create({
    movementDate: purchase.purchaseDate,
    categoryId: category._id,
    categoryName: category.name,
    movementType: MOVEMENT_TYPES.PURCHASE,
    referenceModel: 'Purchase',
    referenceId: purchase._id,
    referenceNumber: purchase.purchaseNumber,
    quantityChanged: qty,
    unit: category.unit,
    previousStock: prevStock,
    newStock,
    unitRate,
    totalValuationImpact: total,
    performedBy: user._id,
    notes: `Category purchase: ${category.name} from ${supplierName || 'Supplier'} (Voucher ${purchaseNumber})`
  });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'PURCHASE_RECORDED',
    entityType: 'Purchase',
    entityId: purchase._id,
    details: { purchaseNumber, category: category.name, quantity: qty, unitRate, totalAmount: total },
    ipAddress,
    userAgent
  });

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

    const qty = Number(item.quantity);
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
    if (availableStock < qty) {
      const error = new Error(
        `Insufficient stock for '${cat.name}'. Available: ${availableStock} ${cat.unit}, Requested: ${qty} ${cat.unit}.`
      );
      error.statusCode = 400;
      throw error;
    }

    const prevStock = availableStock;
    const unitCostAtSale = Number(cat.averagePurchaseRate || 0);
    const itemTotal = Number((qty * rate).toFixed(2));
    const itemCogs = Number((qty * unitCostAtSale).toFixed(2));
    const itemProfit = Number((itemTotal - itemCogs).toFixed(2));

    // Atomic stock decrement
    const updatedCategory = await Category.findOneAndUpdate(
      { _id: item.categoryId, currentStock: { $gte: qty } },
      { $inc: { currentStock: -qty } },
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
      unit: cat.unit,
      quantity: qty,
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

  // 4. Resolve payment numbers
  let resolvedPaid = 0;
  let resolvedDue = 0;
  let resolvedDueDate = dueDate ? new Date(dueDate) : null;

  if (paymentType === 'INSTANT') {
    resolvedPaid = totalAmount;
    resolvedDue = 0;
  } else {
    // CREDIT / BORROW (বাকি)
    resolvedPaid = Number(creditDetails.paidNow !== undefined ? creditDetails.paidNow : amountPaid) || 0;
    if (resolvedPaid < 0) resolvedPaid = 0;
    if (resolvedPaid > totalAmount) resolvedPaid = totalAmount;
    resolvedDue = Number((totalAmount - resolvedPaid).toFixed(2));
    if (creditDetails.dueDate) resolvedDueDate = new Date(creditDetails.dueDate);
  }

  // 5. Resolve Customer Account (Strictly isolated to BUSINESS module)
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

  // 6. Update Customer Khata balance
  if (resolvedCustomer) {
    resolvedCustomer.totalPurchasesAmount = Number(
      ((resolvedCustomer.totalPurchasesAmount || 0) + totalAmount).toFixed(2)
    );
    resolvedCustomer.totalAmountPaid = Number(
      ((resolvedCustomer.totalAmountPaid || 0) + resolvedPaid).toFixed(2)
    );
    resolvedCustomer.outstandingBalance = Number(
      ((resolvedCustomer.outstandingBalance || 0) + resolvedDue).toFixed(2)
    );
    resolvedCustomer.lastTransactionDate = salesDate ? new Date(salesDate) : new Date();
    if (resolvedPaid > 0) {
      resolvedCustomer.lastPaymentDate = salesDate ? new Date(salesDate) : new Date();
    }
    await resolvedCustomer.save();
  }

  // 7. Create Sale record
  const invoiceNumber = await generateVoucherNumber('INV', Sale);
  const sale = await Sale.create({
    invoiceNumber,
    salesDate: salesDate ? new Date(salesDate) : new Date(),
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

  // 9. Log immutable Stock Movement ledger entry for each item sold
  for (const it of processedItems) {
    await StockMovement.create({
      movementDate: sale.salesDate,
      categoryId: it.categoryId,
      categoryName: it.categoryName,
      movementType: MOVEMENT_TYPES.SALE,
      referenceModel: 'Sale',
      referenceId: sale._id,
      referenceNumber: sale.invoiceNumber,
      quantityChanged: -it.quantity,
      unit: it.unit,
      previousStock: it.prevStock,
      newStock: it.newStock,
      unitRate: it.sellingRate,
      totalValuationImpact: -it.totalCogs,
      performedBy: user._id,
      notes: `Sale to ${sale.customerName} (${it.quantity} ${it.unit} ${it.categoryName})`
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
  if (!category || category.currentStock < purchase.quantity) {
    const error = new Error(
      `Cannot cancel purchase: Current stock for '${purchase.categoryName}' (${category ? category.currentStock : 0} ${purchase.unit}) is less than purchased quantity (${purchase.quantity} ${purchase.unit}). Some goods have already been sold.`
    );
    error.statusCode = 400;
    throw error;
  }

  const prevStock = Number(category.currentStock);
  const newStock = Number((prevStock - purchase.quantity).toFixed(3));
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
    quantityChanged: -purchase.quantity,
    unit: purchase.unit,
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
            unit: sale.unit,
            sellingRate: sale.sellingRate,
            totalCogs: sale.totalCogs
          }
        ];

  for (const it of itemsToRestore) {
    if (!it.categoryId) continue;
    const cat = await Category.findById(it.categoryId);
    const prevStock = Number(cat ? cat.currentStock : 0);
    const newStock = Number((prevStock + it.quantity).toFixed(3));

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
      quantityChanged: it.quantity,
      unit: it.unit,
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
      customer.totalPurchasesAmount = Math.max(
        0,
        Number(((customer.totalPurchasesAmount || 0) - sale.totalAmount).toFixed(2))
      );
      customer.totalAmountPaid = Math.max(
        0,
        Number(((customer.totalAmountPaid || 0) - sale.amountPaid).toFixed(2))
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

module.exports = {
  recordPurchase,
  recordSale,
  cancelPurchase,
  cancelSale,
  recordAdjustment,
  generateVoucherNumber,
  generateCustomerId
};
