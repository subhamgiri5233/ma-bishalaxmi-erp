const mongoose = require('mongoose');

const mahajonSchema = new mongoose.Schema(
  {
    mahajonId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    businessModule: {
      type: String,
      enum: ['BUSINESS'],
      default: 'BUSINESS',
      index: true
    },
    name: {
      type: String,
      required: [true, 'Mahajon name is required'],
      trim: true,
      maxlength: [120, 'Name cannot exceed 120 characters']
    },
    firmName: {
      type: String,
      trim: true,
      default: ''
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: ''
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },
    totalPurchasesAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAmountPaid: {
      type: Number,
      default: 0,
      min: 0
    },
    advanceBalance: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAdvanceGiven: {
      type: Number,
      default: 0,
      min: 0
    },
    payableBalance: {
      type: Number,
      default: 0,
      min: 0
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    lastTransactionDate: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

mahajonSchema.index({ name: 1 });
mahajonSchema.index({ mobileNumber: 1 });
mahajonSchema.index({ advanceBalance: -1 });
mahajonSchema.index({ status: 1 });

module.exports = mongoose.model('Mahajon', mahajonSchema);
