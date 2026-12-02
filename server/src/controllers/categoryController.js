const Category = require('../models/Category');
const { logAudit } = require('../services/auditService');

const getCategories = async (req, res, next) => {
  try {
    const { search, status } = req.query || {};
    const query = {};

    if (status) query.status = status;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } }
      ];
    }

    const categories = await Category.find(query).sort({ name: 1 });

    const enrichedCategories = categories.map((cat) => {
      const isLowStock = (cat.currentStock || 0) <= (cat.minimumStockAlert || 10);
      const stockValuation = Number(((cat.currentStock || 0) * (cat.averagePurchaseRate || 0)).toFixed(2));
      return {
        ...cat.toObject(),
        isLowStock,
        stockValuation
      };
    });

    res.status(200).json({
      success: true,
      data: {
        categories: enrichedCategories
      }
    });
  } catch (error) {
    next(error);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
        error: 'CATEGORY_NOT_FOUND'
      });
    }

    const isLowStock = (category.currentStock || 0) <= (category.minimumStockAlert || 10);
    const stockValuation = Number(((category.currentStock || 0) * (category.averagePurchaseRate || 0)).toFixed(2));

    res.status(200).json({
      success: true,
      data: {
        category: {
          ...category.toObject(),
          isLowStock,
          stockValuation
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, code, unit, secondaryUnit = '', conversionFactor = 1, minimumStockAlert, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required.',
        error: 'NAME_REQUIRED'
      });
    }

    const trimmedName = name.trim();

    // Check for duplicate category name (case-insensitive)
    const existingName = await Category.findOne({
      name: { $regex: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });
    if (existingName) {
      return res.status(409).json({
        success: false,
        message: `A category named '${trimmedName}' already exists.`,
        error: 'DUPLICATE_CATEGORY_NAME'
      });
    }

    let formattedCode = code ? code.toUpperCase().trim() : '';
    if (!formattedCode) {
      // Auto-generate code guaranteed to be unique
      let isUnique = false;
      let attempts = 0;
      while (!isUnique && attempts < 5) {
        const candidate = `CAT-${Date.now().toString(36).toUpperCase()}${attempts > 0 ? '-' + Math.random().toString(36).substring(2, 5).toUpperCase() : ''}`;
        const found = await Category.findOne({ code: candidate });
        if (!found) {
          formattedCode = candidate;
          isUnique = true;
        }
        attempts++;
      }
    } else {
      const existingCode = await Category.findOne({ code: formattedCode });
      if (existingCode) {
        return res.status(409).json({
          success: false,
          message: `Category code '${formattedCode}' is already in use.`,
          error: 'DUPLICATE_CATEGORY_CODE'
        });
      }
    }

    const primaryUnit = unit || 'Bag';
    const altUnit = secondaryUnit && secondaryUnit !== primaryUnit ? secondaryUnit : '';
    const factor = Number(conversionFactor) > 0 ? Number(conversionFactor) : 1;

    const category = await Category.create({
      name: trimmedName,
      code: formattedCode,
      unit: primaryUnit,
      secondaryUnit: altUnit,
      conversionFactor: altUnit ? factor : 1,
      minimumStockAlert: minimumStockAlert !== undefined ? Number(minimumStockAlert) : 10,
      description: description || '',
      status: 'ACTIVE'
    });

    await logAudit({
      userId: req.user?._id || null,
      userName: req.user?.name || 'System',
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: category._id,
      details: { name: category.name, code: category.code, unit: category.unit },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      data: { category }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name or code already exists.',
        error: 'DUPLICATE_CATEGORY'
      });
    }
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const { name, description, status, unit, secondaryUnit, conversionFactor, minimumStockAlert } = req.body;
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
        error: 'CATEGORY_NOT_FOUND'
      });
    }

    if (name) {
      const trimmedName = name.trim();
      const duplicate = await Category.findOne({
        _id: { $ne: category._id },
        name: { $regex: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Another category named '${trimmedName}' already exists.`,
          error: 'DUPLICATE_CATEGORY_NAME'
        });
      }
      category.name = trimmedName;
    }
    if (description !== undefined) category.description = description;
    if (status) category.status = status;
    if (unit) category.unit = unit;
    if (secondaryUnit !== undefined) {
      category.secondaryUnit = secondaryUnit && secondaryUnit !== category.unit ? secondaryUnit : '';
    }
    if (conversionFactor !== undefined && Number(conversionFactor) > 0) {
      category.conversionFactor = Number(conversionFactor);
    }
    if (!category.secondaryUnit) {
      category.conversionFactor = 1;
    }
    if (minimumStockAlert !== undefined) category.minimumStockAlert = Number(minimumStockAlert);

    await category.save();

    await logAudit({
      userId: req.user?._id || null,
      userName: req.user?.name || 'System',
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: category._id,
      details: { name: category.name, unit: category.unit, status: category.status },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: 'Category updated successfully.',
      data: { category }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name already exists.',
        error: 'DUPLICATE_CATEGORY'
      });
    }
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
        error: 'CATEGORY_NOT_FOUND'
      });
    }

    const force = req.query.force === 'true' || req.body?.force === true;

    // Check if category has active stock
    if (category.currentStock > 0 && !force) {
      return res.status(400).json({
        success: false,
        message: `Category has an active stock balance of ${category.currentStock} ${category.unit}. To delete it, please confirm forced deletion or adjust stock to 0.`,
        error: 'CATEGORY_HAS_ACTIVE_STOCK',
        currentStock: category.currentStock,
        unit: category.unit
      });
    }

    // Permanently delete category
    await Category.findByIdAndDelete(category._id);

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'CATEGORY_DELETED',
      entityType: 'Category',
      entityId: category._id,
      details: { name: category.name, unit: category.unit, previousStock: category.currentStock, forced: force },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Category '${category.name}' deleted successfully.`,
      data: { categoryId: category._id }
    });
  } catch (error) {
    next(error);
  }
};

const toggleCategoryStatus = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
        error: 'CATEGORY_NOT_FOUND'
      });
    }

    const nextStatus = req.body?.status || (category.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');

    if (nextStatus === 'INACTIVE' && category.currentStock > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot deactivate category with active stock balance (${category.currentStock} ${category.unit}).`,
        error: 'CATEGORY_HAS_ACTIVE_STOCK'
      });
    }

    category.status = nextStatus;
    await category.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'CATEGORY_STATUS_TOGGLED',
      entityType: 'Category',
      entityId: category._id,
      details: { name: category.name, status: category.status },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Category status updated to ${category.status}.`,
      data: { category }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  toggleCategoryStatus
};
