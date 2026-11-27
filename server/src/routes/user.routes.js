const express = require('express');
const router = express.Router();

const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} = require('../controllers/user.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STORE_MANAGER'), getUsers)
  .post(authorizeRoles('ADMIN'), createUser);

router
  .route('/:id')
  .get(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STORE_MANAGER'), getUserById)
  .put(authorizeRoles('ADMIN'), updateUser)
  .delete(authorizeRoles('ADMIN'), deleteUser);

module.exports = router;

