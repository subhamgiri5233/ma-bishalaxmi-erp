const mongoose = require('mongoose');

const farmerAdvanceSchema = new mongoose.Schema(
  {
    advanceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Farmer',
      default: null
    },
    farmerName: {
      type: String,
      required: true,
      trim: true
    },
    farmerMobile: {
      type: String,
      default: '',
      trim: true
    },
    village: {
      type: String,
      default: '',
      trim: true
    },
    isWalkIn: {
      type: Boolean,
      default: false
    },
    advanceDate: {
      type: Date,
      required: [true, 'Advance date is required'],
      default: Date.now
    },
    amount: {
      type: Number,
      required: [true, 'Advance amount is required'],
      min: [1, 'Advance amount must be greater than zero']
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'ONLINE', 'BANK_TRANSFER'],
      default: 'CASH'
    },
    transactionRef: {
      type: String,
      trim: true,
      default: ''
    },
    adjustedAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    remainingUnadjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PARTIALLY_ADJUSTED', 'FULLY_ADJUSTED'],
      default: 'ACTIVE'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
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

farmerAdvanceSchema.index({ farmerId: 1, status: 1 });
farmerAdvanceSchema.index({ advanceDate: -1 });

const FarmerAdvance = mongoose.model('FarmerAdvance', farmerAdvanceSchema);

module.exports = FarmerAdvance;
