const express = require('express');
const router = express.Router();

const {
  getTransactions,
  getTransactionById,
  createTransaction,
  getStockSummary,
} = require('../controllers/inventoryTransaction.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

// Aggregated stock summary route
router.get(
  '/summary/stock',
  authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER'),
  getStockSummary
);

router
  .route('/')
  .get(authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER'), getTransactions)
  .post(authorizeRoles('ADMIN', 'STORE_MANAGER'), createTransaction);

router
  .route('/:id')
  .get(authorizeRoles('ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER'), getTransactionById);

module.exports = router;

