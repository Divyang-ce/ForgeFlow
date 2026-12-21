const express = require('express');
const router = express.Router();

const {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} = require('../controllers/customer.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER'), getCustomers)
  .post(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'), createCustomer);

router
  .route('/:id')
  .get(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER'), getCustomerById)
  .put(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'), updateCustomer)
  .delete(authorizeRoles('ADMIN'), deleteCustomer);

module.exports = router;

