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
router.put(
  '/:id',
  hasPermission('canRecordSales'),
  validate(createSaleSchema),
  saleController.updateSale
);
router.delete(
  '/:id',
  hasPermission('canRecordSales'),
  saleController.deleteSale
);
router.post(
  '/:id/cancel',
  requireAdmin,
  validate(cancelTransactionSchema),
  saleController.cancelSale
);

module.exports = router;

