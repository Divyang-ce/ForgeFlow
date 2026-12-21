const {
  ProductionBatch,
  RawMaterial,
  QualityInspection,
  Rejection,
  Dispatch,
  Customer,
} = require('../models');


const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ACTIVE_DISPATCH_STATUSES = ['READY', 'DISPATCHED', 'DELIVERED'];

/**
 * Forward Traceability
 *
 * Supplier
 *    ↓
 * Raw Material
 *    ↓
 * Heat Number
 *    ↓
 * Production Batch
 *    ↓
 * Machine + Operator
 *    ↓
 * Quality Inspection
 *    ↓
 * Rejection
 *    ↓
 * Dispatch
 *    ↓
 * Customer
 *
 * @route GET /api/traceability/batch/:batchNumber
 * @access Private
 */
const getTraceabilityByBatchNumber = async (req, res, next) => {
  try {
    const batchNumber = req.params.batchNumber?.trim().toUpperCase();

    if (!batchNumber) {
      return res.status(400).json({
        success: false,
        message: 'Batch number is required',
      });
    }

    // 1. Find Production Batch
    const batch = await ProductionBatch.findOne({
      batchNumber,
    })
      .populate('product')
      .populate({
        path: 'rawMaterial',
        populate: {
          path: 'supplier',
        },
      })
      .populate('machine')
      .populate('operator', 'name email role phone');

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: `No production batch found for batch number '${batchNumber}'`,
      });
    }

    // 2. Quality Inspections
    const qualityInspections = await QualityInspection.find({
      batch: batch._id,
    })
      .populate('inspector', 'name email role')
      .sort({ inspectionDate: -1 });

    // 3. Rejections
    const rejections = await Rejection.find({
      batch: batch._id,
    })
      .populate('reportedBy', 'name email role')
      .sort({ createdAt: -1 });

    // 4. Dispatches
    const dispatches = await Dispatch.find({
      batch: batch._id,
    })
      .populate('customer')
      .sort({ dispatchDate: -1 });

    /*
      Calculate total dispatched quantity, excluding CANCELLED dispatches.
    */
    const totalDispatchedQuantity = dispatches
      .filter((dispatch) =>
        ACTIVE_DISPATCH_STATUSES.includes(
          String(dispatch.status || '').toUpperCase()
        )
      )
      .reduce((total, dispatch) => total + (dispatch.quantity || 0), 0);

    // 5. Complete traceability object
    const traceabilityData = {
      batchInfo: {
        id: batch._id,
        batchNumber: batch.batchNumber,
        status: batch.status,
        productionDate: batch.productionDate,
        inputQuantity: batch.inputQuantity,
        goodQuantity: batch.goodQuantity,
        rejectedQuantity: batch.rejectedQuantity,
        yieldPercentage: batch.yieldPercentage,
        rejectionPercentage: batch.rejectionPercentage,
      },

      product: batch.product,

      rawMaterial: {
        id: batch.rawMaterial?._id,
        materialName: batch.rawMaterial?.materialName,
        materialCode: batch.rawMaterial?.materialCode,
        grade: batch.rawMaterial?.grade,

        // Batch heat number is the production traceability
        // reference. Fall back to raw material heat number.
        heatNumber:
          batch.heatNumber ||
          batch.rawMaterial?.heatNumber,

        receivedQuantity: batch.rawMaterial?.receivedQuantity,
        availableQuantity: batch.rawMaterial?.availableQuantity,
        receivedDate: batch.rawMaterial?.receivedDate,
        status: batch.rawMaterial?.status,

        supplier: batch.rawMaterial?.supplier || null,
      },

      productionResources: {
        machine: batch.machine || null,
        operator: batch.operator || null,
      },

      qualityInspections: qualityInspections.map((inspection) => ({
        id: inspection._id,
        inspectionDate: inspection.inspectionDate,
        inspector: inspection.inspector,
        result: inspection.result,
        remarks: inspection.remarks,
        parameters: inspection.parameters,
      })),

      rejections: rejections.map((rejection) => ({
        id: rejection._id,
        quantity: rejection.quantity,
        reason: rejection.reason,
        stage: rejection.stage,
        action: rejection.action,
        remarks: rejection.remarks,
        reportedBy: rejection.reportedBy,
        createdAt: rejection.createdAt,
      })),

      dispatches: dispatches.map((dispatch) => ({
        id: dispatch._id,
        dispatchNumber: dispatch.dispatchNumber,
        customer: dispatch.customer,
        quantity: dispatch.quantity,
        dispatchDate: dispatch.dispatchDate,
        transportDetails: dispatch.transportDetails,
        status: dispatch.status,
      })),

      dispatchSummary: {
        totalDispatches: dispatches.length,
        totalDispatchedQuantity,
        remainingGoodQuantity:
          Math.max(
            0,
            batch.goodQuantity - totalDispatchedQuantity
          ),
      },

      timelineSummary: {
        supplierName:
          batch.rawMaterial?.supplier?.name || 'N/A',

        heatNumber:
          batch.heatNumber ||
          batch.rawMaterial?.heatNumber ||
          'N/A',

        batchNumber: batch.batchNumber,

        machineCode:
          batch.machine?.machineCode || 'N/A',

        operatorName:
          batch.operator?.name || 'N/A',

        overallQuality: (() => {
          if (qualityInspections.length === 0) return 'PENDING';
          const results = qualityInspections.map((inspection) =>
            String(inspection.result || '').toUpperCase()
          );
          if (results.includes('FAIL')) return 'FAIL';
          if (results.includes('HOLD')) return 'HOLD';
          if (results.includes('CONDITIONAL_PASS')) return 'CONDITIONAL_PASS';
          return 'PASS';
        })(),

        customersReached: dispatches
          .map((dispatch) => dispatch.customer?.name)
          .filter(Boolean),
      },
    };

    res.status(200).json({
      success: true,
      message: `Complete forward traceability retrieved for ${batch.batchNumber}`,
      data: traceabilityData,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * Reverse Traceability
 *
 * Customer / Dispatch
 *        ↓
 * Production Batch
 *        ↓
 * Heat Number
 *        ↓
 * Raw Material
 *        ↓
 * Supplier
 *
 * @route GET /api/traceability/reverse
 * @access Private
 */
const getReverseTraceability = async (req, res, next) => {
  try {
    const {
      customer,
      customerName,
      dispatchNumber,
      heatNumber,
      batchNumber,
    } = req.query;

    // At least one search condition is required.
    if (
      !customer &&
      !customerName &&
      !dispatchNumber &&
      !heatNumber &&
      !batchNumber
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Provide at least one search parameter: customer, customerName, dispatchNumber, heatNumber, or batchNumber',
      });
    }

    let targetDispatches = [];
    const queryDispatch = {};

    // Search by dispatch number
    if (dispatchNumber) {
      queryDispatch.dispatchNumber =
        dispatchNumber.trim().toUpperCase();
    }

    // Search by customer
    if (customer) {
      queryDispatch.customer = customer;
    } else if (customerName) {
      const customers = await Customer.find({
        name: {
          $regex: escapeRegex(customerName.trim()),
          $options: 'i',
        },
      });

      const customerIds = customers.map(
        (customerRecord) => customerRecord._id
      );

      queryDispatch.customer = {
        $in: customerIds,
      };
    }

    // Find matching dispatches if dispatch/customer
    // filters were provided.
    if (Object.keys(queryDispatch).length > 0) {
      targetDispatches = await Dispatch.find(queryDispatch)
        .populate('customer')
        .populate('product');
    }

    /*
      Build ProductionBatch query.

      Priority:
      1. Batch number
      2. Heat number
      3. Dispatch-linked batches
    */
    const batchQuery = {};

    if (batchNumber) {
      batchQuery.batchNumber =
        batchNumber.trim().toUpperCase();
    } else if (heatNumber) {
      batchQuery.heatNumber = {
        $regex: `^${escapeRegex(heatNumber.trim())}$`,
        $options: 'i',
      };
    } else if (targetDispatches.length > 0) {
      const batchIds = targetDispatches
        .map((dispatch) => dispatch.batch)
        .filter(Boolean);

      batchQuery._id = {
        $in: batchIds,
      };
    } else {
      /*
        Customer/dispatch search was performed but
        no dispatch matched.
      */
      return res.status(200).json({
        success: true,
        message: 'No matching traceability records found',
        matchCount: 0,
        data: {
          dispatchesMatched: [],
          rootCauseOrigin: [],
        },
      });
    }

    // Find batches and their complete manufacturing origin
    const batches = await ProductionBatch.find(batchQuery)
      .populate('product')
      .populate({
        path: 'rawMaterial',
        populate: {
          path: 'supplier',
        },
      })
      .populate('machine')
      .populate('operator', 'name email role');

    // Build reverse lineage
    const reverseLineage = batches.map((batch) => ({
      batchNumber: batch.batchNumber,

      product: batch.product?.name,
      productCode: batch.product?.productCode,

      heatNumber: batch.heatNumber,

      yieldPercentage: batch.yieldPercentage,
      rejectionPercentage: batch.rejectionPercentage,

      manufacturing: {
        machine: batch.machine?.machineName,
        machineCode: batch.machine?.machineCode,
        operator: batch.operator?.name,
        productionDate: batch.productionDate,
      },

      rawMaterialOrigin: {
        materialName:
          batch.rawMaterial?.materialName,

        materialCode:
          batch.rawMaterial?.materialCode,

        grade:
          batch.rawMaterial?.grade,

        heatNumber:
          batch.rawMaterial?.heatNumber,

        receivedDate:
          batch.rawMaterial?.receivedDate,

        supplierName:
          batch.rawMaterial?.supplier?.name || 'N/A',

        supplierContact:
          batch.rawMaterial?.supplier?.contactPerson,

        supplierPhone:
          batch.rawMaterial?.supplier?.phone,

        supplierGst:
          batch.rawMaterial?.supplier?.gstNumber,
      },
    }));

    res.status(200).json({
      success: true,
      message: 'Reverse traceability analysis completed',
      matchCount: reverseLineage.length,

      data: {
        dispatchesMatched: targetDispatches,
        rootCauseOrigin: reverseLineage,
      },
    });
  } catch (error) {
    next(error);
  }
};


/**
 * Heat Number Traceability
 *
 * Heat Number
 *      ↓
 * Raw Material
 *      ↓
 * Production Batches
 *      ↓
 * Dispatches
 *      ↓
 * Customers
 *
 * @route GET /api/traceability/heat/:heatNumber
 * @access Private
 */
const getTraceabilityByHeatNumber = async (req, res, next) => {
  try {
    const heatNumber =
      req.params.heatNumber?.trim();

    if (!heatNumber) {
      return res.status(400).json({
        success: false,
        message: 'Heat number is required',
      });
    }

    // Find raw materials
    const rawMaterials = await RawMaterial.find({
      heatNumber: {
        $regex: `^${escapeRegex(heatNumber)}$`,
        $options: 'i',
      },
    }).populate('supplier');

    // Find production batches
    const batches = await ProductionBatch.find({
      heatNumber: {
        $regex: `^${escapeRegex(heatNumber)}$`,
        $options: 'i',
      },
    })
      .populate('product')
      .populate('machine')
      .populate('operator', 'name email role');

    // Find dispatches for those batches
    const batchIds = batches.map(
      (batch) => batch._id
    );

    const dispatches = await Dispatch.find({
      batch: {
        $in: batchIds,
      },
    }).populate('customer');

    res.status(200).json({
      success: true,
      heatNumber,
      count: batches.length,

      data: {
        rawMaterials,
        batches,
        dispatches,
      },
    });
  } catch (error) {
    next(error);
  }
};


module.exports = {
  getTraceabilityByBatchNumber,
  getReverseTraceability,
  getTraceabilityByHeatNumber,
};
