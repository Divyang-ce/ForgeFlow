const Rejection = require('../models/rejection.model');
const ProductionBatch = require('../models/productionBatch.model');
const { notifyRoles } = require('../utils/notify');


// Create Rejection
const createRejection = async (req, res) => {
  try {
    const {
      batch,
      quantity,
      reason,
      stage,
      action,
      remarks,
    } = req.body;

    // Check batch
    const batchExists = await ProductionBatch.findById(batch);

    if (!batchExists) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    // Validate quantity
    if (
      typeof quantity !== 'number' ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Rejection quantity must be a positive number',
      });
    }

    /*
      Calculate existing rejection quantity for this batch.

      Example:

      Batch rejected quantity = 50

      Existing:
      Rejection A = 20
      Rejection B = 15

      Already recorded = 35

      New rejection = 20

      Total = 35 + 20 = 55 ❌
    */
    const previousRejections = await Rejection.aggregate([
      {
        $match: {
          batch: batchExists._id,
        },
      },
      {
        $group: {
          _id: null,
          totalRejected: {
            $sum: '$quantity',
          },
        },
      },
    ]);

    const alreadyRejected =
      previousRejections.length > 0
        ? previousRejections[0].totalRejected
        : 0;

    const remainingRejectionQuantity =
      batchExists.rejectedQuantity - alreadyRejected;

    // Check cumulative rejection quantity
    if (quantity > remainingRejectionQuantity) {
      return res.status(400).json({
        success: false,
        message: `Rejection quantity exceeds remaining rejected quantity. Remaining: ${remainingRejectionQuantity}`,
      });
    }

    // Create rejection
    const rejection = await Rejection.create({
      batch,
      quantity,
      reason,
      stage,
      action,
      remarks,

      // Always use logged-in user
      reportedBy: req.user._id,
    });

    const populatedRejection =
      await Rejection.findById(rejection._id)
        .populate('batch')
        .populate('reportedBy', 'name email role');

    notifyRoles(['QUALITY_MANAGER', 'PRODUCTION_MANAGER'], {
      type: 'QUALITY_ALERT',
      title: `Rejection recorded: ${populatedRejection?.batch?.batchNumber || 'batch'}`,
      message: `${rejection.quantity} unit(s) rejected. Reason: ${rejection.reason}`,
      link: '/rejections',
    });

    res.status(201).json({
      success: true,
      message: 'Rejection record created successfully',
      rejection: populatedRejection,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to create rejection',
      error: error.message,
    });
  }
};


// Get Rejections
const getRejections = async (req, res) => {
  try {
    const { batch, stage, action, reportedBy } = req.query;

    const filter = {};

    if (batch) filter.batch = batch;
    if (stage) filter.stage = stage.toUpperCase();
    if (action) filter.action = action.toUpperCase();
    if (reportedBy) filter.reportedBy = reportedBy;

    const rejections = await Rejection.find(filter)
      .populate({ path: 'batch', select: 'batchNumber product heatNumber inputQuantity goodQuantity rejectedQuantity status', populate: { path: 'product', select: 'name productCode materialGrade' } })
      .populate('reportedBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: rejections.length,
      rejections,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch rejections',
      error: error.message,
    });
  }
};


// Get Single Rejection
const getRejection = async (req, res) => {
  try {
    const rejection = await Rejection.findById(req.params.id)
      .populate('batch')
      .populate('reportedBy', 'name email role');

    if (!rejection) {
      return res.status(404).json({
        success: false,
        message: 'Rejection not found',
      });
    }

    res.status(200).json({
      success: true,
      rejection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch rejection',
      error: error.message,
    });
  }
};


// Update Rejection
const updateRejection = async (req, res) => {
  try {
    // Find existing rejection
    const existingRejection = await Rejection.findById(req.params.id);

    if (!existingRejection) {
      return res.status(404).json({
        success: false,
        message: 'Rejection not found',
      });
    }

    const {
      batch,
      quantity,
      reason,
      stage,
      action,
      remarks,
    } = req.body;

    // Use existing values when not being changed
    const newBatch = batch || existingRejection.batch;

    const newQuantity =
      quantity !== undefined
        ? quantity
        : existingRejection.quantity;

    // Validate quantity
    if (
      typeof newQuantity !== 'number' ||
      !Number.isFinite(newQuantity) ||
      newQuantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Rejection quantity must be a positive number',
      });
    }

    // Check batch
    const batchExists = await ProductionBatch.findById(newBatch);

    if (!batchExists) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    /*
      Exclude the current rejection from the calculation.

      Example:

      Batch rejected quantity = 50

      Rejection A = 20
      Rejection B = 15  <-- current

      Other rejections = 20

      New quantity = 30

      20 + 30 = 50 ✅
    */
    const previousRejections = await Rejection.aggregate([
      {
        $match: {
          batch: batchExists._id,
          _id: { $ne: existingRejection._id },
        },
      },
      {
        $group: {
          _id: null,
          totalRejected: {
            $sum: '$quantity',
          },
        },
      },
    ]);

    const alreadyRejected =
      previousRejections.length > 0
        ? previousRejections[0].totalRejected
        : 0;

    const remainingRejectionQuantity =
      batchExists.rejectedQuantity - alreadyRejected;

    // Check cumulative rejection quantity
    if (newQuantity > remainingRejectionQuantity) {
      return res.status(400).json({
        success: false,
        message: `Rejection quantity exceeds remaining rejected quantity. Remaining: ${remainingRejectionQuantity}`,
      });
    }

    // Update allowed fields
    existingRejection.batch = newBatch;
    existingRejection.quantity = newQuantity;

    if (reason !== undefined) {
      existingRejection.reason = reason;
    }

    if (stage !== undefined) {
      existingRejection.stage = stage.toUpperCase();
    }

    if (action !== undefined) {
      existingRejection.action = action.toUpperCase();
    }

    if (remarks !== undefined) {
      existingRejection.remarks = remarks;
    }

    // Do NOT allow reportedBy from request body
    // Keep original reporter for audit/history

    await existingRejection.save();

    const updatedRejection =
      await Rejection.findById(existingRejection._id)
        .populate('batch')
        .populate('reportedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: 'Rejection updated successfully',
      rejection: updatedRejection,
    });
  } catch (error) {
    const friendlyMessage =
      error.name === 'ValidationError'
        ? Object.values(error.errors)
            .map((item) => item.message)
            .join('. ')
        : null;

    res.status(400).json({
      success: false,
      message: friendlyMessage || 'Failed to update rejection',
      error: error.message,
    });
  }
};


// Delete Rejection
const deleteRejection = async (req, res) => {
  try {
    // Find rejection first
    const rejection = await Rejection.findById(req.params.id);

    if (!rejection) {
      return res.status(404).json({
        success: false,
        message: 'Rejection not found',
      });
    }

    // Find associated production batch
    const batch = await ProductionBatch.findById(rejection.batch);

    if (!batch) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete rejection because the associated production batch no longer exists',
      });
    }

    // ========================================================
    // PREVENT DELETE FOR COMPLETED/CANCELLED BATCH
    // ========================================================

    if (
      batch.status === 'COMPLETED' ||
      batch.status === 'CANCELLED'
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete rejection for a completed or cancelled production batch',
      });
    }

    // ========================================================
    // DELETE REJECTION
    // ========================================================

    await Rejection.findByIdAndDelete(rejection._id);

    return res.status(200).json({
      success: true,
      message: 'Rejection deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete rejection',
      error: error.message,
    });
  }
};

module.exports = {
  createRejection,
  getRejections,
  getRejection,
  getRejectionById: getRejection,
  updateRejection,
  deleteRejection,
};