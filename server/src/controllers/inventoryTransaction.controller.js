const mongoose = require('mongoose');

const InventoryTransaction = require('../models/inventoryTransaction.model');
const RawMaterial = require('../models/rawMaterial.model');
const { notifyLowStock } = require('../utils/notify');

// ============================================================
// Helper: Update Raw Material Status
// ============================================================
const updateMaterialStatus = (rawMaterial) => {
  if (rawMaterial.availableQuantity <= 0) {
    rawMaterial.availableQuantity = 0;
    rawMaterial.status = 'CONSUMED';
  } else if (
    rawMaterial.availableQuantity < rawMaterial.receivedQuantity
  ) {
    rawMaterial.status = 'PARTIALLY_USED';
  } else {
    rawMaterial.status = 'AVAILABLE';
  }
};

// ============================================================
// Helper: Validate ObjectId
// ============================================================
const isValidObjectId = (id) => {
  return mongoose.isValidObjectId(id);
};

// ============================================================
// Create Inventory Transaction
// ============================================================
const createTransaction = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const {
      material,
      transactionType,
      adjustmentType,
      quantity,
      referenceType,
      referenceId,
      date,
      remarks,
    } = req.body;

    // --------------------------------------------------------
    // Validate material
    // --------------------------------------------------------
    if (!material) {
      return res.status(400).json({
        success: false,
        message: 'Material is required',
      });
    }

    if (!isValidObjectId(material)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid material ID',
      });
    }

    // --------------------------------------------------------
    // Validate transaction type
    // --------------------------------------------------------
    if (
      typeof transactionType !== 'string' ||
      !transactionType.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Transaction type is required',
      });
    }

    const normalizedType = transactionType.trim().toUpperCase();

    const allowedTypes = [
      'RECEIVE',
      'ISSUE',
      'RETURN',
      'ADJUSTMENT',
    ];

    if (!allowedTypes.includes(normalizedType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid transaction type. Allowed types: ${allowedTypes.join(', ')}`,
      });
    }

    // --------------------------------------------------------
    // Validate adjustment type
    // --------------------------------------------------------
    let normalizedAdjustmentType;

    if (normalizedType === 'ADJUSTMENT') {
      if (
        typeof adjustmentType !== 'string' ||
        !adjustmentType.trim()
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Adjustment type is required: INCREASE or DECREASE',
        });
      }

      normalizedAdjustmentType = adjustmentType
        .trim()
        .toUpperCase();

      if (
        !['INCREASE', 'DECREASE'].includes(
          normalizedAdjustmentType
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Invalid adjustment type. Allowed values: INCREASE, DECREASE',
        });
      }
    }

    // --------------------------------------------------------
    // Validate quantity
    // --------------------------------------------------------
    if (
      quantity === undefined ||
      quantity === null ||
      quantity === ''
    ) {
      return res.status(400).json({
        success: false,
        message: 'Quantity is required',
      });
    }

    const transactionQuantity = Number(quantity);

    if (
      !Number.isFinite(transactionQuantity) ||
      transactionQuantity < 0.001
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Quantity must be a finite number greater than or equal to 0.001',
      });
    }

    // --------------------------------------------------------
    // Validate optional reference fields
    // --------------------------------------------------------
    if (
      referenceId &&
      !isValidObjectId(referenceId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reference ID',
      });
    }

    if (date !== undefined) {
      const parsedDate = new Date(date);

      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid transaction date',
        });
      }
    }

    // --------------------------------------------------------
    // Authenticated user
    // --------------------------------------------------------
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // --------------------------------------------------------
    // Execute stock change and ledger creation atomically
    // --------------------------------------------------------
    let createdTransactionId;

    await session.withTransaction(async () => {
      const rawMaterial = await RawMaterial.findById(material)
        .session(session);

      if (!rawMaterial) {
        const error = new Error('Raw material not found');
        error.statusCode = 404;
        throw error;
      }

      const currentStock = Number(
        rawMaterial.availableQuantity
      );

      const receivedQuantity = Number(
        rawMaterial.receivedQuantity
      );

      if (
        !Number.isFinite(currentStock) ||
        currentStock < 0 ||
        !Number.isFinite(receivedQuantity) ||
        receivedQuantity < 0
      ) {
        const error = new Error(
          'Raw material has invalid stock values'
        );
        error.statusCode = 400;
        throw error;
      }

      // ------------------------------------------------------
      // Calculate stock change
      // ------------------------------------------------------
      let stockChange = 0;
      let receivedQuantityChange = 0;

      switch (normalizedType) {
        case 'RECEIVE':
          stockChange = transactionQuantity;
          receivedQuantityChange = transactionQuantity;
          break;

        case 'ISSUE':
          stockChange = -transactionQuantity;
          break;

        case 'RETURN':
          stockChange = transactionQuantity;
          break;

        case 'ADJUSTMENT':
          stockChange =
            normalizedAdjustmentType === 'INCREASE'
              ? transactionQuantity
              : -transactionQuantity;
          break;

        default:
          throw new Error('Unsupported transaction type');
      }

      const newAvailableQuantity =
        currentStock + stockChange;

      if (newAvailableQuantity < 0) {
        const error = new Error(
          `Insufficient stock. Available quantity: ${currentStock}`
        );
        error.statusCode = 400;
        throw error;
      }

      // ------------------------------------------------------
      // Update stock
      // ------------------------------------------------------
      rawMaterial.availableQuantity = newAvailableQuantity;

      rawMaterial.receivedQuantity =
        receivedQuantity + receivedQuantityChange;

      updateMaterialStatus(rawMaterial);

      await rawMaterial.save({ session });

      // ------------------------------------------------------
      // Create inventory ledger entry
      // ------------------------------------------------------
      const [transaction] = await InventoryTransaction.create(
        [
          {
            material: rawMaterial._id,
            transactionType: normalizedType,

            ...(normalizedType === 'ADJUSTMENT'
              ? {
                  adjustmentType:
                    normalizedAdjustmentType,
                }
              : {}),

            quantity: transactionQuantity,
            referenceType,
            referenceId,
            performedBy: req.user._id,
            date: date || new Date(),
            remarks,
          },
        ],
        { session }
      );

      createdTransactionId = transaction._id;
    });

    // --------------------------------------------------------
    // Populate response after transaction commits
    // --------------------------------------------------------
    const populatedTransaction =
      await InventoryTransaction.findById(
        createdTransactionId
      )
        .populate(
          'material',
          'materialName materialCode grade heatNumber availableQuantity unit'
        )
        .populate('performedBy', 'name email role');

    // Alert store/production managers if this movement left the material low
    notifyLowStock(material);

    return res.status(201).json({
      success: true,
      message: 'Inventory transaction created successfully',
      transaction: populatedTransaction,
    });
  } catch (error) {
    console.error(
      'Create inventory transaction error:',
      error
    );

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(400).json({
      success: false,
      message: 'Failed to create inventory transaction',
      error: error.message,
    });
  } finally {
    await session.endSession();
  }
};

// ============================================================
// Get Transactions
// ============================================================
const getTransactions = async (req, res) => {
  try {
    const {
      material,
      transactionType,
      referenceType,
      performedBy,
    } = req.query;

    const filter = {};

    if (material) {
      if (!isValidObjectId(material)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid material ID',
        });
      }

      filter.material = material;
    }

    if (transactionType) {
      filter.transactionType =
        transactionType.toUpperCase();
    }

    if (referenceType) {
      filter.referenceType =
        referenceType.toUpperCase();
    }

    if (performedBy) {
      if (!isValidObjectId(performedBy)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid performedBy user ID',
        });
      }

      filter.performedBy = performedBy;
    }

    const transactions = await InventoryTransaction.find(filter)
      .populate(
        'material',
        'materialName materialCode grade heatNumber unit availableQuantity'
      )
      .populate('performedBy', 'name email role')
      .sort({ date: -1 });

    return res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch inventory transactions',
      error: error.message,
    });
  }
};

// ============================================================
// Get Single Transaction
// ============================================================
const getTransaction = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction ID',
      });
    }

    const transaction =
      await InventoryTransaction.findById(req.params.id)
        .populate('material')
        .populate('performedBy', 'name email role');

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Inventory transaction not found',
      });
    }

    return res.status(200).json({
      success: true,
      transaction,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch inventory transaction',
      error: error.message,
    });
  }
};

// ============================================================
// Get Stock Summary
// ============================================================
const getStockSummary = async (req, res) => {
  try {
    const summary = await RawMaterial.aggregate([
      {
        $group: {
          _id: '$grade',
          totalReceived: {
            $sum: '$receivedQuantity',
          },
          totalAvailable: {
            $sum: '$availableQuantity',
          },
          totalItems: {
            $sum: 1,
          },
        },
      },
      {
        $project: {
          grade: '$_id',
          totalReceived: 1,
          totalAvailable: 1,
          totalConsumed: {
            $subtract: [
              '$totalReceived',
              '$totalAvailable',
            ],
          },
          totalItems: 1,
          _id: 0,
        },
      },
      {
        $sort: {
          grade: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch stock summary',
      error: error.message,
    });
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  getTransaction,
  getTransactionById: getTransaction,
  getStockSummary,
};