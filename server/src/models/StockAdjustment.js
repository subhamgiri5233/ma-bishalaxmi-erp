const mongoose = require('mongoose');
const { ADJUSTMENT_REASONS } = require('../constants/movementTypes');

const stockAdjustmentSchema = new mongoose.Schema(
  {
    adjustmentNumber: {
      type: String,
      required: true,
      unique: true
    },
    date: {
      type: Date,
      required: true,
      default: Date.now
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true
    },
    categoryName: {
      type: String,
      default: ''
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null
    },
    adjustmentType: {
      type: String,
      enum: ['INCREASE', 'DECREASE'],
      required: true
    },
    quantity: {
      type: Number,
      required: [true, 'Adjustment quantity is required'],
      min: [0.001, 'Quantity must be positive']
    },
    reason: {
      type: String,
      enum: Object.values(ADJUSTMENT_REASONS),
      required: true
    },
    previousStock: {
      type: Number,
      required: true
    },
    newStock: {
      type: Number,
      required: true
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

stockAdjustmentSchema.index({ categoryId: 1, date: -1 });
stockAdjustmentSchema.index({ date: -1 });

const StockAdjustment = mongoose.model('StockAdjustment', stockAdjustmentSchema);

module.exports = StockAdjustment;
