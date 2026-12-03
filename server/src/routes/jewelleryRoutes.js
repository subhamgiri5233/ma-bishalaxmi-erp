const express = require('express');
const router = express.Router();
const { authenticateToken, requireModule, hasPermission } = require('../middleware/auth');
const jewelleryController = require('../controllers/jewelleryController');

// All Jewellery endpoints require authentication & module access
router.use(authenticateToken);
router.use(requireModule('JEWELLERY'));

// Rates
router.get('/rates', jewelleryController.getDailyRates);
router.post('/rates', hasPermission('canManageJewellery'), jewelleryController.updateDailyRates);

// Dashboard
router.get('/dashboard', jewelleryController.getJewelleryDashboard);

// Billing & Invoices
router.get('/bills', jewelleryController.getBills);
router.post('/bills', hasPermission('canCreateJewelleryBill'), jewelleryController.createBill);
router.get('/bills/:id', jewelleryController.getBillById);
router.put('/bills/:id', hasPermission('canCreateJewelleryBill'), jewelleryController.updateBill);
router.delete('/bills/:id', hasPermission('canManageJewellery'), jewelleryController.deleteBill);
router.post('/bills/:id/pay-due', hasPermission('canCreateJewelleryBill'), jewelleryController.payBillDue);

// Jewellery Customers & Advance Bookings (strictly isolated)
router.get('/customers', jewelleryController.getJewelleryCustomers);
router.post('/customers', hasPermission('canCreateJewelleryBill'), jewelleryController.createJewelleryCustomer);
router.get('/advances', jewelleryController.getAdvances);
router.post('/advances', hasPermission('canCreateJewelleryBill'), jewelleryController.recordAdvance);
router.put('/advances/:id', hasPermission('canCreateJewelleryBill'), jewelleryController.updateAdvance);
router.delete('/advances/:id', hasPermission('canManageJewellery'), jewelleryController.deleteAdvance);

// Showcase Ready Stock
router.get('/inventory', jewelleryController.getInventory);
router.post('/inventory', hasPermission('canManageJewellery'), jewelleryController.addInventoryItem);

module.exports = router;
