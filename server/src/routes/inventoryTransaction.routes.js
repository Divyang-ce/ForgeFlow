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
router.get('/summary/stock', getStockSummary);

router
  .route('/')
  .get(getTransactions)
  .post(authorizeRoles('ADMIN', 'STORE_MANAGER'), createTransaction);

router.route('/:id').get(getTransactionById);

module.exports = router;

