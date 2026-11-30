const mongoose = require('mongoose');

const jewelleryItemSchema = new mongoose.Schema(
  {
    itemCode: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Item name/description is required'],
      trim: true
    },
    category: {
      type: String,
      enum: [
        'NECKLACE',
        'CHAIN',
        'RING',
        'BANGLE',
        'EARRING',
        'BRACELET',
        'PAYEL',
        'NOSEPIN',
        'TIKLI_MATHAPATTI',
        'SHANKHA_POLA_FITTING',
        'PENDANT',
        'SILVER_UTENSIL',
        'OTHER'
      ],
      default: 'OTHER',
      index: true
    },
    metalType: {
      type: String,
      enum: ['GOLD', 'SILVER', 'PLATINUM', 'OTHER'],
      default: 'GOLD',
      index: true
    },
    purity: {
      type: String,
      enum: [
        '22K (916 HALLMARK)',
        '18K (750 HALLMARK)',
        '24K (PURE GOLD)',
        '14K',
        'SILVER 925',
        'TRADITIONAL SILVER',
        'OTHER'
      ],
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
    grossWeight: {
      type: Number,
      required: [true, 'Gross weight is required'],
      min: [0.001, 'Weight must be greater than zero']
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
    defaultMakingChargePerGram: {
      type: Number,
      default: 500,
      min: 0
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'SOLD', 'CUSTOM_ORDER', 'MELTED'],
      default: 'AVAILABLE',
      index: true
    },
    showcaseLocation: {
      type: String,
      default: 'Main Showcase Locker'
    },
    notes: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

jewelleryItemSchema.index({ status: 1, metalType: 1, category: 1 });

module.exports = mongoose.model('JewelleryItem', jewelleryItemSchema);
