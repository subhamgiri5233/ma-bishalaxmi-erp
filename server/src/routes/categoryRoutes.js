const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createCategorySchema,
  updateCategorySchema
} = require('../validators/categoryValidator');

router.use(authenticateToken);

router.get('/', categoryController.getCategories);
router.post('/', requireAdmin, validate(createCategorySchema), categoryController.createCategory);
router.get('/:id', categoryController.getCategoryById);
router.put('/:id', requireAdmin, validate(updateCategorySchema), categoryController.updateCategory);
router.patch('/:id/status', requireAdmin, categoryController.toggleCategoryStatus);
router.delete('/:id', requireAdmin, categoryController.deleteCategory);

module.exports = router;

