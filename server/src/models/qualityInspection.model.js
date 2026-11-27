const mongoose = require('mongoose');

const qualityParameterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Parameter name is required (e.g. Hardness, Diameter)'],
      trim: true,
    },
    specification: {
      type: String,
      trim: true,
      default: '',
    },
    actualValue: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['PASS', 'FAIL'],
        message: '{VALUE} is not a valid parameter status',
      },
      default: 'PASS',
      uppercase: true,
    },
  },
  { _id: false }
);

const qualityInspectionSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionBatch',
      required: [true, 'Production batch reference is required for inspection'],
    },
    inspector: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Inspector/User reference is required for inspection'],
    },
    inspectionDate: {
      type: Date,
      default: Date.now,
    },
    parameters: {
      type: [qualityParameterSchema],
      default: [],
    },
    result: {
      type: String,
      enum: {
        values: ['PASS', 'FAIL', 'CONDITIONAL_PASS', 'HOLD'],
        message: '{VALUE} is not a valid inspection result',
      },
      required: [true, 'Inspection result is required'],
      default: 'PASS',
      uppercase: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

qualityInspectionSchema.index({ batch: 1 });
qualityInspectionSchema.index({ inspector: 1 });
qualityInspectionSchema.index({ result: 1 });
qualityInspectionSchema.index({ inspectionDate: -1 });

const QualityInspection = mongoose.model('QualityInspection', qualityInspectionSchema);

module.exports = QualityInspection;

