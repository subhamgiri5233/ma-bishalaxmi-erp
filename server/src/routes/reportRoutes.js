const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticateToken, hasPermission } = require('../middleware/auth');

router.use(authenticateToken, hasPermission('canViewReports'));

router.get('/daily-sales', reportController.getDailySalesReport);
router.get('/monthly-sales', reportController.getMonthlySalesReport);
router.get('/product-sales', reportController.getProductWiseSalesReport);
router.get('/purchase-summary', reportController.getPurchaseSummaryReport);
router.get('/stock-valuation', reportController.getStockValuationReport);
router.get('/profit-loss', reportController.getProfitLossStatement);
router.get('/export/:reportType', reportController.exportReportCSV);

module.exports = router;

