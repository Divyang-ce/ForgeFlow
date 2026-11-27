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
  .get(getSuppliers)
  .post(authorizeRoles('ADMIN', 'STORE_MANAGER'), createSupplier);

router
  .route('/:id')
  .get(getSupplierById)
  .put(authorizeRoles('ADMIN', 'STORE_MANAGER'), updateSupplier)
  .delete(authorizeRoles('ADMIN'), deleteSupplier);

module.exports = router;

