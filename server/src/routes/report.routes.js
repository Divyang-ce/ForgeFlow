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

router.use(authenticate);

// JSON reports
router.get('/production', getProductionReport);
router.get('/inventory', getInventoryReport);
router.get('/quality', getQualityReport);

// Excel export
router.get('/export/excel', exportExcelReport);

// PDF Traceability Certificate export
router.get('/export/pdf/traceability/:batchNumber', exportPdfTraceabilityCertificate);

module.exports = router;

