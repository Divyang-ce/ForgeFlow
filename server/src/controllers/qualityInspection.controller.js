const QualityInspection = require('../models/qualityInspection.model');
const ProductionBatch = require('../models/productionBatch.model');
const User = require('../models/user.model');
const { notifyRoles } = require('../utils/notify');


// Create Inspection
const createInspection = async (req, res) => {
  try {
    const {
      batch,
      inspectionDate,
      parameters,
      result,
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

    // Check logged-in user
    const inspector = await User.findById(req.user._id);

    if (!inspector) {
      return res.status(404).json({
        success: false,
        message: 'Inspector/user not found',
      });
    }

    if (!inspector.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Inactive user cannot perform quality inspection',
      });
    }

    // Create inspection
    const inspection = await QualityInspection.create({
      batch,
      inspector: req.user._id,
      inspectionDate,
      parameters,
      result,
      remarks,
    });

    const populatedInspection =
      await QualityInspection.findById(inspection._id)
        .populate('batch')
        .populate('inspector', 'name email role');

    // Alert quality/production managers about a failed or held inspection
    if (['FAIL', 'HOLD'].includes(String(result).toUpperCase())) {
      notifyRoles(['QUALITY_MANAGER', 'PRODUCTION_MANAGER'], {
        type: 'QUALITY_ALERT',
        title: `Inspection ${String(result).toUpperCase()}: ${batchExists.batchNumber}`,
        message: `Batch ${batchExists.batchNumber} did not pass quality inspection.${
          remarks ? ` Remarks: ${remarks}` : ''
        }`,
        link: '/quality',
      });
    }

    res.status(201).json({
      success: true,
      message: 'Quality inspection created successfully',
      inspection: populatedInspection,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to create quality inspection',
      error: error.message,
    });
  }
};


// Get Inspections
const getInspections = async (req, res) => {
  try {
    const { batch, inspector, result } = req.query;

    const filter = {};

    if (batch) filter.batch = batch;
    if (inspector) filter.inspector = inspector;
    if (result) filter.result = result.toUpperCase();

    const inspections = await QualityInspection.find(filter)
      .populate({ path: 'batch', select: 'batchNumber heatNumber product inputQuantity goodQuantity rejectedQuantity status', populate: { path: 'product', select: 'name productCode materialGrade' } })
      .populate('inspector', 'name email role')
      .sort({ inspectionDate: -1 });

    res.status(200).json({
      success: true,
      count: inspections.length,
      inspections,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch inspections',
      error: error.message,
    });
  }
};


// Get Single Inspection
const getInspection = async (req, res) => {
  try {
    const inspection = await QualityInspection.findById(req.params.id)
      .populate('batch')
      .populate('inspector', 'name email role');

    if (!inspection) {
      return res.status(404).json({
        success: false,
        message: 'Inspection not found',
      });
    }

    res.status(200).json({
      success: true,
      inspection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch inspection',
      error: error.message,
    });
  }
};


// Update Inspection
const updateInspection = async (req, res) => {
  try {
    // Find existing inspection
    const existingInspection =
      await QualityInspection.findById(req.params.id);

    if (!existingInspection) {
      return res.status(404).json({
        success: false,
        message: 'Inspection not found',
      });
    }

    const {
      batch,
      inspectionDate,
      parameters,
      result,
      remarks,
    } = req.body;

    // Use existing batch if batch is not being changed
    const newBatch = batch || existingInspection.batch;

    // Validate batch
    const batchExists = await ProductionBatch.findById(newBatch);

    if (!batchExists) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    // Remember the old result so we can alert only when it actually changes
    const previousResult = String(existingInspection.result || '').toUpperCase();

    // Update only allowed fields
    existingInspection.batch = newBatch;

    if (inspectionDate !== undefined) {
      const parsedDate = new Date(inspectionDate);

      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid inspection date',
        });
      }

      existingInspection.inspectionDate = parsedDate;
    }

    if (parameters !== undefined) {
      existingInspection.parameters = parameters;
    }

    if (result !== undefined) {
      existingInspection.result = result.toUpperCase();
    }

    if (remarks !== undefined) {
      existingInspection.remarks = remarks;
    }

    /*
      IMPORTANT:
      inspector is intentionally NOT updated.

      The original inspector remains attached to this
      inspection record for audit/history purposes.
    */

    await existingInspection.save();

    // A result corrected to FAIL or HOLD needs the same attention as a new one
    const newResult = String(existingInspection.result || '').toUpperCase();

    if (['FAIL', 'HOLD'].includes(newResult) && newResult !== previousResult) {
      notifyRoles(['QUALITY_MANAGER', 'PRODUCTION_MANAGER'], {
        type: 'QUALITY_ALERT',
        title: `Inspection ${newResult}: ${batchExists.batchNumber}`,
        message: `The inspection result for batch ${batchExists.batchNumber} was changed to ${newResult}.`,
        link: '/quality',
      });
    }

    const updatedInspection =
      await QualityInspection.findById(existingInspection._id)
        .populate('batch')
        .populate('inspector', 'name email role');

    res.status(200).json({
      success: true,
      message: 'Quality inspection updated successfully',
      inspection: updatedInspection,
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
      message: friendlyMessage || 'Failed to update quality inspection',
      error: error.message,
    });
  }
};


// Delete Inspection
const deleteInspection = async (req, res) => {
  try {
    // Find inspection first
    const inspection = await QualityInspection.findById(req.params.id);

    if (!inspection) {
      return res.status(404).json({
        success: false,
        message: 'Inspection not found',
      });
    }

    // ========================================================
    // CHECK REJECTION RECORDS
    // ========================================================
    //
    // If this inspection has already been used as part of
    // quality history, do not allow deletion.
    //
    // For now, the QualityInspection model does not have a
    // direct reference from Rejection to Inspection.
    //
    // Therefore, deletion is blocked once the inspection
    // exists for a production batch that has progressed.
    //

    const batch = await ProductionBatch.findById(inspection.batch);

    if (!batch) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete inspection because the associated production batch no longer exists',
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
          'Cannot delete quality inspection for a completed or cancelled production batch',
      });
    }

    // ========================================================
    // DELETE INSPECTION
    // ========================================================

    await QualityInspection.findByIdAndDelete(inspection._id);

    return res.status(200).json({
      success: true,
      message: 'Quality inspection deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete quality inspection',
      error: error.message,
    });
  }
};


module.exports = {
  createInspection,
  createQualityInspection: createInspection,
  getInspections,
  getQualityInspections: getInspections,
  getInspection,
  getInspectionById: getInspection,
  getQualityInspection: getInspection,
  updateInspection,
  updateQualityInspection: updateInspection,
  deleteInspection,
  deleteQualityInspection: deleteInspection,
};