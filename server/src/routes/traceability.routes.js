const express = require('express');
const router = express.Router();

const {
  getTraceabilityByBatchNumber,
  getReverseTraceability,
  getTraceabilityByHeatNumber,
} = require('../controllers/traceability.controller');

const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

// Forward Traceability by Batch Number
router.get('/batch/:batchNumber', getTraceabilityByBatchNumber);

// Reverse Traceability (Customer Complaint / Supplier Root-Cause)
router.get('/reverse', getReverseTraceability);

// Lineage by Heat Number
router.get('/heat/:heatNumber', getTraceabilityByHeatNumber);

module.exports = router;

