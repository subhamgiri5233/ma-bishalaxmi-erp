const mongoose = require('mongoose');

const partySchema = new mongoose.Schema(
  {
    partyId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    name: {
      type: String,
      required: [true, 'Party name is required'],
      trim: true,
      maxlength: [120, 'Name cannot exceed 120 characters']
    },
    primaryMobile: {
      type: String,
      required: [true, 'Primary mobile number is required'],
      trim: true,
      index: true
    },
    altMobile: {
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
    referenceInfo: {
      type: String,
      trim: true,
      default: ''
    },
    // Explicit cross-business linked account references
    linkedAccounts: {
      enterpriseCustomerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Customer',
        default: null
      },
      riceFarmerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Farmer',
        default: null
      },
      riceBuyerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PaddyBuyer',
        default: null
      }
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
    createdDate: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

partySchema.index({ name: 1 });
partySchema.index({ primaryMobile: 1 });

const Party = mongoose.model('Party', partySchema);

module.exports = Party;
