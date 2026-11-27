const mongoose = require('mongoose');

const rejectionSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionBatch',
      required: [true, 'Production batch reference is required for rejection record'],
    },
    quantity: {
      type: Number,
      required: [true, 'Please provide rejected quantity'],
      min: [1, 'Rejected quantity must be at least 1'],
    },
    reason: {
      type: String,
      required: [true, 'Please specify the reason for rejection (e.g. Dimension Out of Range, Crack, Flash)'],
      trim: true,
    },
    stage: {
      type: String,
      enum: {
        values: [
          'CUTTING',
          'HEATING',
          'FORGING',
          'TRIMMING',
          'HEAT_TREATMENT',
          'MACHINING',
          'INSPECTION',
          'OTHER',
        ],
        message: '{VALUE} is not a valid manufacturing stage',
      },
      default: 'FORGING',
      uppercase: true,
    },
    action: {
      type: String,
      enum: {
        values: ['REWORK', 'SCRAP', 'HOLD'],
        message: '{VALUE} is not a valid rejection action',
      },
      required: [true, 'Please specify action for rejected material (REWORK, SCRAP, HOLD)'],
      default: 'REWORK',
      uppercase: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User/Operator reporting rejection is required'],
    },
  },
  {
    timestamps: true,
  }
);

rejectionSchema.index({ batch: 1 });
rejectionSchema.index({ stage: 1 });
rejectionSchema.index({ action: 1 });
rejectionSchema.index({ reportedBy: 1 });

const Rejection = mongoose.model('Rejection', rejectionSchema);

module.exports = Rejection;

