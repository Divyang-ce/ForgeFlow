const QRCode = require('qrcode');

const {
  ProductionBatch,
  Product,
  RawMaterial,
  Machine,
  User,
  InventoryTransaction,
  QualityInspection,
  Rejection,
  Dispatch,
} = require('../models');
const { notifyRoles, notifyLowStock } = require('../utils/notify');

// @desc    Create Production Batch
// @route   POST /api/production-batches
// @access  Private (ADMIN, PRODUCTION_MANAGER)
// @desc    Create Production Batch
// @route   POST /api/production-batches
// @access  Private (ADMIN, PRODUCTION_MANAGER)

const createProductionBatch = async (req, res) => {
  const mongoose = require('mongoose');
  const session = await mongoose.startSession();

  try {
    const {
      batchNumber,
      product,
      rawMaterial,
      heatNumber,
      machine,
      operator,
      inputQuantity,
      goodQuantity,
      rejectedQuantity,
      productionDate,
      status,
      remarks,
    } = req.body;

    // --------------------------------------------------------
    // 1. Validate required fields
    // --------------------------------------------------------
    if (
      typeof batchNumber !== 'string' ||
      !batchNumber.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Batch number is required',
      });
    }

    if (
      !product ||
      !rawMaterial ||
      !machine ||
      !operator
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Product, raw material, machine, and operator are required',
      });
    }

    const objectIds = [
      { name: 'Product', value: product },
      { name: 'Raw material', value: rawMaterial },
      { name: 'Machine', value: machine },
      { name: 'Operator', value: operator },
    ];

    for (const item of objectIds) {
      if (!mongoose.isValidObjectId(item.value)) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${item.name.toLowerCase()} ID`,
        });
      }
    }

    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // --------------------------------------------------------
    // 2. Validate quantities
    // --------------------------------------------------------
    if (
      typeof inputQuantity !== 'number' ||
      !Number.isFinite(inputQuantity) ||
      inputQuantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Input quantity must be a finite number greater than 0',
      });
    }

    if (
      goodQuantity !== undefined &&
      (
        typeof goodQuantity !== 'number' ||
        !Number.isFinite(goodQuantity) ||
        goodQuantity < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Good quantity must be a finite number greater than or equal to 0',
      });
    }

    if (
      rejectedQuantity !== undefined &&
      (
        typeof rejectedQuantity !== 'number' ||
        !Number.isFinite(rejectedQuantity) ||
        rejectedQuantity < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Rejected quantity must be a finite number greater than or equal to 0',
      });
    }

    const finalGoodQuantity = goodQuantity ?? 0;
    const finalRejectedQuantity = rejectedQuantity ?? 0;

    if (
      finalGoodQuantity + finalRejectedQuantity >
      inputQuantity
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Good quantity + rejected quantity cannot exceed input quantity',
      });
    }

    // --------------------------------------------------------
    // 3. Validate status
    // --------------------------------------------------------
    const allowedStatuses = [
      'PLANNED',
      'IN_PROGRESS',
      'COMPLETED',
      'ON_HOLD',
    ];

    const initialStatus = status
      ? String(status).trim().toUpperCase()
      : 'IN_PROGRESS';

    if (!allowedStatuses.includes(initialStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid initial status. Allowed values: ${allowedStatuses.join(', ')}`,
      });
    }

    // --------------------------------------------------------
    // 4. Validate production date
    // --------------------------------------------------------
    const parsedProductionDate = productionDate
      ? new Date(productionDate)
      : new Date();

    if (
      Number.isNaN(parsedProductionDate.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid production date',
      });
    }

    // --------------------------------------------------------
    // 5. Execute all database changes atomically
    // --------------------------------------------------------
    let createdBatchId;

    await session.withTransaction(async () => {
      // Check duplicate batch number inside transaction
      const existing = await ProductionBatch.findOne({
        batchNumber: batchNumber.trim().toUpperCase(),
      }).session(session);

      if (existing) {
        const error = new Error(
          `Batch number '${batchNumber}' already exists`
        );
        error.statusCode = 400;
        throw error;
      }

      // Find related records
      const [
        productExists,
        material,
        machineExists,
        operatorExists,
      ] = await Promise.all([
        Product.findById(product).session(session),
        RawMaterial.findById(rawMaterial).session(session),
        Machine.findById(machine).session(session),
        User.findById(operator).session(session),
      ]);

      if (!productExists) {
        const error = new Error('Product not found');
        error.statusCode = 404;
        throw error;
      }

      if (!material) {
        const error = new Error('Raw material not found');
        error.statusCode = 404;
        throw error;
      }

      if (!machineExists) {
        const error = new Error('Machine not found');
        error.statusCode = 404;
        throw error;
      }

      if (machineExists.status !== 'ACTIVE') {
        const error = new Error(
          `Machine is currently ${machineExists.status}`
        );
        error.statusCode = 400;
        throw error;
      }

      if (!operatorExists) {
        const error = new Error('Operator not found');
        error.statusCode = 404;
        throw error;
      }

      if (operatorExists.isActive === false) {
        const error = new Error('Operator is inactive');
        error.statusCode = 400;
        throw error;
      }

      // ------------------------------------------------------
      // 6. Check available raw material stock
      // ------------------------------------------------------
      const currentStock = Number(
        material.availableQuantity
      );

      if (
        !Number.isFinite(currentStock) ||
        currentStock < 0
      ) {
        const error = new Error(
          'Raw material has invalid available stock'
        );
        error.statusCode = 400;
        throw error;
      }

      if (currentStock < inputQuantity) {
        const error = new Error(
          `Insufficient raw material stock. Available: ${currentStock} ${material.unit}`
        );
        error.statusCode = 400;
        throw error;
      }

      // ------------------------------------------------------
      // 7. Create production batch
      // ------------------------------------------------------
      const batch = new ProductionBatch({
        batchNumber: batchNumber.trim().toUpperCase(),
        product: productExists._id,
        rawMaterial: material._id,

        heatNumber: heatNumber
          ? heatNumber.trim().toUpperCase()
          : material.heatNumber,

        machine: machineExists._id,
        operator: operatorExists._id,

        inputQuantity,
        goodQuantity: finalGoodQuantity,
        rejectedQuantity: finalRejectedQuantity,

        productionDate: parsedProductionDate,
        status: initialStatus,
      });

      await batch.save({ session });

      // ------------------------------------------------------
      // 8. Deduct raw material stock
      // ------------------------------------------------------
      material.availableQuantity =
        currentStock - inputQuantity;

      if (material.availableQuantity <= 0) {
        material.availableQuantity = 0;
        material.status = 'CONSUMED';
      } else if (
        material.availableQuantity <
        material.receivedQuantity
      ) {
        material.status = 'PARTIALLY_USED';
      } else {
        material.status = 'AVAILABLE';
      }

      await material.save({ session });

      // ------------------------------------------------------
      // 9. Create inventory ledger entry
      // ------------------------------------------------------
      await InventoryTransaction.create(
        [
          {
            material: material._id,
            transactionType: 'ISSUE',
            quantity: inputQuantity,

            // Must match inventoryTransaction.model.js enum
            referenceType: 'PRODUCTION_BATCH',
            referenceId: batch._id,

            performedBy: req.user._id,
            date: parsedProductionDate,

            remarks:
              remarks ||
              `Issued for ${batch.batchNumber} (${batch.heatNumber})`,
          },
        ],
        { session }
      );

      createdBatchId = batch._id;
    });

    // --------------------------------------------------------
    // 10. Return populated batch after transaction commits
    // --------------------------------------------------------
    const populatedBatch =
      await ProductionBatch.findById(createdBatchId)
        .populate('product')
        .populate('rawMaterial')
        .populate('machine')
        .populate('operator', 'name email role');

    // Notifications (fire-and-forget, never block the response)
    notifyLowStock(rawMaterial);
    notifyRoles(['PRODUCTION_MANAGER'], {
      type: 'PRODUCTION_ALERT',
      title: `Batch created: ${populatedBatch?.batchNumber || batchNumber}`,
      message: `New production batch with ${inputQuantity} kg input has been created.`,
      link: '/production',
    });

    return res.status(201).json({
      success: true,
      message: 'Production batch created successfully',
      batch: populatedBatch,
    });
  } catch (error) {
    console.error(
      'Create production batch error:',
      error
    );

    return res.status(error.statusCode || 400).json({
      success: false,
      message: 'Failed to create production batch',
      error: error.message,
    });
  } finally {
    await session.endSession();
  }
};

// @desc    Get Production Batches
// @route   GET /api/production-batches
// @access  Private
const getProductionBatches = async (req, res) => {
  try {
    const {
      status,
      product,
      rawMaterial,
      heatNumber,
      machine,
      operator,
      search,
    } = req.query;

    const filter = {};

    if (status) {
      filter.status = status.toUpperCase();
    }

    if (product) {
      filter.product = product;
    }

    if (rawMaterial) {
      filter.rawMaterial = rawMaterial;
    }

    if (heatNumber) {
      filter.heatNumber = {
        $regex: heatNumber,
        $options: 'i',
      };
    }

    if (machine) {
      filter.machine = machine;
    }

    if (operator) {
      filter.operator = operator;
    }

    if (search) {
      filter.$or = [
        {
          batchNumber: {
            $regex: search,
            $options: 'i',
          },
        },
        {
          heatNumber: {
            $regex: search,
            $options: 'i',
          },
        },
      ];
    }

    const batches = await ProductionBatch.find(filter)
      .populate(
        'product',
        'name productCode materialGrade weight unit'
      )
      .populate(
        'rawMaterial',
        'materialName materialCode grade heatNumber'
      )
      .populate(
        'machine',
        'machineName machineCode machineType status'
      )
      .populate('operator', 'name email role')
      .sort({ productionDate: -1 });

    return res.status(200).json({
      success: true,
      count: batches.length,
      batches,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch production batches',
      error: error.message,
    });
  }
};

// @desc    Get Single Batch with Inspections, Rejections & Dispatches
// @route   GET /api/production-batches/:id
// @access  Private
const getProductionBatch = async (req, res) => {
  try {
    const batch = await ProductionBatch.findById(req.params.id)
      .populate('product')
      .populate({
        path: 'rawMaterial',
        populate: {
          path: 'supplier',
        },
      })
      .populate('machine')
      .populate('operator', 'name email role');

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    const inspections = await QualityInspection.find({
      batch: batch._id,
    }).populate('inspector', 'name email');

    const rejections = await Rejection.find({
      batch: batch._id,
    }).populate('reportedBy', 'name email');

    const dispatches = await Dispatch.find({
      batch: batch._id,
    }).populate('customer', 'name contactPerson');

    return res.status(200).json({
      success: true,
      batch: {
        ...batch.toObject(),
        inspections,
        rejections,
        dispatches,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch production batch',
      error: error.message,
    });
  }
};

// @desc    Update Production Batch
// @route   PUT /api/production-batches/:id
// @access  Private (ADMIN, PRODUCTION_MANAGER)
const updateProductionBatch = async (req, res) => {
  try {
    const batch = await ProductionBatch.findById(req.params.id);

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    // ========================================================
    // INPUT QUANTITY CANNOT BE CHANGED
    // ========================================================

    if (req.body.inputQuantity !== undefined) {
      return res.status(400).json({
        success: false,
        message:
          'Input quantity cannot be changed after production batch creation',
      });
    }

    const {
      goodQuantity,
      rejectedQuantity,
      status,
      machine,
      operator,
      productionDate,
    } = req.body;

    // ========================================================
    // GOOD QUANTITY VALIDATION
    // ========================================================

    if (goodQuantity !== undefined) {
      if (
        typeof goodQuantity !== 'number' ||
        !Number.isFinite(goodQuantity)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Good quantity must be a valid number',
        });
      }

      if (goodQuantity < 0) {
        return res.status(400).json({
          success: false,
          message: 'Good quantity cannot be negative',
        });
      }

      batch.goodQuantity = goodQuantity;
    }

    // ========================================================
    // REJECTED QUANTITY VALIDATION
    // ========================================================

    if (rejectedQuantity !== undefined) {
      if (
        typeof rejectedQuantity !== 'number' ||
        !Number.isFinite(rejectedQuantity)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Rejected quantity must be a valid number',
        });
      }

      if (rejectedQuantity < 0) {
        return res.status(400).json({
          success: false,
          message: 'Rejected quantity cannot be negative',
        });
      }

      batch.rejectedQuantity = rejectedQuantity;
    }

    // ========================================================
    // TOTAL OUTPUT VALIDATION
    // ========================================================

    const totalOutput =
      Number(batch.goodQuantity) +
      Number(batch.rejectedQuantity);

    if (totalOutput > Number(batch.inputQuantity)) {
      return res.status(400).json({
        success: false,
        message:
          'Good quantity + rejected quantity cannot exceed input quantity',
      });
    }

    // ========================================================
    // STATUS VALIDATION
    // ========================================================

    if (status !== undefined) {
      if (typeof status !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Status must be a string',
        });
      }

      const allowedStatuses = [
        'PLANNED',
        'IN_PROGRESS',
        'COMPLETED',
        'ON_HOLD',

      ];

      const normalizedStatus = status.toUpperCase();

      if (!allowedStatuses.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Allowed values: ${allowedStatuses.join(
            ', '
          )}`,
        });
      }

      batch.status = normalizedStatus;
    }

    // ========================================================
    // MACHINE VALIDATION
    // ========================================================

    if (machine !== undefined) {
      const machineExists = await Machine.findById(machine);

      if (!machineExists) {
        return res.status(404).json({
          success: false,
          message: 'Machine not found',
        });
      }

      if (machineExists.status !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          message: `Machine is currently ${machineExists.status}`,
        });
      }

      batch.machine = machine;
    }

    // ========================================================
    // OPERATOR VALIDATION
    // ========================================================

    if (operator !== undefined) {
      const operatorExists = await User.findById(operator);

      if (!operatorExists) {
        return res.status(404).json({
          success: false,
          message: 'Operator not found',
        });
      }

      if (operatorExists.isActive === false) {
        return res.status(400).json({
          success: false,
          message: 'Operator is inactive',
        });
      }

      batch.operator = operator;
    }

    // ========================================================
    // PRODUCTION DATE VALIDATION
    // ========================================================

    if (productionDate !== undefined) {
      const parsedDate = new Date(productionDate);

      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid production date',
        });
      }

      batch.productionDate = parsedDate;
    }

    // ========================================================
    // SAVE
    // ========================================================
    // Model pre-save hook automatically recalculates:
    // yieldPercentage
    // rejectionPercentage

    await batch.save();

    const updatedBatch = await ProductionBatch.findById(batch._id)
      .populate('product')
      .populate('rawMaterial')
      .populate('machine')
      .populate('operator', 'name email role');

    return res.status(200).json({
      success: true,
      message: 'Production batch updated successfully',
      batch: updatedBatch,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: 'Failed to update production batch',
      error: error.message,
    });
  }
};

// @desc    Cancel Production Batch and Restore Raw Material Stock
// @route   PATCH /api/production-batches/:id/cancel
// @access  Private (ADMIN, PRODUCTION_MANAGER)

const cancelProductionBatch = async (req, res) => {
  const mongoose = require('mongoose');
  const session = await mongoose.startSession();

  try {
    const batchId = req.params.id;

    if (!mongoose.isValidObjectId(batchId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid production batch ID',
      });
    }

    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    let cancelledBatchId;

    await session.withTransaction(async () => {
      // 1. Find batch
      const batch = await ProductionBatch.findById(batchId)
        .session(session);

      if (!batch) {
        const error = new Error(
          'Production batch not found'
        );
        error.statusCode = 404;
        throw error;
      }

      // 2. Prevent duplicate cancellation
      if (batch.status === 'CANCELLED') {
        const error = new Error(
          'Production batch is already cancelled'
        );
        error.statusCode = 400;
        throw error;
      }

      // 3. Prevent cancellation if dispatch exists
      const dispatchExists = await Dispatch.exists({
        batch: batch._id,
      }).session(session);

      if (dispatchExists) {
        const error = new Error(
          'Cannot cancel a production batch with dispatch records'
        );
        error.statusCode = 400;
        throw error;
      }

      // 4. Find the original material ISSUE transaction
      const issueTransaction =
        await InventoryTransaction.findOne({
          referenceId: batch._id,
          referenceType: 'PRODUCTION_BATCH',
          transactionType: 'ISSUE',
          material: batch.rawMaterial,
          quantity: batch.inputQuantity,
        }).session(session);

      if (!issueTransaction) {
        const error = new Error(
          'Original inventory ISSUE transaction not found. Cancellation cannot safely restore stock.'
        );
        error.statusCode = 400;
        throw error;
      }

      // 5. Prevent duplicate reversal
      const existingReturn =
        await InventoryTransaction.findOne({
          referenceId: batch._id,
          referenceType: 'PRODUCTION_BATCH',
          transactionType: 'RETURN',
          remarks: {
            $regex: '^Cancellation reversal:',
          },
        }).session(session);

      if (existingReturn) {
        const error = new Error(
          'Stock reversal already exists for this batch'
        );
        error.statusCode = 400;
        throw error;
      }

      // 6. Restore raw material stock
      const material = await RawMaterial.findById(
        batch.rawMaterial
      ).session(session);

      if (!material) {
        const error = new Error(
          'Raw material associated with batch was not found'
        );
        error.statusCode = 404;
        throw error;
      }

      const currentStock = Number(
        material.availableQuantity
      );

      if (
        !Number.isFinite(currentStock) ||
        currentStock < 0
      ) {
        const error = new Error(
          'Raw material has invalid stock values'
        );
        error.statusCode = 400;
        throw error;
      }

      material.availableQuantity =
        currentStock + batch.inputQuantity;

      if (material.availableQuantity <= 0) {
        material.status = 'CONSUMED';
      } else if (
        material.availableQuantity <
        material.receivedQuantity
      ) {
        material.status = 'PARTIALLY_USED';
      } else {
        material.status = 'AVAILABLE';
      }

      await material.save({ session });

      // 7. Record stock reversal in inventory ledger
      await InventoryTransaction.create(
        [
          {
            material: material._id,
            transactionType: 'RETURN',
            quantity: batch.inputQuantity,
            referenceType: 'PRODUCTION_BATCH',
            referenceId: batch._id,
            performedBy: req.user._id,
            date: new Date(),
            remarks:
              `Cancellation reversal: ${batch.batchNumber}`,
          },
        ],
        { session }
      );

      // 8. Cancel batch
      batch.status = 'CANCELLED';

      await batch.save({ session });

      cancelledBatchId = batch._id;
    });

    const cancelledBatch =
      await ProductionBatch.findById(cancelledBatchId)
        .populate('product')
        .populate('rawMaterial')
        .populate('machine')
        .populate('operator', 'name email role');

    return res.status(200).json({
      success: true,
      message:
        'Production batch cancelled and raw material stock restored successfully',
      batch: cancelledBatch,
    });
  } catch (error) {
    console.error(
      'Cancel production batch error:',
      error
    );

    return res.status(error.statusCode || 500).json({
      success: false,
      message: 'Failed to cancel production batch',
      error: error.message,
    });
  } finally {
    await session.endSession();
  }
};

// @desc    Delete Production Batch
// @route   DELETE /api/production-batches/:id
// @access  Private (ADMIN)
const deleteProductionBatch = async (req, res) => {
  const mongoose = require('mongoose');
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Find batch first
      const batch = await ProductionBatch.findById(req.params.id).session(session);

      if (!batch) {
        const error = new Error('Production batch not found');
        error.statusCode = 404;
        throw error;
      }

      // Check linked quality inspections
      const inspectionExists = await QualityInspection.exists({
        batch: batch._id,
      }).session(session);

      if (inspectionExists) {
        const error = new Error(
          'Cannot delete production batch because quality inspection records exist'
        );
        error.statusCode = 400;
        throw error;
      }

      // Check linked rejections
      const rejectionExists = await Rejection.exists({
        batch: batch._id,
      }).session(session);

      if (rejectionExists) {
        const error = new Error(
          'Cannot delete production batch because rejection records exist'
        );
        error.statusCode = 400;
        throw error;
      }

      // Check linked dispatches
      const dispatchExists = await Dispatch.exists({
        batch: batch._id,
      }).session(session);

      if (dispatchExists) {
        const error = new Error(
          'Cannot delete production batch because dispatch records exist'
        );
        error.statusCode = 400;
        throw error;
      }

      // Only allow deleting PLANNED or CANCELLED batches with no recorded output.
      // (Every batch has inputQuantity > 0, so checking inputQuantity would block all deletions.)
      if (
        (batch.status !== 'PLANNED' && batch.status !== 'CANCELLED') ||
        Number(batch.goodQuantity) > 0 ||
        Number(batch.rejectedQuantity) > 0
      ) {
        const error = new Error(
          'Cannot delete a production batch after production has started. Cancel the batch or clear recorded outputs first.'
        );
        error.statusCode = 400;
        throw error;
      }

      // If raw material stock was issued and not yet reversed (e.g. deleting a PLANNED batch),
      // restore it atomically before deleting the batch.
      const issueTransaction = await InventoryTransaction.findOne({
        referenceId: batch._id,
        referenceType: 'PRODUCTION_BATCH',
        transactionType: 'ISSUE',
        material: batch.rawMaterial,
      }).session(session);

      const existingReturn = await InventoryTransaction.findOne({
        referenceId: batch._id,
        referenceType: 'PRODUCTION_BATCH',
        transactionType: 'RETURN',
      }).session(session);

      if (issueTransaction && !existingReturn) {
        const material = await RawMaterial.findById(batch.rawMaterial).session(session);
        if (material) {
          const restoredStock =
            Number(material.availableQuantity || 0) + Number(batch.inputQuantity || 0);
          material.availableQuantity = restoredStock;

          if (restoredStock <= 0) {
            material.status = 'CONSUMED';
          } else if (restoredStock < Number(material.receivedQuantity || 0)) {
            material.status = 'PARTIALLY_USED';
          } else {
            material.status = 'AVAILABLE';
          }

          await material.save({ session });

          await InventoryTransaction.create(
            [
              {
                material: material._id,
                transactionType: 'RETURN',
                quantity: batch.inputQuantity,
                referenceType: 'PRODUCTION_BATCH',
                referenceId: batch._id,
                performedBy: req.user._id,
                date: new Date(),
                remarks: `Deletion reversal: ${batch.batchNumber}`,
              },
            ],
            { session }
          );
        }
      }

      await ProductionBatch.findByIdAndDelete(batch._id).session(session);
    });

    return res.status(200).json({
      success: true,
      message: 'Production batch deleted successfully',
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Failed to delete production batch',
      error: error.message,
    });
  } finally {
    await session.endSession();
  }
};

// @desc    Generate QR Code for Batch
// @route   GET /api/production-batches/:id/qrcode
// @access  Private
const getBatchQRCode = async (req, res) => {
  try {
    const batch = await ProductionBatch.findById(req.params.id)
      .populate(
        'product',
        'name productCode materialGrade'
      )
      .populate(
        'rawMaterial',
        'materialName heatNumber'
      )
      .populate(
        'machine',
        'machineName machineCode'
      )
      .populate(
        'operator',
        'name'
      );

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    const qrPayload = {
      app: 'ForgeFlow',
      batchNumber: batch.batchNumber,
      product: batch.product?.name || 'N/A',
      productCode: batch.product?.productCode || 'N/A',
      heatNumber: batch.heatNumber,
      inputQuantity: batch.inputQuantity,
      goodQuantity: batch.goodQuantity,
      yieldPercentage: batch.yieldPercentage,
      status: batch.status,
      traceabilityUrl: `/api/traceability/batch/${batch.batchNumber}`,
    };

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify(qrPayload),
      {
        errorCorrectionLevel: 'H',
        margin: 2,
        width: 320,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      }
    );

    return res.status(200).json({
      success: true,
      batchNumber: batch.batchNumber,
      qrDataUrl,
      qrPayload,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to generate QR code',
      error: error.message,
    });
  }
};

module.exports = {
  createProductionBatch,
  getProductionBatches,
  getProductionBatch,
  getProductionBatchById: getProductionBatch,
  updateProductionBatch,
  cancelProductionBatch,
  deleteProductionBatch,
  getBatchQRCode,
};