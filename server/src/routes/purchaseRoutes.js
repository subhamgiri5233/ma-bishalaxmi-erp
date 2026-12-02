const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/purchaseController');
const { authenticateToken, hasPermission, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createPurchaseSchema,
  cancelTransactionSchema
} = require('../validators/transactionValidator');

router.use(authenticateToken);

router.get('/', purchaseController.getPurchases);
router.post(
  '/',
  hasPermission('canRecordPurchases'),
  validate(createPurchaseSchema),
  purchaseController.createPurchase
);
router.get('/:id', purchaseController.getPurchaseById);
router.put(
  '/:id',
  hasPermission('canRecordPurchases'),
  validate(createPurchaseSchema),
  purchaseController.updatePurchase
);
router.delete(
  '/:id',
  hasPermission('canRecordPurchases'),
  purchaseController.deletePurchase
);
router.post(
  '/:id/cancel',
  requireAdmin,
  validate(cancelTransactionSchema),
  purchaseController.cancelPurchase
);

module.exports = router;

