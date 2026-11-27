const express = require('express');
const router = express.Router();

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/product.controller');

const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticate);

router
  .route('/')
  .get(getProducts)
  .post(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'), createProduct);

router
  .route('/:id')
  .get(getProductById)
  .put(authorizeRoles('ADMIN', 'PRODUCTION_MANAGER'), updateProduct)
  .delete(authorizeRoles('ADMIN'), deleteProduct);

module.exports = router;

