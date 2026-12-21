const mongoose = require('mongoose');
const Rejection = require('../models/rejection.model');
const ProductionBatch = require('../models/productionBatch.model');
const { notifyRoles } = require('../utils/notify');


// Create Rejection (serialized per batch via transaction + batch lock)
const createRejection = async (req, res) => {
  const {
    batch,
    quantity,
    reason,
    stage,
    action,
    remarks,
  } = req.body;

  // Validate quantity upfront
  if (
    typeof quantity !== 'number' ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Rejection quantity must be a positive number (KG)',
    });
  }

  const session = await mongoose.startSession();
  let createdId = null;

  try {
    await session.withTransaction(async () => {
      // Atomically lock the parent batch document so concurrent rejections serialize
      const batchExists = await ProductionBatch.findByIdAndUpdate(
        batch,
        { $inc: { concurrencyLock: 1 } },
        { new: true, session }
      );

      if (!batchExists) {
        const err = new Error('Production batch not found');
        err.statusCode = 404;
        throw err;
      }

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
      ]).session(session);

      const alreadyRejected =
        previousRejections.length > 0
          ? previousRejections[0].totalRejected
          : 0;

      const remainingRejectionQuantity =
        Number(batchExists.rejectedQuantity || 0) - alreadyRejected;

      if (quantity > remainingRejectionQuantity) {
        const err = new Error(
          `Rejection quantity exceeds remaining rejected quantity. Remaining: ${remainingRejectionQuantity} KG`
        );
        err.statusCode = 400;
        throw err;
      }

      // Create rejection (always attribute to logged-in user)
      const [rejection] = await Rejection.create(
        [
          {
            batch,
            quantity,
            reason,
            stage,
            action,
            remarks,
            reportedBy: req.user._id,
          },
        ],
        { session }
      );

      createdId = rejection._id;
    });

    const populatedRejection = await Rejection.findById(createdId)
      .populate('batch')
      .populate('reportedBy', 'name email role');

    notifyRoles(['QUALITY_MANAGER', 'PRODUCTION_MANAGER'], {
      type: 'QUALITY_ALERT',
      title: `Rejection recorded: ${populatedRejection?.batch?.batchNumber || 'batch'}`,
      message: `${populatedRejection.quantity} KG rejected. Reason: ${populatedRejection.reason}`,
      link: '/rejections',
    });

    return res.status(201).json({
      success: true,
      message: 'Rejection record created successfully',
      rejection: populatedRejection,
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.statusCode ? error.message : 'Failed to create rejection',
      error: error.message,
    });
  } finally {
    await session.endSession();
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
      .populate({
        path: 'batch',
        select: 'batchNumber product heatNumber inputQuantity goodQuantity rejectedQuantity status',
        populate: { path: 'product', select: 'name productCode materialGrade' },
      })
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


// Update Rejection (serialized per batch via transaction + batch lock)
const updateRejection = async (req, res) => {
  const {
    batch,
    quantity,
    reason,
    stage,
    action,
    remarks,
  } = req.body;

  const session = await mongoose.startSession();
  let updatedId = null;

  try {
    await session.withTransaction(async () => {
      const existingRejection = await Rejection.findById(req.params.id).session(session);

      if (!existingRejection) {
        const err = new Error('Rejection not found');
        err.statusCode = 404;
        throw err;
      }

      const newBatch = batch || existingRejection.batch;
      const newQuantity =
        quantity !== undefined ? quantity : existingRejection.quantity;

      if (
        typeof newQuantity !== 'number' ||
        !Number.isFinite(newQuantity) ||
        newQuantity <= 0
      ) {
        const err = new Error('Rejection quantity must be a positive number (KG)');
        err.statusCode = 400;
        throw err;
      }

      // Atomically lock target batch document
      const batchExists = await ProductionBatch.findByIdAndUpdate(
        newBatch,
        { $inc: { concurrencyLock: 1 } },
        { new: true, session }
      );

      if (!batchExists) {
        const err = new Error('Production batch not found');
        err.statusCode = 404;
        throw err;
      }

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
      ]).session(session);

      const alreadyRejected =
        previousRejections.length > 0
          ? previousRejections[0].totalRejected
          : 0;

      const remainingRejectionQuantity =
        Number(batchExists.rejectedQuantity || 0) - alreadyRejected;

      if (newQuantity > remainingRejectionQuantity) {
        const err = new Error(
          `Rejection quantity exceeds remaining rejected quantity. Remaining: ${remainingRejectionQuantity} KG`
        );
        err.statusCode = 400;
        throw err;
      }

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

      await existingRejection.save({ session });
      updatedId = existingRejection._id;
    });

    const updatedRejection = await Rejection.findById(updatedId)
      .populate('batch')
      .populate('reportedBy', 'name email role');

    return res.status(200).json({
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
        : error.statusCode
        ? error.message
        : null;

    return res.status(error.statusCode || 400).json({
      success: false,
      message: friendlyMessage || 'Failed to update rejection',
      error: error.message,
    });
  } finally {
    await session.endSession();
  }
};


// Delete Rejection
const deleteRejection = async (req, res) => {
  try {
    const rejection = await Rejection.findById(req.params.id);

    if (!rejection) {
      return res.status(404).json({
        success: false,
        message: 'Rejection not found',
      });
    }

    const batch = await ProductionBatch.findById(rejection.batch);

    if (!batch) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete rejection because the associated production batch no longer exists',
      });
    }

    if (batch.status === 'COMPLETED' || batch.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete rejection for a completed or cancelled production batch',
      });
    }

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
