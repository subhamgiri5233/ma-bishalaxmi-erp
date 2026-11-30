const mongoose = require('mongoose');

const paddyStockMovementSchema = new mongoose.Schema(
  {
    movementDate: {
      type: Date,
      required: true,
      default: Date.now
    },
    variety: {
      type: String,
      required: true,
      trim: true,
      default: 'General Paddy'
    },
    movementType: {
      type: String,
      enum: ['PROCUREMENT', 'WHOLESALE_SALE', 'STOCK_ADJUSTMENT', 'TRANSIT_LOSS'],
      required: true
    },
    referenceModel: {
      type: String,
      enum: ['PaddyProcurement', 'RiceSale', 'PaddyAdjustment'],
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

    // Quantity changed in KG (positive for incoming procurement, negative for sales)
    quantityChangedKg: {
      type: Number,
      required: true
    },
    quantityChangedQuintals: {
      type: Number,
      required: true
    },
    previousStockKg: {
      type: Number,
      required: true
    },
    newStockKg: {
      type: Number,
      required: true
    },

    // Financial Rate at time of movement
    costRatePerKg: {
      type: Number,
      default: 0
    },
    costRatePerQuintal: {
      type: Number,
      default: 0
    },
    totalTransactionValue: {
      type: Number,
      default: 0
    },

    notes: {
      type: String,
      default: '',
      trim: true
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

paddyStockMovementSchema.index({ movementDate: -1 });
paddyStockMovementSchema.index({ variety: 1, movementDate: -1 });
paddyStockMovementSchema.index({ referenceModel: 1, referenceId: 1 });

module.exports = mongoose.model('PaddyStockMovement', paddyStockMovementSchema);
