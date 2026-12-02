const express = require('express');
const router = express.Router();
const { authenticateToken, requireModule } = require('../middleware/auth');
const jewelleryController = require('../controllers/jewelleryController');

// All Jewellery endpoints require authentication & module access
router.use(authenticateToken);
router.use(requireModule('JEWELLERY'));

// Rates
router.get('/rates', jewelleryController.getDailyRates);
router.post('/rates', jewelleryController.updateDailyRates);

// Dashboard
router.get('/dashboard', jewelleryController.getJewelleryDashboard);

// Billing & Invoices
router.get('/bills', jewelleryController.getBills);
router.post('/bills', jewelleryController.createBill);
router.get('/bills/:id', jewelleryController.getBillById);
router.put('/bills/:id', jewelleryController.updateBill);
router.delete('/bills/:id', jewelleryController.deleteBill);
router.post('/bills/:id/pay-due', jewelleryController.payBillDue);

// Jewellery Customers (strictly isolated)
router.get('/customers', jewelleryController.getJewelleryCustomers);

// Showcase Ready Stock
router.get('/inventory', jewelleryController.getInventory);
router.post('/inventory', jewelleryController.addInventoryItem);

module.exports = router;
