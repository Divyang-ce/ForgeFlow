const mongoose = require('mongoose');

const machineSchema = new mongoose.Schema(
  {
    machineName: {
      type: String,
      required: [true, 'Please provide machine name'],
      trim: true,
      maxlength: [100, 'Machine name cannot exceed 100 characters'],
    },

    machineCode: {
      type: String,
      required: [true, 'Please provide machine code (e.g. FP-01)'],
      unique: true,
      uppercase: true,
      trim: true,
    },

    machineType: {
      type: String,
      required: [
        true,
        'Please provide machine type (e.g. Hydraulic Press, Hammer)',
      ],
      trim: true,
    },

    capacity: {
      type: String,
      trim: true,
      default: '',
    },

    location: {
      type: String,
      trim: true,
      default: 'Plant 1',
    },

    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'MAINTENANCE', 'BREAKDOWN', 'INACTIVE'],
        message: '{VALUE} is not a valid machine status',
      },
      default: 'ACTIVE',
      uppercase: true,
    },
  },
  {
    timestamps: true,
  }
);


// ==========================================
// INDEXES
// ==========================================

// machineCode already has unique: true,
// so we DO NOT need:
// machineSchema.index({ machineCode: 1 });

machineSchema.index({ status: 1 });


const Machine = mongoose.model('Machine', machineSchema);

module.exports = Machine;