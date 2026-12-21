const express = require('express');
const router = express.Router();

const {
  getTraceabilityByBatchNumber,
  getReverseTraceability,
  getTraceabilityByHeatNumber,
} = require('../controllers/traceability.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

// Forward Traceability by Batch Number
router.get('/batch/:batchNumber', getTraceabilityByBatchNumber);

// Reverse Traceability (Customer Complaint / Supplier Root-Cause)
router.get(
  '/reverse',
  authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STORE_MANAGER'),
  getReverseTraceability
);

// Lineage by Heat Number
router.get(
  '/heat/:heatNumber',
  authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STORE_MANAGER'),
  getTraceabilityByHeatNumber
);

module.exports = router;

