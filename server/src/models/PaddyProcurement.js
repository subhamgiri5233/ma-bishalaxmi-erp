const mongoose = require('mongoose');

const paddyProcurementSchema = new mongoose.Schema(
  {
    procurementNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    procurementDate: {
      type: Date,
      required: true,
      default: Date.now
    },
    // Farmer Reference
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

    // Crop / Paddy Specification
    variety: {
      type: String,
      default: 'General Paddy',
      trim: true
    },
    qualityGrade: {
      type: String,
      enum: ['GRADE_A', 'SUPER', 'STANDARD', 'FAIR'],
      default: 'STANDARD'
    },
    moisturePercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },

    // Weight Specification
    inputUnit: {
      type: String,
      enum: ['KG', 'QUINTAL', 'TON'],
      default: 'QUINTAL',
      required: true
    },
    grossWeight: {
      type: Number,
      required: [true, 'Gross weight is required'],
      min: [0.01, 'Gross weight must be greater than zero']
    },
    deductionWeight: {
      type: Number,
      default: 0,
      min: [0, 'Deduction cannot be negative']
    },
    deductionReason: {
      type: String,
      default: '',
      trim: true
    },
    netWeight: {
      type: Number,
      required: true,
      min: [0.01, 'Net weight must be greater than zero']
    },
    // Normalized Base Quantity in Kilograms (KG)
    netWeightKg: {
      type: Number,
      required: true,
      min: 0.01
    },
    netWeightQuintals: {
      type: Number,
      required: true
    },

    // Rate & Gross Value
    ratePerUnit: {
      type: Number,
      required: [true, 'Purchase rate per unit is required'],
      min: [0.01, 'Purchase rate must be positive']
    },
    ratePerKg: {
      type: Number,
      required: true,
      min: 0.01
    },
    grossPurchaseValue: {
      type: Number,
      required: true,
      min: [0, 'Gross purchase value cannot be negative']
    },

    // Ancillary Direct Procurement Expenses
    transportCost: {
      type: Number,
      default: 0,
      min: 0
    },
    loadingUnloadingCost: {
      type: Number,
      default: 0,
      min: 0
    },
    otherExpenses: {
      type: Number,
      default: 0,
      min: 0
    },
    totalProcurementCost: {
      type: Number,
      required: true
    },

    // Financial Settlement & Advance Adjustment
    advanceAdjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    adjustedAdvanceVouchers: [
      {
        advanceId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'FarmerAdvance'
        },
        advanceNumber: String,
        amountAdjusted: Number
      }
    ],
    instantPaidAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'ONLINE', 'BANK_TRANSFER', 'ADVANCE_ONLY', 'CREDIT'],
      default: 'CASH'
    },
    transactionRef: {
      type: String,
      default: '',
      trim: true
    },
    totalSettledAmount: {
      type: Number,
      default: 0
    },
    remainingPayableDue: {
      type: Number,
      default: 0,
      min: 0
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIALLY_PAID', 'UNPAID'],
      default: 'UNPAID'
    },

    // Logistics & Yard Notes
    storageLocation: {
      type: String,
      default: 'Main Godown',
      trim: true
    },
    bagCount: {
      type: Number,
      default: 0,
      min: 0
    },
    vehicleNumber: {
      type: String,
      default: '',
      trim: true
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

paddyProcurementSchema.index({ procurementNumber: 1 });
paddyProcurementSchema.index({ farmerId: 1, procurementDate: -1 });
paddyProcurementSchema.index({ procurementDate: -1 });
paddyProcurementSchema.index({ paymentStatus: 1 });

module.exports = mongoose.model('PaddyProcurement', paddyProcurementSchema);
