const mongoose = require('mongoose');

const jewelleryRateSchema = new mongoose.Schema(
  {
    effectiveDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    // Rates in INR per 1 Gram
    goldRate24K: {
      type: Number,
      required: true,
      min: 0,
      default: 8150 // Standard indicative benchmark per gram
    },
    goldRate22K: {
      type: Number,
      required: true,
      min: 0,
      default: 7480 // 916 Hallmark Standard Rate per gram
    },
    goldRate18K: {
      type: Number,
      required: true,
      min: 0,
      default: 6120 // 750 Hallmark Rate per gram
    },
    goldRate14K: {
      type: Number,
      min: 0,
      default: 4760
    },
    silverRate: {
      type: Number,
      required: true,
      min: 0,
      default: 98 // Silver Rate per gram
    },
    silverRate925: {
      type: Number,
      min: 0,
      default: 105 // 925 Sterling Silver per gram
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

jewelleryRateSchema.index({ createdAt: -1 });

module.exports = mongoose.model('JewelleryRate', jewelleryRateSchema);
