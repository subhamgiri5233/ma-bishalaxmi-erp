const Sale = require('../models/Sale');
const Purchase = require('../models/Purchase');
const Category = require('../models/Category');

// Helper to convert data rows to CSV string
const convertToCSV = (headers, rows) => {
  const headerRow = headers.map((h) => `"${h.label}"`).join(',');
  const dataRows = rows.map((row) =>
    headers
      .map((h) => {
        const val = row[h.key] ?? '';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(',')
  );
  return [headerRow, ...dataRows].join('\r\n');
};

// 1. DAILY SALES REPORT
const getDailySalesReport = async (req, res, next) => {
  try {
    const { date = new Date().toISOString().split('T')[0] } = req.query || {};
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const sales = await Sale.find({
      status: 'COMPLETED',
      salesDate: { $gte: start, $lte: end }
    })
      .populate('recordedBy', 'name')
      .sort({ salesDate: 1 });

    let totalRevenue = 0;
    let totalCogs = 0;
    let totalProfit = 0;
    let totalQty = 0;

    const flattenedItems = [];
    sales.forEach((s) => {
      const revenue = s.totalAmount || s.grandTotalAmount || 0;
      const cogs = s.totalCogs || 0;
      const profit = s.grossProfit || s.estimatedGrossProfit || 0;
      const qty = s.quantity || s.totalQuantity || 0;

      totalRevenue += revenue;
      totalCogs += cogs;
      totalProfit += profit;
      totalQty += qty;

      if (s.items && s.items.length > 0) {
        s.items.forEach((item) => {
          flattenedItems.push({
            invoiceNumber: s.invoiceNumber,
            time: new Date(s.salesDate).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
            customer: s.customerName || 'Walk-in',
            productName: item.productName || item.categoryName || 'Item',
            categoryName: item.categoryName || 'General',
            quantity: `${item.quantity} ${item.unit}`,
            sellingRate: item.sellingRate,
            totalAmount: item.totalAmount,
            unitCost: item.unitCostAtSale || 0,
            cogs: item.totalCogsAtSale || 0,
            grossProfit: item.grossProfit || 0,
            paymentType: s.paymentType,
            billedBy: s.recordedBy?.name || 'Staff'
          });
        });
      } else {
        flattenedItems.push({
          invoiceNumber: s.invoiceNumber,
          time: new Date(s.salesDate).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
          customer: s.customerName || 'Walk-in',
          productName: s.categoryName,
          categoryName: s.categoryName,
          quantity: `${s.quantity} ${s.unit}`,
          sellingRate: s.sellingRate,
          totalAmount: s.totalAmount,
          unitCost: s.unitCostAtSale || 0,
          cogs: s.totalCogs || 0,
          grossProfit: s.grossProfit || 0,
          paymentType: s.paymentType,
          billedBy: s.recordedBy?.name || 'Staff'
        });
      }
    });

    res.status(200).json({
      success: true,
      data: {
        date,
        totals: {
          totalRevenue: Number(totalRevenue.toFixed(2)),
          totalCogs: Number(totalCogs.toFixed(2)),
          totalProfit: Number(totalProfit.toFixed(2)),
          totalQty: Number(totalQty.toFixed(2)),
          invoicesCount: sales.length
        },
        items: flattenedItems
      }
    });
  } catch (error) {
    next(error);
  }
};

// 2. MONTHLY SALES REPORT (Day by day summary)
const getMonthlySalesReport = async (req, res, next) => {
  try {
    const now = new Date();
    const year = Number(req.query.year || now.getFullYear());
    const month = Number(req.query.month || now.getMonth() + 1);

    const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const dailySummary = await Sale.aggregate([
      {
        $match: {
          status: 'COMPLETED',
          salesDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$salesDate', timezone: 'Asia/Kolkata' } },
          revenue: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
          cogs: { $sum: '$totalCogs' },
          profit: { $sum: { $ifNull: ['$grossProfit', '$estimatedGrossProfit'] } },
          quantity: { $sum: { $ifNull: ['$quantity', '$totalQuantity'] } },
          invoices: { $sum: 1 }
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
          quantity: { $round: ['$quantity', 2] },
          invoices: 1,
          marginPercent: {
            $cond: [
              { $gt: ['$revenue', 0] },
              { $round: [{ $multiply: [{ $divide: ['$profit', '$revenue'] }, 100] }, 1] },
              0
            ]
          }
        }
      }
    ]);

    // Complete calendar date structure for the full month
    const daysInMonth = new Date(year, month, 0).getDate();
    const summaryMap = new Map();
    dailySummary.forEach((d) => summaryMap.set(d.date, d));

    const fullMonthDays = [];
    let monthRevenue = 0;
    let monthCogs = 0;
    let monthProfit = 0;
    let monthInvoices = 0;
    let monthQuantity = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayDate = new Date(year, month - 1, day);
      const dayOfWeek = dayDate.toLocaleDateString('en-IN', { weekday: 'short' });
      const formattedDate = dayDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

      const existing = summaryMap.get(dayStr);
      if (existing) {
        monthRevenue += existing.revenue;
        monthCogs += existing.cogs;
        monthProfit += existing.profit;
        monthInvoices += existing.invoices;
        monthQuantity += existing.quantity;

        fullMonthDays.push({
          date: dayStr,
          formattedDate,
          dayOfWeek,
          dayNumber: day,
          hasSales: true,
          invoices: existing.invoices,
          quantity: existing.quantity,
          revenue: existing.revenue,
          cogs: existing.cogs,
          profit: existing.profit,
          marginPercent: existing.marginPercent
        });
      } else {
        fullMonthDays.push({
          date: dayStr,
          formattedDate,
          dayOfWeek,
          dayNumber: day,
          hasSales: false,
          invoices: 0,
          quantity: 0,
          revenue: 0,
          cogs: 0,
          profit: 0,
          marginPercent: 0
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        year,
        month,
        daysInMonth,
        totals: {
          totalRevenue: Number(monthRevenue.toFixed(2)),
          totalCogs: Number(monthCogs.toFixed(2)),
          totalProfit: Number(monthProfit.toFixed(2)),
          totalQuantity: Number(monthQuantity.toFixed(2)),
          invoicesCount: monthInvoices,
          activeSalesDays: dailySummary.length,
          overallMargin: monthRevenue > 0 ? Number(((monthProfit / monthRevenue) * 100).toFixed(1)) : 0
        },
        days: fullMonthDays
      }
    });
  } catch (error) {
    next(error);
  }
};

// 3. CATEGORY / PRODUCT SALES PERFORMANCE
const getProductWiseSalesReport = async (req, res, next) => {
  try {
    const { startDate, endDate, categoryId } = req.query || {};
    const match = { status: 'COMPLETED' };

    if (startDate || endDate) {
      match.salesDate = {};
      if (startDate) match.salesDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        match.salesDate.$lte = end;
      }
    }

    if (categoryId) {
      match.categoryId = new (require('mongoose').Types.ObjectId)(categoryId);
    }

    const categorySales = await Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$categoryId',
          name: { $first: '$categoryName' },
          category: { $first: '$categoryName' },
          unit: { $first: '$unit' },
          quantitySold: { $sum: '$quantity' },
          revenue: { $sum: '$totalAmount' },
          cogs: { $sum: '$totalCogs' },
          profit: { $sum: '$grossProfit' },
          transactions: { $sum: 1 }
        }
      },
      { $sort: { revenue: -1 } },
      {
        $project: {
          _id: 1,
          name: 1,
          category: 1,
          unit: 1,
          quantitySold: { $round: ['$quantitySold', 2] },
          revenue: { $round: ['$revenue', 2] },
          cogs: { $round: ['$cogs', 2] },
          profit: { $round: ['$profit', 2] },
          transactions: 1,
          avgRate: {
            $cond: [
              { $gt: ['$quantitySold', 0] },
              { $round: [{ $divide: ['$revenue', '$quantitySold'] }, 2] },
              0
            ]
          },
          marginPercent: {
            $cond: [
              { $gt: ['$revenue', 0] },
              { $round: [{ $multiply: [{ $divide: ['$profit', '$revenue'] }, 100] }, 1] },
              0
            ]
          }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: { products: categorySales }
    });
  } catch (error) {
    next(error);
  }
};

// 4. INWARD PURCHASES SUMMARY REPORT
const getPurchaseSummaryReport = async (req, res, next) => {
  try {
    const { startDate, endDate, supplierName } = req.query || {};
    const query = { status: 'COMPLETED' };

    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.purchaseDate.$lte = end;
      }
    }

    if (supplierName) {
      query.supplierName = { $regex: supplierName, $options: 'i' };
    }

    const purchases = await Purchase.find(query)
      .populate('recordedBy', 'name')
      .sort({ purchaseDate: -1 });

    let totalExpenditure = 0;
    let totalItemsCount = 0;

    const flattened = [];
    purchases.forEach((p) => {
      const exp = p.totalAmount || p.grandTotalAmount || 0;
      const qty = p.quantity || p.totalQuantity || 0;

      totalExpenditure += exp;
      totalItemsCount += qty;

      if (p.items && p.items.length > 0) {
        p.items.forEach((item) => {
          flattened.push({
            voucherNumber: p.purchaseNumber,
            date: new Date(p.purchaseDate).toLocaleDateString('en-IN'),
            supplier: p.supplierName || 'General Supplier',
            invoiceRef: p.invoiceRefNumber || '-',
            productName: item.productName || item.categoryName || 'Item',
            categoryName: item.categoryName || 'General',
            quantity: `${item.quantity} ${item.unit}`,
            rate: `₹${(item.purchaseRate || item.unitRate || 0).toFixed(2)}`,
            totalAmount: item.totalAmount,
            recordedBy: p.recordedBy?.name || 'Staff'
          });
        });
      } else {
        flattened.push({
          voucherNumber: p.purchaseNumber,
          date: new Date(p.purchaseDate).toLocaleDateString('en-IN'),
          supplier: p.supplierName || 'General Supplier',
          invoiceRef: p.invoiceRefNumber || '-',
          productName: p.categoryName,
          categoryName: p.categoryName,
          quantity: `${p.quantity} ${p.unit}`,
          rate: `₹${(p.unitRate || 0).toFixed(2)}`,
          totalAmount: p.totalAmount,
          recordedBy: p.recordedBy?.name || 'Staff'
        });
      }
    });

    res.status(200).json({
      success: true,
      data: {
        totals: {
          totalExpenditure: Number(totalExpenditure.toFixed(2)),
          totalQuantity: Number(totalItemsCount.toFixed(2)),
          vouchersCount: purchases.length
        },
        items: flattened
      }
    });
  } catch (error) {
    next(error);
  }
};

// 5. CURRENT CATEGORY STOCK VALUATION REPORT
const getStockValuationReport = async (req, res, next) => {
  try {
    const { stockStatus } = req.query || {};
    const query = { status: 'ACTIVE' };

    if (stockStatus === 'OUT_OF_STOCK') {
      query.currentStock = { $lte: 0 };
    } else if (stockStatus === 'LOW_STOCK') {
      query.currentStock = { $gt: 0 };
      query.$expr = { $lte: ['$currentStock', '$minimumStockAlert'] };
    } else if (stockStatus === 'IN_STOCK') {
      query.$expr = { $gt: ['$currentStock', '$minimumStockAlert'] };
    }

    const categories = await Category.find(query).sort({ name: 1 });

    let totalValuation = 0;
    let totalStockQty = 0;

    const items = categories.map((c) => {
      const val = Number(((c.currentStock || 0) * (c.averagePurchaseRate || 0)).toFixed(2));
      totalValuation += val;
      totalStockQty += c.currentStock || 0;

      let status = 'IN_STOCK';
      if ((c.currentStock || 0) <= 0) status = 'OUT_OF_STOCK';
      else if ((c.currentStock || 0) <= (c.minimumStockAlert || 10)) status = 'LOW_STOCK';

      return {
        _id: c._id,
        name: c.name,
        code: c.code,
        category: c.name,
        unit: c.unit,
        currentStock: c.currentStock || 0,
        minimumStockLevel: c.minimumStockAlert || 10,
        averageCost: c.averagePurchaseRate || 0,
        latestRate: c.latestPurchaseRate || 0,
        stockValue: val,
        status
      };
    });

    res.status(200).json({
      success: true,
      data: {
        totals: {
          totalValuation: Number(totalValuation.toFixed(2)),
          totalQuantity: Number(totalStockQty.toFixed(2)),
          productsCount: categories.length
        },
        items
      }
    });
  } catch (error) {
    next(error);
  }
};

// 6. PROFIT & LOSS STATEMENT
const getProfitLossStatement = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query || {};
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : new Date(now);
    end.setHours(23, 59, 59, 999);

    const [salesSummary, purchaseSummary] = await Promise.all([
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
            totalRevenue: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
            totalCogs: { $sum: '$totalCogs' },
            estimatedGrossProfit: { $sum: { $ifNull: ['$grossProfit', '$estimatedGrossProfit'] } },
            invoicesCount: { $sum: 1 }
          }
        }
      ]),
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
            totalExpenditure: { $sum: { $ifNull: ['$totalAmount', '$grandTotalAmount'] } },
            vouchersCount: { $sum: 1 }
          }
        }
      ])
    ]);

    const sales = salesSummary[0] || {
      totalRevenue: 0,
      totalCogs: 0,
      estimatedGrossProfit: 0,
      invoicesCount: 0
    };

    const purchases = purchaseSummary[0] || {
      totalExpenditure: 0,
      vouchersCount: 0
    };

    const grossMarginPercent =
      sales.totalRevenue > 0
        ? Number(((sales.estimatedGrossProfit / sales.totalRevenue) * 100).toFixed(1))
        : 0;

    res.status(200).json({
      success: true,
      data: {
        period: { start, end },
        statement: {
          totalSalesRevenue: Number(sales.totalRevenue.toFixed(2)),
          costOfGoodsSold: Number(sales.totalCogs.toFixed(2)),
          estimatedGrossProfit: Number(sales.estimatedGrossProfit.toFixed(2)),
          grossMarginPercent,
          purchaseExpenditure: Number(purchases.totalExpenditure.toFixed(2)),
          salesInvoicesCount: sales.invoicesCount,
          purchaseVouchersCount: purchases.vouchersCount
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// 7. EXPORT CSV HANDLER
const exportReportCSV = async (req, res, next) => {
  try {
    const { reportType } = req.params;
    let csvData = '';
    let filename = `report_${reportType}_${new Date().toISOString().slice(0, 10)}.csv`;

    if (reportType === 'stock-valuation') {
      const categories = await Category.find({ status: 'ACTIVE' }).sort({ name: 1 });
      const headers = [
        { label: 'Category Name', key: 'name' },
        { label: 'Code', key: 'code' },
        { label: 'Unit', key: 'unit' },
        { label: 'Current Stock', key: 'currentStock' },
        { label: 'Min Alert', key: 'minimumStockAlert' },
        { label: 'Average Cost (INR)', key: 'averagePurchaseRate' },
        { label: 'Stock Valuation (INR)', key: 'stockValue' }
      ];
      const rows = categories.map((c) => ({
        name: c.name,
        code: c.code,
        unit: c.unit,
        currentStock: c.currentStock || 0,
        minimumStockAlert: c.minimumStockAlert || 10,
        averagePurchaseRate: c.averagePurchaseRate || 0,
        stockValue: Number(((c.currentStock || 0) * (c.averagePurchaseRate || 0)).toFixed(2))
      }));
      csvData = convertToCSV(headers, rows);
    } else {
      csvData = '"Report","Status"\r\n"General","Generated"';
    }

    res.header('Content-Type', 'text/csv');
    res.attachment(filename);
    return res.send(csvData);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDailySalesReport,
  getMonthlySalesReport,
  getProductWiseSalesReport,
  getPurchaseSummaryReport,
  getStockValuationReport,
  getProfitLossStatement,
  exportReportCSV
};
