const mongoose = require('mongoose');

const paddyBuyerSchema = new mongoose.Schema(
  {
    buyerId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    // Common Party Reference for universal ledger
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Party',
      default: null
    },
    name: {
      type: String,
      required: [true, 'Buyer name is required'],
      trim: true
    },
    businessName: {
      type: String,
      default: '',
      trim: true
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true
    },
    address: {
      type: String,
      default: '',
      trim: true
    },
    destinationCity: {
      type: String,
      default: '',
      trim: true
    },
    gstin: {
      type: String,
      default: '',
      trim: true
    },

    // Financial Balances & Cumulative Metrics
    totalPurchasesValue: {
      type: Number,
      default: 0
    },
    totalPaymentsMade: {
      type: Number,
      default: 0
    },
    outstandingDueBalance: {
      type: Number,
      default: 0
    },
    totalPaddyPurchasedKg: {
      type: Number,
      default: 0
    },
    totalPaddyPurchasedQuintals: {
      type: Number,
      default: 0
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE'
    },
    notes: {
      type: String,
      default: '',
      trim: true
    },
    lastSaleDate: {
      type: Date
    },
    lastPaymentDate: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

paddyBuyerSchema.index({ buyerId: 1 });
paddyBuyerSchema.index({ mobileNumber: 1 });
paddyBuyerSchema.index({ name: 'text', businessName: 'text', destinationCity: 'text' });

module.exports = mongoose.model('PaddyBuyer', paddyBuyerSchema);
