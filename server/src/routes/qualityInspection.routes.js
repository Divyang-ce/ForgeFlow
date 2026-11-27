const express = require('express');
const router = express.Router();

const {
  getInspections,
  getInspectionById,
  createInspection,
  updateInspection,
  deleteInspection,
} = require('../controllers/qualityInspection.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(getInspections)
  .post(authorizeRoles('ADMIN', 'QUALITY_MANAGER'), createInspection);

router
  .route('/:id')
  .get(getInspectionById)
  .put(authorizeRoles('ADMIN', 'QUALITY_MANAGER'), updateInspection)
  .delete(authorizeRoles('ADMIN'), deleteInspection);

module.exports = router;

