const express = require('express');
const router = express.Router();

const {
  getDispatches,
  getDispatchById,
  createDispatch,
  updateDispatch,
  deleteDispatch,
} = require('../controllers/dispatch.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(getDispatches)
  .post(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER'), createDispatch);

router
  .route('/:id')
  .get(getDispatchById)
  .put(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER'), updateDispatch)
  .delete(authorizeRoles('ADMIN'), deleteDispatch);

module.exports = router;

