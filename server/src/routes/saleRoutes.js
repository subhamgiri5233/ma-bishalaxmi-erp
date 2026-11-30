const express = require('express');
const router = express.Router();
const saleController = require('../controllers/saleController');
const { authenticateToken, hasPermission, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createSaleSchema,
  cancelTransactionSchema
} = require('../validators/transactionValidator');

router.use(authenticateToken);

router.get('/', saleController.getSales);
router.post(
  '/',
  hasPermission('canRecordSales'),
  validate(createSaleSchema),
  saleController.createSale
);
router.get('/:id', saleController.getSaleById);
router.post(
  '/:id/cancel',
  requireAdmin,
  validate(cancelTransactionSchema),
  saleController.cancelSale
);

module.exports = router;

