const mongoose = require('mongoose');

const saleItemSchema = new mongoose.Schema({
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  categoryName: {
    type: String,
    required: true,
    trim: true
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity sold is required'],
    min: [0.001, 'Quantity must be greater than zero']
  },
  unit: {
    type: String,
    required: [true, 'Unit is required'],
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
  sellingRate: {
    type: Number,
    required: [true, 'Selling rate is required'],
    min: [0, 'Selling rate cannot be negative']
  },
  totalAmount: {
    type: Number,
    required: [true, 'Line total amount is required'],
    min: [0, 'Total amount cannot be negative']
  },
  unitCostAtSale: {
    type: Number,
    default: 0
  },
  totalCogs: {
    type: Number,
    default: 0
  },
  grossProfit: {
    type: Number,
    default: 0
  }
});

const saleSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    salesDate: {
      type: Date,
      required: [true, 'Sales date is required'],
      default: Date.now
    },
    // Customer Linking
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
    },
    customerCode: {
      type: String,
      trim: true,
      default: ''
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true
    },
    customerMobile: {
      type: String,
      trim: true,
      default: ''
    },
    // Multiple Category Items Array
    items: [saleItemSchema],

    // Fallback/Convenience fields for backward compatibility & single-item queries
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null
    },
    categoryName: {
      type: String,
      default: ''
    },
    quantity: {
      type: Number,
      default: 0
    },
    unit: {
      type: String,
      default: ''
    },
    sellingRate: {
      type: Number,
      default: 0
    },

    // Total Financial Aggregates
    totalAmount: {
      type: Number,
      required: [true, 'Total sales amount is required'],
      min: [0, 'Total amount cannot be negative']
    },
    totalQuantity: {
      type: Number,
      default: 0
    },
    totalCogs: {
      type: Number,
      default: 0
    },
    grossProfit: {
      type: Number,
      default: 0
    },

    // Payment Structure
    paymentType: {
      type: String,
      enum: ['INSTANT', 'CREDIT'],
      required: [true, 'Payment type is required']
    },
    paymentMethod: {
      type: String,
      enum: ['ONLINE', 'CASH', 'CREDIT'],
      required: true
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0
    },
    advanceAdjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    dueAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    dueDate: {
      type: Date,
      default: null
    },
    onlineDetails: {
      utrNumber: { type: String, trim: true, default: '' },
      paymentStatus: { type: String, default: 'COMPLETED' }
    },
    offlineDetails: {
      receivedBy: { type: String, trim: true, default: '' },
      signatureData: { type: String, default: '' } // Base64 data URL
    },
    creditDetails: {
      paidNow: { type: Number, default: 0 },
      remainingDue: { type: Number, default: 0 },
      dueDate: { type: Date, default: null }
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

saleSchema.index({ customerId: 1, salesDate: -1 });
saleSchema.index({ 'items.categoryId': 1 });
saleSchema.index({ salesDate: -1 });
saleSchema.index({ paymentType: 1 });
saleSchema.index({ recordedBy: 1 });
saleSchema.index({ status: 1 });

const Sale = mongoose.model('Sale', saleSchema);

module.exports = Sale;
