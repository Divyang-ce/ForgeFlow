const express = require('express');

const {
  getCompanySettings,
  updateCompanySettings,
  resetCompanySettings,
} = require('../controllers/settings.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

const router = express.Router();

// All settings routes require authentication
router.use(authenticate);

// Any logged-in user can view company details
router.get('/company', getCompanySettings);

// Only ADMIN can update or reset company details
router.put('/company', authorizeRoles('ADMIN'), updateCompanySettings);
router.post('/company/reset', authorizeRoles('ADMIN'), resetCompanySettings);

module.exports = router;
