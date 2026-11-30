const mongoose = require('mongoose');

const paddySaleSchema = new mongoose.Schema(
  {
    saleNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    saleDate: {
      type: Date,
      required: true,
      default: Date.now
    },

    // Buyer Information
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaddyBuyer',
      required: [true, 'Buyer is required']
    },
    buyerName: {
      type: String,
      required: true,
      trim: true
    },
    businessName: {
      type: String,
      default: '',
      trim: true
    },
    mobileNumber: {
      type: String,
      default: '',
      trim: true
    },

    // Paddy Specification
    variety: {
      type: String,
      required: true,
      default: 'General Paddy',
      trim: true
    },
    qualityGrade: {
      type: String,
      enum: ['GRADE_A', 'SUPER', 'STANDARD', 'FAIR'],
      default: 'STANDARD'
    },

    // Quantity Sold & Normalized Weights
    inputUnit: {
      type: String,
      enum: ['QUINTAL', 'KG', 'TON'],
      default: 'QUINTAL',
      required: true
    },
    quantitySold: {
      type: Number,
      required: [true, 'Quantity sold is required'],
      min: [0.01, 'Quantity must be greater than zero']
    },
    quantitySoldKg: {
      type: Number,
      required: true
    },
    quantitySoldQuintals: {
      type: Number,
      required: true
    },
    quantitySoldTons: {
      type: Number,
      required: true
    },

    // Rates & Financial Valuation
    saleRatePerUnit: {
      type: Number,
      required: [true, 'Sale rate per unit is required'],
      min: [0.01, 'Sale rate must be positive']
    },
    saleRatePerKg: {
      type: Number,
      required: true
    },
    grossSaleValue: {
      type: Number,
      required: true,
      min: 0
    },

    // Long-Haul Logistics & Dispatch Details (Section 5.G)
    transportMode: {
      type: String,
      enum: ['TRUCK', 'TRACTOR', 'PICKUP_VAN', 'LOCAL_CART'],
      default: 'TRUCK'
    },
    vehicleNumber: {
      type: String,
      default: '',
      trim: true
    },
    driverName: {
      type: String,
      default: '',
      trim: true
    },
    driverPhone: {
      type: String,
      default: '',
      trim: true
    },
    destination: {
      type: String,
      default: '',
      trim: true
    },
    transportCost: {
      type: Number,
      default: 0
    },
    transportPaidBy: {
      type: String,
      enum: ['OWNER', 'BUYER', 'SHARED'],
      default: 'BUYER'
    },
    ewayBillNumber: {
      type: String,
      default: '',
      trim: true
    },
    deliveryStatus: {
      type: String,
      enum: ['DISPATCHED', 'IN_TRANSIT', 'DELIVERED'],
      default: 'DELIVERED'
    },
    bagCount: {
      type: Number,
      default: 0
    },

    // Financial Payment Settlement
    amountPaid: {
      type: Number,
      default: 0,
      min: 0
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'ONLINE', 'BANK_TRANSFER', 'DUE'],
      default: 'CASH'
    },
    transactionRef: {
      type: String,
      default: '',
      trim: true
    },
    remainingDueAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIALLY_PAID', 'DUE'],
      default: 'DUE'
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

paddySaleSchema.index({ saleNumber: 1 });
paddySaleSchema.index({ buyerId: 1, saleDate: -1 });
paddySaleSchema.index({ saleDate: -1 });
paddySaleSchema.index({ paymentStatus: 1 });

module.exports = mongoose.model('PaddySale', paddySaleSchema);
