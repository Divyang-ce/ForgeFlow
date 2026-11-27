const express = require('express');
const router = express.Router();

const {
  getRejections,
  getRejectionById,
  createRejection,
  updateRejection,
  deleteRejection,
} = require('../controllers/rejection.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(getRejections)
  .post(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'), createRejection);

router
  .route('/:id')
  .get(getRejectionById)
  .put(authorizeRoles('ADMIN', 'QUALITY_MANAGER'), updateRejection)
  .delete(authorizeRoles('ADMIN'), deleteRejection);

module.exports = router;

