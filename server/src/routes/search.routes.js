const express = require('express');
const { globalSearch } = require('../controllers/search.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

// All search queries require authentication
router.use(authenticate);

router.get('/', globalSearch);

module.exports = router;
