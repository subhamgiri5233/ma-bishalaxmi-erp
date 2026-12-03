const mongoose = require('mongoose');

const jewelleryBillItemSchema = new mongoose.Schema({
  ornamentType: {
    type: String,
    required: true,
    trim: true,
    default: 'Necklace'
  },
  metalType: {
    type: String,
    enum: ['GOLD', 'SILVER', 'PLATINUM', 'OTHER'],
    default: 'GOLD'
  },
  purity: {
    type: String,
    default: '22K (916 HALLMARK)'
  },
  hsnCode: {
    type: String,
    default: '7113'
  },
  hallmarkHUID: {
    type: String,
    trim: true,
    uppercase: true,
    default: ''
  },
  quantity: {
    type: Number,
    default: 1,
    min: 1
  },
  grossWeight: {
    type: Number,
    required: true,
    min: 0.001
  },
  stoneWeight: {
    type: Number,
    default: 0,
    min: 0
  },
  netWeight: {
    type: Number,
    required: true,
    min: 0.001
  },
  metalRatePerGram: {
    type: Number,
    required: true,
    min: 0
  },
  metalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  makingChargeType: {
    type: String,
    enum: ['PER_PIECE', 'PER_GRAM', 'PERCENTAGE', 'FLAT'],
    default: 'PER_PIECE'
  },
  makingChargeRate: {
    type: Number,
    default: 0,
    min: 0
  },
  makingChargeAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  stoneCharge: {
    type: Number,
    default: 0,
    min: 0
  },
  itemTotal: {
    type: Number,
    required: true,
    min: 0
  }
});

const oldGoldExchangeSchema = new mongoose.Schema({
  hasExchange: {
    type: Boolean,
    default: false
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  metalType: {
    type: String,
    enum: ['GOLD', 'SILVER'],
    default: 'GOLD'
  },
  grossWeight: {
    type: Number,
    default: 0,
    min: 0
  },
  meltingLossWeight: {
    type: Number,
    default: 0,
    min: 0
  },
  netWeight: {
    type: Number,
    default: 0,
    min: 0
  },
  purityPercentage: {
    type: Number,
    default: 85,
    min: 0,
    max: 100
  },
  ratePerGram: {
    type: Number,
    default: 0,
    min: 0
  },
  exchangeValue: {
    type: Number,
    default: 0,
    min: 0
  }
});

const jewelleryBillSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    billDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    billType: {
      type: String,
      enum: ['TAX_INVOICE', 'ESTIMATE_BILL', 'CASH_MEMO'],
      default: 'TAX_INVOICE'
    },
    // Customer Details
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true
    },
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Party',
      default: null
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
    village: {
      type: String,
      trim: true,
      default: ''
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    customerPan: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },
    customerAadhaar: {
      type: String,
      trim: true,
      default: ''
    },
    isWalkIn: {
      type: Boolean,
      default: false,
      index: true
    },
    // Itemized Jewellery Ornaments
    items: [jewelleryBillItemSchema],

    // Total Weights Summary
    totalGrossWeight: {
      type: Number,
      default: 0
    },
    totalStoneWeight: {
      type: Number,
      default: 0
    },
    totalNetGoldWeight: {
      type: Number,
      default: 0
    },
    totalNetSilverWeight: {
      type: Number,
      default: 0
    },

    // Total Charges
    totalMetalValue: {
      type: Number,
      required: true,
      default: 0
    },
    totalMakingCharges: {
      type: Number,
      default: 0
    },
    totalStoneCharges: {
      type: Number,
      default: 0
    },
    grossBillAmount: {
      type: Number,
      required: true,
      default: 0
    },

    // Old Gold / Silver Exchange
    oldGoldExchange: {
      type: oldGoldExchangeSchema,
      default: () => ({})
    },

    // Discounts & Taxes
    discountAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    taxRatePercentage: {
      type: Number,
      default: 3, // 1.5% CGST + 1.5% SGST standard in India for jewelry
      min: 0
    },
    cgstAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    sgstAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    totalTaxAmount: {
      type: Number,
      default: 0,
      min: 0
    },

    // Net Payable & Settlements
    finalBillAmount: {
      type: Number,
      required: true,
      min: 0
    },
    advanceAdjusted: {
      type: Number,
      default: 0,
      min: 0
    },
    instantPaidAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    remainingDueAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIAL', 'DUE'],
      default: 'PAID',
      index: true
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'ONLINE', 'UPI', 'CARD', 'BANK_TRANSFER', 'OLD_GOLD_EXCHANGE', 'MIXED'],
      default: 'CASH'
    },
    transactionRef: {
      type: String,
      trim: true,
      default: ''
    },
    dueDate: {
      type: Date,
      default: null
    },

    notes: {
      type: String,
      trim: true,
      default: ''
    },
    termsAccepted: {
      type: Boolean,
      default: true
    },
    status: {
      type: String,
      enum: ['COMPLETED', 'ESTIMATE', 'CANCELLED'],
      default: 'COMPLETED',
      index: true
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

jewelleryBillSchema.index({ billDate: -1 });
jewelleryBillSchema.index({ customerMobile: 1 });
jewelleryBillSchema.index({ paymentStatus: 1 });

module.exports = mongoose.model('JewelleryBill', jewelleryBillSchema);
