const mongoose = require('mongoose');

const transportDetailsSchema = new mongoose.Schema(
  {
    vehicleNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    driverName: {
      type: String,
      trim: true,
      default: '',
    },
    driverPhone: {
      type: String,
      trim: true,
      default: '',
    },
    lrNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    transporterName: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const dispatchSchema = new mongoose.Schema(
  {
    dispatchNumber: {
      type: String,
      required: [true, 'Please provide dispatch number (e.g. DSP-2026-001)'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer reference is required for dispatch'],
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionBatch',
      required: [true, 'Production batch reference is required for dispatch'],
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required for dispatch'],
    },
    quantity: {
      type: Number,
      required: [true, 'Please provide dispatch quantity'],
      min: [1, 'Dispatch quantity must be at least 1'],
    },
    dispatchDate: {
      type: Date,
      default: Date.now,
    },
    transportDetails: {
      type: transportDetailsSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: {
        values: ['READY', 'DISPATCHED', 'DELIVERED', 'CANCELLED'],
        message: '{VALUE} is not a valid dispatch status',
      },
      default: 'READY',
      uppercase: true,
    },
  },
  {
    timestamps: true,
  }
);

// dispatchSchema.index({ dispatchNumber: 1 });
dispatchSchema.index({ customer: 1 });
dispatchSchema.index({ batch: 1 });
dispatchSchema.index({ product: 1 });
dispatchSchema.index({ status: 1 });
dispatchSchema.index({ dispatchDate: -1 });

const Dispatch = mongoose.model('Dispatch', dispatchSchema);

module.exports = Dispatch;

