const mongoose = require('mongoose');
const { MOVEMENT_TYPES } = require('../constants/movementTypes');

const stockMovementSchema = new mongoose.Schema(
  {
    movementDate: {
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
    // Optional legacy product ref
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null
    },
    productName: {
      type: String,
      default: ''
    },
    movementType: {
      type: String,
      enum: Object.values(MOVEMENT_TYPES),
      required: true
    },
    referenceModel: {
      type: String,
      enum: ['Purchase', 'Sale', 'StockAdjustment'],
      required: true
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    referenceNumber: {
      type: String,
      default: ''
    },
    quantityChanged: {
      type: Number,
      required: true
    },
    unit: {
      type: String,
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
    unitRate: {
      type: Number,
      default: 0
    },
    totalValuationImpact: {
      type: Number,
      default: 0
    },
    performedBy: {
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
    timestamps: { createdAt: true, updatedAt: false }
  }
);

stockMovementSchema.index({ categoryId: 1, movementDate: -1 });
stockMovementSchema.index({ movementType: 1 });
stockMovementSchema.index({ referenceId: 1 });
stockMovementSchema.index({ movementDate: -1 });

const StockMovement = mongoose.model('StockMovement', stockMovementSchema);

module.exports = StockMovement;
