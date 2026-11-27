const mongoose = require('mongoose');

const rawMaterialSchema = new mongoose.Schema(
  {
    // Material Information
    materialName: {
      type: String,
      required: [true, 'Please provide raw material name'],
      trim: true,
      maxlength: [100, 'Material name cannot exceed 100 characters'],
    },

    materialCode: {
      type: String,
      required: [true, 'Please provide material code'],
      uppercase: true,
      trim: true,
    },

    grade: {
      type: String,
      required: [true, 'Please provide material grade (e.g. EN8, EN19)'],
      uppercase: true,
      trim: true,
    },

    // Heat Number for Traceability
    heatNumber: {
      type: String,
      required: [true, 'Please provide supplier heat number'],
      uppercase: true,
      trim: true,
      unique: true,
    },

    // Supplier Reference
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: [true, 'Supplier reference is required for raw material'],
    },

    // Total Quantity Received
    receivedQuantity: {
      type: Number,
      required: [true, 'Please provide received quantity'],
      min: [0.001, 'Received quantity must be greater than 0'],
    },

    // Current Available Stock
    availableQuantity: {
      type: Number,
      required: [true, 'Please provide available quantity'],
      min: [0, 'Available quantity cannot be negative'],
    },

    // Minimum Stock Alert Threshold
    minStock: {
      type: Number,
      required: [true, 'Please provide minimum stock quantity'],
      min: [0, 'Minimum stock cannot be negative'],
      default: 500,
    },

    // Warehouse Location
    location: {
      type: String,
      trim: true,
      default: 'Main Warehouse',
      maxlength: [100, 'Location cannot exceed 100 characters'],
    },

    // Unit of Measurement
    unit: {
      type: String,
      default: 'KG',
      trim: true,
      uppercase: true,
    },

    // Material Received Date
    receivedDate: {
      type: Date,
      default: Date.now,
    },

    // Material Status
    status: {
      type: String,
      enum: {
        values: [
          'AVAILABLE',
          'PARTIALLY_USED',
          'CONSUMED',
          'HOLD',
          'REJECTED',
        ],
        message: '{VALUE} is not a valid raw material status',
      },
      default: 'AVAILABLE',
      uppercase: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
rawMaterialSchema.index({ materialCode: 1 });
rawMaterialSchema.index({ grade: 1 });
rawMaterialSchema.index({ supplier: 1 });
rawMaterialSchema.index({ status: 1 });
rawMaterialSchema.index({ location: 1 });

const RawMaterial = mongoose.model(
  'RawMaterial',
  rawMaterialSchema
);

module.exports = RawMaterial;