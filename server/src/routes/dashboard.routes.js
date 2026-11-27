const express = require('express');
const router = express.Router();

const {
  getDashboardKPIs,
  getDashboardCharts,
} = require('../controllers/dashboard.controller');

const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/kpis', getDashboardKPIs);
router.get('/charts', getDashboardCharts);

module.exports = router;

