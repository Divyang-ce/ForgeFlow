
const express = require('express');

const router = express.Router();

const {
  createProductionBatch,
  getProductionBatches,
  getProductionBatch,
  updateProductionBatch,
  deleteProductionBatch,
  getBatchQRCode,
  cancelProductionBatch, // Added
} = require('../controllers/productionBatch.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

// QR Code route
router.get('/:id/qrcode', getBatchQRCode);

// Cancel Production Batch
router.post(
  '/:id/cancel',
  authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'),
  cancelProductionBatch
);

router
  .route('/')
  .get(getProductionBatches)
  .post(
    authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'),
    createProductionBatch
  );

router
  .route('/:id')
  .get(getProductionBatch)
  .put(
    authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'),
    updateProductionBatch
  )
  .delete(
    authorizeRoles('ADMIN'),
    deleteProductionBatch
  );

module.exports = router;

