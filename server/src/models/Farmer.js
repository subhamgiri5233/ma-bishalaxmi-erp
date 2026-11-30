const mongoose = require('mongoose');

const farmerSchema = new mongoose.Schema(
  {
    farmerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Party',
      default: null
    },
    name: {
      type: String,
      required: [true, 'Farmer name is required'],
      trim: true,
      maxlength: [120, 'Farmer name cannot exceed 120 characters']
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true
    },
    village: {
      type: String,
      required: [true, 'Village name is required'],
      trim: true
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    reference: {
      type: String,
      trim: true,
      default: ''
    },
    bankDetails: {
      bankName: { type: String, trim: true, default: '' },
      accountNumber: { type: String, trim: true, default: '' },
      ifsc: { type: String, trim: true, default: '' },
      upiId: { type: String, trim: true, default: '' }
    },

    // Financial Balances & Aggregates
    totalAdvanceGiven: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAdvanceAdjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    currentAdvanceBalance: {
      type: Number,
      default: 0,
      min: 0
    },
    totalPaddySuppliedKg: {
      type: Number,
      default: 0,
      min: 0
    },
    totalPaddySuppliedQuintals: {
      type: Number,
      default: 0,
      min: 0
    },
    totalProcurementValue: {
      type: Number,
      default: 0,
      min: 0
    },
    totalPaymentsReceived: {
      type: Number,
      default: 0,
      min: 0
    },
    totalSettlementAdjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    outstandingPayableBalance: {
      type: Number,
      default: 0
    },

    lastTransactionDate: {
      type: Date,
      default: null
    },
    lastAdvanceDate: {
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

farmerSchema.index({ name: 1 });
farmerSchema.index({ mobileNumber: 1 });
farmerSchema.index({ village: 1 });
farmerSchema.index({ currentAdvanceBalance: -1 });
farmerSchema.index({ outstandingPayableBalance: -1 });

const Farmer = mongoose.model('Farmer', farmerSchema);

module.exports = Farmer;
