const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    customerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    businessModule: {
      type: String,
      enum: ['BUSINESS', 'JEWELLERY'],
      default: 'BUSINESS',
      index: true
    },
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Party',
      default: null
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: [120, 'Customer name cannot exceed 120 characters']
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
    outstandingBalance: {
      type: Number,
      default: 0
    },
    advanceBalance: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAdvanceDeposited: {
      type: Number,
      default: 0,
      min: 0
    },
    lastTransactionDate: {
      type: Date,
      default: null
    },
    lastPaymentDate: {
      type: Date,
      default: null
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
    }
  },
  {
    timestamps: true
  }
);

customerSchema.index({ businessModule: 1, name: 1 });
customerSchema.index({ businessModule: 1, mobileNumber: 1 });
customerSchema.index({ businessModule: 1, outstandingBalance: -1 });

const Customer = mongoose.model('Customer', customerSchema);

module.exports = Customer;

