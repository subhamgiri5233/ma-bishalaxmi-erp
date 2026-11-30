const Product = require('../models/Product');
const Category = require('../models/Category');
const { logAudit } = require('../services/auditService');

const getProducts = async (req, res, next) => {
  try {
    const { categoryId, status, stockStatus, search, page = 1, limit = 50 } = req.query;
    const query = {};

    if (categoryId) query.categoryId = categoryId;
    if (status) query.status = status;

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { productCode: { $regex: search, $options: 'i' } }
      ];
    }

    if (stockStatus) {
      if (stockStatus === 'OUT_OF_STOCK') {
        query.currentStock = { $lte: 0 };
      } else if (stockStatus === 'LOW_STOCK') {
        query.currentStock = { $gt: 0 };
        query.$expr = { $lte: ['$currentStock', '$minimumStockLevel'] };
      } else if (stockStatus === 'IN_STOCK') {
        query.$expr = { $gt: ['$currentStock', '$minimumStockLevel'] };
      }
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate('categoryId', 'name code')
        .sort({ name: 1 })
        .skip(skip)
        .limit(Number(limit)),
      Product.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        products,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit)),
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const {
      name,
      productCode,
      categoryId,
      unit,
      minimumStockLevel,
      sellingRate = 0,
      description = ''
    } = req.body;

    const existingCode = await Product.findOne({ productCode: productCode.toUpperCase() });
    if (existingCode) {
      return res.status(409).json({
        success: false,
        message: `Product code / SKU '${productCode.toUpperCase()}' is already in use.`,
        error: 'DUPLICATE_PRODUCT_CODE'
      });
    }

    const category = await Category.findById(categoryId);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Selected category does not exist.',
        error: 'CATEGORY_NOT_FOUND'
      });
    }

    const product = await Product.create({
      name,
      productCode: productCode.toUpperCase(),
      categoryId,
      unit,
      minimumStockLevel: Number(minimumStockLevel),
      sellingRate: Number(sellingRate),
      description,
      currentStock: 0,
      averagePurchaseRate: 0,
      status: 'ACTIVE'
    });

    const populatedProduct = await Product.findById(product._id).populate('categoryId', 'name code');

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PRODUCT_CREATED',
      entityType: 'Product',
      entityId: product._id,
      details: { name: product.name, code: product.productCode, unit: product.unit },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      data: { product: populatedProduct }
    });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate('categoryId', 'name code');
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
        error: 'PRODUCT_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { product }
    });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const { name, categoryId, unit, minimumStockLevel, sellingRate, description, status } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
        error: 'PRODUCT_NOT_FOUND'
      });
    }

    if (categoryId && categoryId !== product.categoryId.toString()) {
      const catExists = await Category.findById(categoryId);
      if (!catExists) {
        return res.status(404).json({
          success: false,
          message: 'Selected category does not exist.',
          error: 'CATEGORY_NOT_FOUND'
        });
      }
      product.categoryId = categoryId;
    }

    if (name) product.name = name;
    if (unit) product.unit = unit;
    if (minimumStockLevel !== undefined) product.minimumStockLevel = Number(minimumStockLevel);
    if (sellingRate !== undefined) product.sellingRate = Number(sellingRate);
    if (description !== undefined) product.description = description;
    if (status) product.status = status;

    await product.save();

    const populated = await Product.findById(product._id).populate('categoryId', 'name code');

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'PRODUCT_UPDATED',
      entityType: 'Product',
      entityId: product._id,
      details: { name: product.name, status: product.status },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: { product: populated }
    });
  } catch (error) {
    next(error);
  }
};

const toggleProductStatus = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
        error: 'PRODUCT_NOT_FOUND'
      });
    }

    product.status = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await product.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: product.status === 'ACTIVE' ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
      entityType: 'Product',
      entityId: product._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: `Product ${product.status === 'ACTIVE' ? 'activated' : 'deactivated'} successfully.`,
      data: { product }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  createProduct,
  getProductById,
  updateProduct,
  toggleProductStatus
};

