const mongoose = require('mongoose');
const {
  ProductionBatch,
  RawMaterial,
  QualityInspection,
  Rejection,
  Dispatch,
  Machine,
} = require('../models');

/**
 * @desc    Get Key Performance Indicators (KPIs) for Dashboard
 * @route   GET /api/dashboard/kpis
 * @access  Private
 */
const getDashboardKPIs = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        data: {
          production: {
            totalBatches: 0,
            totalInputQuantity: 0,
            totalGoodQuantity: 0,
            totalRejectedQuantity: 0,
            yieldPercentage: 0,
            rejectionPercentage: 0,
            inProgressBatches: 0,
          },
          inventory: {
            totalAvailableStock: 0,
            totalReceivedStock: 0,
            lowStockAlerts: 0,
          },
          quality: {
            totalInspections: 0,
            passCount: 0,
            conditionalPassCount: 0,
            failCount: 0,
            holdCount: 0,
            passPercentage: 100,
          },
          dispatch: {
            totalDispatches: 0,
            readyDispatches: 0,
          },
        },
      });
    }

    // 1. Production Stats
    const productionAgg = await ProductionBatch.aggregate([
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          totalInput: { $sum: '$inputQuantity' },
          totalGood: { $sum: '$goodQuantity' },
          totalRejected: { $sum: '$rejectedQuantity' },
        },
      },
    ]);

    const prodStats = productionAgg[0] || {
      totalBatches: 0,
      totalInput: 0,
      totalGood: 0,
      totalRejected: 0,
    };

    const overallYield = prodStats.totalInput > 0
      ? parseFloat(((prodStats.totalGood / prodStats.totalInput) * 100).toFixed(2))
      : 0;

    const overallRejectionRate = prodStats.totalInput > 0
      ? parseFloat(((prodStats.totalRejected / prodStats.totalInput) * 100).toFixed(2))
      : 0;

    // 2. Active / In Progress Batches
    const inProgressBatches = await ProductionBatch.countDocuments({
      status: { $in: ['PLANNED', 'IN_PROGRESS'] },
    });

    // 3. Inventory Stock Stats & Low Stock Count (uses each material's minStock)
    const stockAgg = await RawMaterial.aggregate([
      {
        $group: {
          _id: null,
          totalReceivedStock: { $sum: '$receivedQuantity' },
          totalAvailableStock: { $sum: '$availableQuantity' },
          lowStockCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    {
                      $lte: [
                        '$availableQuantity',
                        { $ifNull: ['$minStock', 500] },
                      ],
                    },
                    { $in: ['$status', ['AVAILABLE', 'PARTIALLY_USED']] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const stockStats = stockAgg[0] || {
      totalReceivedStock: 0,
      totalAvailableStock: 0,
      lowStockCount: 0,
    };

    // 4. Quality Inspection Stats
    const qualityAgg = await QualityInspection.aggregate([
      {
        $group: {
          _id: null,
          totalInspections: { $sum: 1 },
          passCount: { $sum: { $cond: [{ $eq: ['$result', 'PASS'] }, 1, 0] } },
          conditionalPassCount: {
            $sum: { $cond: [{ $eq: ['$result', 'CONDITIONAL_PASS'] }, 1, 0] },
          },
          failCount: { $sum: { $cond: [{ $eq: ['$result', 'FAIL'] }, 1, 0] } },
          holdCount: { $sum: { $cond: [{ $eq: ['$result', 'HOLD'] }, 1, 0] } },
        },
      },
    ]);

    const qualityStats = qualityAgg[0] || {
      totalInspections: 0,
      passCount: 0,
      conditionalPassCount: 0,
      failCount: 0,
      holdCount: 0,
    };

    const qualityPassRate = qualityStats.totalInspections > 0
      ? parseFloat(
          (
            ((qualityStats.passCount + qualityStats.conditionalPassCount) /
              qualityStats.totalInspections) *
            100
          ).toFixed(2)
        )
      : 100;

    // 5. Dispatch Stats
    const totalDispatches = await Dispatch.countDocuments();
    const readyDispatches = await Dispatch.countDocuments({ status: 'READY' });

    res.status(200).json({
      success: true,
      data: {
        production: {
          totalBatches: prodStats.totalBatches,
          totalInputQuantity: prodStats.totalInput,
          totalGoodQuantity: prodStats.totalGood,
          totalRejectedQuantity: prodStats.totalRejected,
          yieldPercentage: overallYield,
          rejectionPercentage: overallRejectionRate,
          inProgressBatches,
        },
        inventory: {
          totalAvailableStock: stockStats.totalAvailableStock,
          totalReceivedStock: stockStats.totalReceivedStock,
          lowStockAlerts: stockStats.lowStockCount,
        },
        quality: {
          totalInspections: qualityStats.totalInspections,
          passCount: qualityStats.passCount,
          conditionalPassCount: qualityStats.conditionalPassCount,
          failCount: qualityStats.failCount,
          holdCount: qualityStats.holdCount,
          passPercentage: qualityPassRate,
        },
        dispatch: {
          totalDispatches,
          readyDispatches,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Charts & Analytics Data for Dashboard
 * @route   GET /api/dashboard/charts
 * @access  Private
 */
const getDashboardCharts = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        data: {
          productionTrend: [],
          rejectionByReason: [],
          rejectionByStage: [],
          stockByGrade: [],
          machineStatus: [],
        },
      });
    }

    // 1. Monthly Production Trend
    const productionTrend = await ProductionBatch.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$productionDate' },
            month: { $month: '$productionDate' },
          },
          totalInput: { $sum: '$inputQuantity' },
          totalGood: { $sum: '$goodQuantity' },
          totalRejected: { $sum: '$rejectedQuantity' },
          batchCount: { $sum: 1 },
        },
      },
      {
        $project: {
          monthLabel: {
            $concat: [
              { $toString: '$_id.year' },
              '-',
              {
                $cond: [
                  { $lt: ['$_id.month', 10] },
                  { $concat: ['0', { $toString: '$_id.month' }] },
                  { $toString: '$_id.month' },
                ],
              },
            ],
          },
          totalInput: 1,
          totalGood: 1,
          totalRejected: 1,
          batchCount: 1,
          _id: 0,
        },
      },
      { $sort: { monthLabel: 1 } },
    ]);

    // 2. Rejection Breakdown by Reason
    const rejectionByReason = await Rejection.aggregate([
      {
        $group: {
          _id: '$reason',
          totalQuantity: { $sum: '$quantity' },
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          reason: '$_id',
          totalQuantity: 1,
          count: 1,
          _id: 0,
        },
      },
      { $sort: { totalQuantity: -1 } },
    ]);

    // 3. Rejection Breakdown by Manufacturing Stage
    const rejectionByStage = await Rejection.aggregate([
      {
        $group: {
          _id: '$stage',
          totalQuantity: { $sum: '$quantity' },
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          stage: '$_id',
          totalQuantity: 1,
          count: 1,
          _id: 0,
        },
      },
      { $sort: { totalQuantity: -1 } },
    ]);

    // 4. Stock Distribution by Material Grade
    const stockByGrade = await RawMaterial.aggregate([
      {
        $group: {
          _id: '$grade',
          availableQuantity: { $sum: '$availableQuantity' },
          receivedQuantity: { $sum: '$receivedQuantity' },
          itemCount: { $sum: 1 },
        },
      },
      {
        $project: {
          grade: '$_id',
          availableQuantity: 1,
          receivedQuantity: 1,
          itemCount: 1,
          _id: 0,
        },
      },
      { $sort: { availableQuantity: -1 } },
    ]);

    // 5. Machine Status Breakdown
    const machineStatus = await Machine.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          status: '$_id',
          count: 1,
          _id: 0,
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        productionTrend,
        rejectionByReason,
        rejectionByStage,
        stockByGrade,
        machineStatus,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardKPIs,
  getDashboardCharts,
};

