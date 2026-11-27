const express = require('express');
const router = express.Router();

const {
  getMachines,
  getMachineById,
  createMachine,
  updateMachine,
  deleteMachine,
} = require('../controllers/machine.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(getMachines)
  .post(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'), createMachine);

router
  .route('/:id')
  .get(getMachineById)
  .put(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'), updateMachine)
  .delete(authorizeRoles('ADMIN'), deleteMachine);

module.exports = router;

