const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide product name'],
      trim: true,
      maxlength: [150, 'Product name cannot exceed 150 characters'],
    },

    productCode: {
      type: String,
      required: [true, 'Please provide product code'],
      unique: true,
      uppercase: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    category: {
      type: String,
      trim: true,
      default: 'Forged Components',
    },

    price: {
      type: Number,
      default: 0,
      min: [0, 'Price cannot be negative'],
    },

    materialGrade: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },

    weight: {
      type: Number,
      required: [true, 'Please provide product weight'],
      min: [0.001, 'Product weight must be greater than 0'],
    },

    unit: {
      type: String,
      default: 'KG',
      trim: true,
      uppercase: true,
    },

    minimumStock: {
      type: Number,
      default: 0,
      min: [0, 'Minimum stock cannot be negative'],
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


// ==========================================
// INDEXES
// ==========================================

// productCode already has unique: true,
// so we DO NOT need:
// productSchema.index({ productCode: 1 });

productSchema.index({ materialGrade: 1 });


const Product = mongoose.model('Product', productSchema);

module.exports = Product;