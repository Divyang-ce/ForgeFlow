const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide supplier company name'],
      trim: true,
      maxlength: [150, 'Supplier name cannot exceed 150 characters'],
    },

    code: {
      type: String,
      required: [true, 'Supplier code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      default: function () {
        return 'SUP-' + Math.floor(1000 + Math.random() * 9000);
      },
    },

    contactPerson: {
      type: String,
      trim: true,
      default: '',
    },

    phone: {
      type: String,
      trim: true,
      default: '',
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },

    address: {
      type: String,
      trim: true,
      default: '',
    },

    city: {
      type: String,
      trim: true,
      default: '',
    },

    state: {
      type: String,
      trim: true,
      default: 'Gujarat',
    },

    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },

    materials: {
      type: [String],
      default: [],
    },

    paymentTerms: {
      type: String,
      enum: ['Immediate', '15 Days', '30 Days', '45 Days', '60 Days'],
      default: '30 Days',
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

supplierSchema.index({ name: 1 });
supplierSchema.index({ gstNumber: 1 });

const Supplier = mongoose.model('Supplier', supplierSchema);

module.exports = Supplier;