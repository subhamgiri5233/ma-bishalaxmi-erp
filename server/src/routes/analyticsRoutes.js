const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/kpis', analyticsController.getKPISummary);
router.get('/sales-trend', analyticsController.getSalesTrend);
router.get('/purchase-trend', analyticsController.getPurchaseTrend);
router.get('/top-products', analyticsController.getTopProducts);
router.get('/category-distribution', analyticsController.getCategoryDistribution);
router.get('/low-stock-alerts', analyticsController.getLowStockAlerts);

module.exports = router;

