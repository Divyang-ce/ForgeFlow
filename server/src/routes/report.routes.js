const express = require('express');
const router = express.Router();

const {
  getProductionReport,
  getInventoryReport,
  getQualityReport,
  exportExcelReport,
  exportPdfTraceabilityCertificate,
} = require('../controllers/report.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);
router.use(
  authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STORE_MANAGER')
);

// JSON reports
router.get('/production', getProductionReport);
router.get('/inventory', getInventoryReport);
router.get('/quality', getQualityReport);

// Excel export
router.get('/export/excel', exportExcelReport);

// PDF Traceability Certificate export
router.get('/export/pdf/traceability/:batchNumber', exportPdfTraceabilityCertificate);

module.exports = router;

