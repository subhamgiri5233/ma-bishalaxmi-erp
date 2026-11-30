const mongoose = require('mongoose');

const paddyInventorySchema = new mongoose.Schema(
  {
    variety: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      default: 'General Paddy'
    },
    qualityGrade: {
      type: String,
      enum: ['GRADE_A', 'SUPER', 'STANDARD', 'FAIR', 'MIXED'],
      default: 'STANDARD'
    },
    // Stock quantities in normalized KG
    currentStockKg: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    // Derived Quintals for quick UI display
    currentStockQuintals: {
      type: Number,
      required: true,
      default: 0
    },
    // Derived Metric Tons for wholesale display
    currentStockTons: {
      type: Number,
      required: true,
      default: 0
    },

    // Moving Weighted Average Cost (WAC) per KG
    averageCostPerKg: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    averageCostPerQuintal: {
      type: Number,
      default: 0
    },
    // Total Financial Stock Valuation
    totalValuation: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },

    // Cumulative Lifetime Metrics
    totalPurchasedKg: {
      type: Number,
      default: 0
    },
    totalSoldKg: {
      type: Number,
      default: 0
    },
    totalProcurementExpenditure: {
      type: Number,
      default: 0
    },
    totalSalesRevenue: {
      type: Number,
      default: 0
    },

    // Low stock warning limit in KG (e.g. 1000 kg = 10 quintals)
    lowStockThresholdKg: {
      type: Number,
      default: 1000
    },

    lastProcurementDate: {
      type: Date
    },
    lastSaleDate: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

paddyInventorySchema.index({ variety: 1 });

module.exports = mongoose.model('PaddyInventory', paddyInventorySchema);
