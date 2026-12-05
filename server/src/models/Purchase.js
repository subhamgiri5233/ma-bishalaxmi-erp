const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema(
  {
    purchaseNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    purchaseDate: {
      type: Date,
      required: [true, 'Purchase date is required'],
      default: Date.now
    },
    // Direct Category Reference (Primary Inventory Unit)
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required']
    },
    categoryName: {
      type: String,
      required: true,
      trim: true
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0.001, 'Quantity must be greater than zero']
    },
    unit: {
      type: String,
      required: [true, 'Unit of measurement is required'],
      trim: true
    },
    baseQuantity: {
      type: Number,
      min: [0.001, 'Base quantity must be greater than zero']
    },
    baseUnit: {
      type: String,
      trim: true
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total purchase amount is required'],
      min: [0, 'Total amount cannot be negative']
    },
    unitRate: {
      type: Number,
      required: true,
      min: [0, 'Unit rate cannot be negative']
    },
    supplierName: {
      type: String,
      trim: true,
      default: ''
    },
    mahajonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mahajon',
      default: null
    },
    advanceAdjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    dueToMahajon: {
      type: Number,
      default: 0,
      min: 0
    },
    paymentMode: {
      type: String,
      trim: true,
      default: 'CASH'
    },
    invoiceRefNumber: {
      type: String,
      trim: true,
      default: ''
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
    },
    // Moving average cost tracking
    prevAvgCost: {
      type: Number,
      default: 0
    },
    newAvgCost: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['COMPLETED', 'CANCELLED'],
      default: 'COMPLETED'
    },
    cancelledAt: {
      type: Date
    },
    cancellationReason: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

purchaseSchema.index({ categoryId: 1 });
purchaseSchema.index({ purchaseDate: -1 });
purchaseSchema.index({ recordedBy: 1 });
purchaseSchema.index({ status: 1 });

const Purchase = mongoose.model('Purchase', purchaseSchema);

module.exports = Purchase;
