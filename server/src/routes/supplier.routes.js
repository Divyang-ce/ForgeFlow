const express = require('express');
const router = express.Router();

const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} = require('../controllers/supplier.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'), getSuppliers)
  .post(authorizeRoles('ADMIN', 'STORE_MANAGER'), createSupplier);

router
  .route('/:id')
  .get(authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'), getSupplierById)
  .put(authorizeRoles('ADMIN', 'STORE_MANAGER'), updateSupplier)
  .delete(authorizeRoles('ADMIN'), deleteSupplier);

module.exports = router;

