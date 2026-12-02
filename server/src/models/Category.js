const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: [100, 'Category name cannot exceed 100 characters']
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      default: () => 'CAT-' + Date.now().toString(36).toUpperCase()
    },
    unit: {
      type: String,
      required: [true, 'Unit of measurement is required'],
      enum: {
        values: ['Bag', 'Piece', 'KG', 'Litre', 'CFT', 'Packet', 'Box', 'Tin', 'Quintal', 'Ton', 'Truck'],
        message: '{VALUE} is not a supported unit of measurement'
      },
      default: 'Bag'
    },
    secondaryUnit: {
      type: String,
      enum: {
        values: ['', 'Bag', 'Piece', 'KG', 'Litre', 'CFT', 'Packet', 'Box', 'Tin', 'Quintal', 'Ton', 'Truck'],
        message: '{VALUE} is not a supported secondary unit of measurement'
      },
      default: ''
    },
    conversionFactor: {
      type: Number,
      default: 1,
      min: [0.001, 'Conversion factor must be greater than zero']
    },
    minimumStockAlert: {
      type: Number,
      required: [true, 'Minimum stock alert threshold is required'],
      default: 10,
      min: [0, 'Minimum stock alert cannot be negative']
    },
    currentStock: {
      type: Number,
      default: 0,
      min: [0, 'Current stock cannot be negative']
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

categorySchema.index({ name: 1 });
categorySchema.index({ status: 1 });
categorySchema.index({ currentStock: 1 });

const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);

module.exports = Category;
