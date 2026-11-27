
const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
    // ============================================================
    // Raw Material Reference
    // ============================================================
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RawMaterial',
      required: [
        true,
        'Raw material reference is required for inventory transaction',
      ],
    },

    // ============================================================
    // Transaction Type
    // ============================================================
    transactionType: {
      type: String,
      enum: {
        values: [
          'RECEIVE',
          'ISSUE',
          'RETURN',
          'ADJUSTMENT',
        ],
        message: '{VALUE} is not a valid transaction type',
      },
      required: [
        true,
        'Transaction type is required',
      ],
      uppercase: true,
      trim: true,
    },

    // ============================================================
    // Adjustment Type
    // Required only when transactionType = ADJUSTMENT
    // ============================================================
    adjustmentType: {
      type: String,
      enum: {
        values: [
          'INCREASE',
          'DECREASE',
        ],
        message:
          '{VALUE} is not a valid adjustment type',
      },
      uppercase: true,
      trim: true,
      required: function () {
        return this.transactionType === 'ADJUSTMENT';
      },
    },

    // ============================================================
    // Transaction Quantity
    // ============================================================
    quantity: {
      type: Number,
      required: [
        true,
        'Transaction quantity is required',
      ],
      min: [
        0.001,
        'Transaction quantity must be greater than 0',
      ],
    },

    // ============================================================
    // Reference Type
    // ============================================================
    referenceType: {
      type: String,
      enum: {
        values: [
          'PRODUCTION_BATCH',
          'PRODUCTION',
          'PURCHASE',
          'SUPPLIER_INWARD',
          'RETURN',
          'MANUAL',
          'OTHER',
        ],
        message:
          '{VALUE} is not a valid reference type',
      },
      uppercase: true,
      trim: true,
    },

    // ============================================================
    // Reference ID
    // ============================================================
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
    },

    // ============================================================
    // User Who Performed Transaction
    // ============================================================
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [
        true,
        'Performed by user is required',
      ],
    },

    // ============================================================
    // Transaction Date
    // ============================================================
    date: {
      type: Date,
      default: Date.now,
    },

    // ============================================================
    // Remarks
    // ============================================================
    remarks: {
      type: String,
      trim: true,
      maxlength: [
        500,
        'Remarks cannot exceed 500 characters',
      ],
    },
  },
  {
    timestamps: true,
  }
);

// ============================================================
// Validation
// ADJUSTMENT must have adjustmentType
// Other transaction types must not require it
// ============================================================
inventoryTransactionSchema.pre('validate', function () {
  if (
    this.transactionType === 'ADJUSTMENT' &&
    !this.adjustmentType
  ) {
    throw new Error(
      'Adjustment type is required for ADJUSTMENT transaction'
    );
  }

  if (
    this.transactionType !== 'ADJUSTMENT' &&
    this.adjustmentType
  ) {
    this.adjustmentType = undefined;
  }
});

// ============================================================
// Indexes
// ============================================================
inventoryTransactionSchema.index({
  material: 1,
  date: -1,
});

inventoryTransactionSchema.index({
  transactionType: 1,
  date: -1,
});

inventoryTransactionSchema.index({
  referenceType: 1,
  referenceId: 1,
});

// ============================================================
// Model
// ============================================================
const InventoryTransaction =
  mongoose.model(
    'InventoryTransaction',
    inventoryTransactionSchema
  );

module.exports = InventoryTransaction;

