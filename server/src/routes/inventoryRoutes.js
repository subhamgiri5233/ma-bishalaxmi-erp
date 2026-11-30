const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const { authenticateToken, hasPermission, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createStockAdjustmentSchema } = require('../validators/transactionValidator');

router.use(authenticateToken);

router.get('/', hasPermission('canViewInventory'), inventoryController.getInventoryOverview);
router.get('/ledger', hasPermission('canViewInventory'), inventoryController.getStockLedger);
router.get('/adjustments', hasPermission('canViewInventory'), inventoryController.getStockAdjustments);
router.post(
  '/adjustments',
  hasPermission('canManageStockAdjustments'),
  validate(createStockAdjustmentSchema),
  inventoryController.createStockAdjustment
);

module.exports = router;

