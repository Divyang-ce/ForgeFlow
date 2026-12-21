const mongoose = require('mongoose');

const productionBatchSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      required: [true, 'Please provide batch number (e.g. BATCH-001)'],
      unique: true,
      uppercase: true,
      trim: true,
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required for production batch'],
    },

    rawMaterial: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RawMaterial',
      required: [
        true,
        'Raw material reference is required for production batch',
      ],
    },

    heatNumber: {
      type: String,
      uppercase: true,
      trim: true,
      default: '',
    },

    machine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Machine',
      required: [true, 'Machine reference is required for production batch'],
    },

    operator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [
        true,
        'Operator/User reference is required for production batch',
      ],
    },

    inputQuantity: {
      type: Number,
      required: [true, 'Please provide input quantity'],
      min: [0.001, 'Input quantity must be greater than 0'],
    },

    goodQuantity: {
      type: Number,
      default: 0,
      min: [0, 'Good quantity cannot be negative'],
    },

    rejectedQuantity: {
      type: Number,
      default: 0,
      min: [0, 'Rejected quantity cannot be negative'],
    },

    yieldPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    rejectionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    productionDate: {
      type: Date,
      default: Date.now,
    },

    status: {
      type: String,
      enum: {
        values: [
          'PLANNED',
          'IN_PROGRESS',
          'COMPLETED',
          'ON_HOLD',
          'CANCELLED',
        ],
        message: '{VALUE} is not a valid production batch status',
      },
      default: 'PLANNED',
      uppercase: true,
    },

    // Internal sequence bumped inside transactions to serialize concurrent
    // dispatch/rejection writes against the same batch.
    concurrencyLock: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);


// ==========================================
// VALIDATE QUANTITIES & CALCULATE PERCENTAGES
// ==========================================

productionBatchSchema.pre('save', function () {
  if (this.inputQuantity > 0) {
    const totalOutput =
      this.goodQuantity + this.rejectedQuantity;

    if (totalOutput > this.inputQuantity) {
      throw new Error(
        'Good quantity + rejected quantity cannot exceed input quantity'
      );
    }

    this.yieldPercentage = parseFloat(
      ((this.goodQuantity / this.inputQuantity) * 100).toFixed(2)
    );

    this.rejectionPercentage = parseFloat(
      ((this.rejectedQuantity / this.inputQuantity) * 100).toFixed(2)
    );
  } else {
    this.yieldPercentage = 0;
    this.rejectionPercentage = 0;
  }
});


// ==========================================
// INDEXES
// ==========================================

// batchNumber already has unique: true,
// so we DO NOT need:
// productionBatchSchema.index({ batchNumber: 1 });

productionBatchSchema.index({ product: 1 });
productionBatchSchema.index({ rawMaterial: 1 });
productionBatchSchema.index({ heatNumber: 1 });
productionBatchSchema.index({ machine: 1 });
productionBatchSchema.index({ operator: 1 });
productionBatchSchema.index({ productionDate: -1 });
productionBatchSchema.index({ status: 1 });


const ProductionBatch = mongoose.model(
  'ProductionBatch',
  productionBatchSchema
);

module.exports = ProductionBatch;