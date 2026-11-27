const Product = require('../models/product.model');
const ProductionBatch = require('../models/productionBatch.model');
const Dispatch = require('../models/dispatch.model');

// Create Product
const createProduct = async (req, res) => {
  try {
    const product = await Product.create(req.body);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to create product',
      error: error.message,
    });
  }
};


// Get Products
const getProducts = async (req, res) => {
  try {
    const { search, materialGrade, isActive } = req.query;

    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { productCode: { $regex: search, $options: 'i' } },
      ];
    }

    if (materialGrade) {
      filter.materialGrade = materialGrade.toUpperCase();
    }

    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }

    const products = await Product.find(filter)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products',
      error: error.message,
    });
  }
};


// Get Single Product
const getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product',
      error: error.message,
    });
  }
};


// Update Product
const updateProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      product,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to update product',
      error: error.message,
    });
  }
};


 // Delete Product
const deleteProduct = async (req, res) => {
  try {
    // Find product first
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // ========================================================
    // CHECK PRODUCTION HISTORY
    // ========================================================

    const productionBatch =
      await ProductionBatch.findOne({
        product: product._id,
      });

    if (productionBatch) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete product because it is used in a production batch',
      });
    }

    // ========================================================
    // CHECK DISPATCH HISTORY
    // ========================================================

    const dispatch =
      await Dispatch.findOne({
        product: product._id,
      });

    if (dispatch) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete product because dispatch history exists',
      });
    }

    // ========================================================
    // DELETE PRODUCT
    // ========================================================

    await product.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete product',
      error: error.message,
    });
  }
};


module.exports = {
  createProduct,
  getProducts,
  getProduct,
  getProductById: getProduct,
  updateProduct,
  deleteProduct,
};