const express = require('express');
const router = express.Router();

const {
  getRawMaterials,
  getRawMaterialById,
  createRawMaterial,
  updateRawMaterial,
  deleteRawMaterial,
  getLowStockMaterials,
} = require('../controllers/rawMaterial.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

// Low stock alerts
router.get(
  '/alerts/low-stock',
  authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'),
  getLowStockMaterials
);

router
  .route('/')
  .get(authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'), getRawMaterials)
  .post(authorizeRoles('ADMIN', 'STORE_MANAGER'), createRawMaterial);

router
  .route('/:id')
  .get(authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'), getRawMaterialById)
  .put(authorizeRoles('ADMIN', 'STORE_MANAGER'), updateRawMaterial)
  .delete(authorizeRoles('ADMIN'), deleteRawMaterial);

module.exports = router;

