const mongoose = require('mongoose');
const { UNIT_LIST, UNITS } = require('../constants/units');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [150, 'Product name cannot exceed 150 characters']
    },
    productCode: {
      type: String,
      required: [true, 'Product code / SKU is required'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: [50, 'Product code cannot exceed 50 characters']
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required']
    },
    unit: {
      type: String,
      required: [true, 'Unit of measurement is required'],
      enum: UNIT_LIST,
      default: UNITS.PIECE
    },
    minimumStockLevel: {
      type: Number,
      required: [true, 'Minimum stock level is required'],
      min: [0, 'Minimum stock level cannot be negative'],
      default: 10
    },
    currentStock: {
      type: Number,
      default: 0,
      min: [0, 'Available stock cannot be negative']
    },
    averagePurchaseRate: {
      type: Number,
      default: 0,
      min: [0, 'Average purchase rate cannot be negative']
    },
    latestPurchaseRate: {
      type: Number,
      default: 0,
      min: [0, 'Latest purchase rate cannot be negative']
    },
    sellingRate: {
      type: Number,
      default: 0,
      min: [0, 'Selling rate cannot be negative']
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE'
    }
  },
  {
    timestamps: true
  }
);

// Virtual for Stock Status: IN_STOCK, LOW_STOCK, OUT_OF_STOCK
productSchema.virtual('stockStatus').get(function () {
  if (this.currentStock <= 0) return 'OUT_OF_STOCK';
  if (this.currentStock <= this.minimumStockLevel) return 'LOW_STOCK';
  return 'IN_STOCK';
});

// Virtual for Total Stock Valuation
productSchema.virtual('stockValue').get(function () {
  return Number((this.currentStock * this.averagePurchaseRate).toFixed(2));
});

// Configure JSON output to include virtuals
productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

// Compound and single indexes
productSchema.index({ categoryId: 1 });
productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ status: 1, currentStock: 1 });

const Product = mongoose.model('Product', productSchema);

module.exports = Product;

