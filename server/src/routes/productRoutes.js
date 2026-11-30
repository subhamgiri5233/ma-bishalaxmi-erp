const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createProductSchema,
  updateProductSchema
} = require('../validators/productValidator');

router.use(authenticateToken);

router.get('/', productController.getProducts);
router.post('/', requireAdmin, validate(createProductSchema), productController.createProduct);
router.get('/:id', productController.getProductById);
router.put('/:id', requireAdmin, validate(updateProductSchema), productController.updateProduct);
router.patch('/:id/status', requireAdmin, productController.toggleProductStatus);

module.exports = router;

