const Dispatch = require('../models/dispatch.model');
const ProductionBatch = require('../models/productionBatch.model');
const Customer = require('../models/customer.model');
const Product = require('../models/product.model');
const { notifyRoles } = require('../utils/notify');


// Create Dispatch
const createDispatch = async (req, res) => {
  try {
    const {
      dispatchNumber,
      customer,
      batch,
      product,
      quantity,
      dispatchDate,
      transportDetails,
      status,
    } = req.body;

    // Check customer
    const customerExists = await Customer.findById(customer);

    if (!customerExists) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found',
      });
    }

    // Check product
    const productExists = await Product.findById(product);

    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Check batch
    const batchExists = await ProductionBatch.findById(batch);

    if (!batchExists) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    // Ensure batch belongs to selected product
    if (batchExists.product.toString() !== product.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Selected product does not belong to this batch',
      });
    }

    // Find already dispatched quantity
    const previousDispatches = await Dispatch.aggregate([
      {
        $match: {
          batch: batchExists._id,
          status: {
            $in: ['READY', 'DISPATCHED', 'DELIVERED'],
          },
        },
      },
      {
        $group: {
          _id: null,
          totalDispatched: {
            $sum: '$quantity',
          },
        },
      },
    ]);

    const alreadyDispatched =
      previousDispatches.length > 0
        ? previousDispatches[0].totalDispatched
        : 0;

    const availableQuantity =
      batchExists.goodQuantity - alreadyDispatched;

    if (quantity > availableQuantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient finished quantity. Available for dispatch: ${availableQuantity}`,
      });
    }

    // Create dispatch
    const dispatch = await Dispatch.create({
      dispatchNumber,
      customer,
      batch,
      product,
      quantity,
      dispatchDate,
      transportDetails,
      status,
    });

    const populatedDispatch =
      await Dispatch.findById(dispatch._id)
        .populate('customer')
        .populate('batch')
        .populate('product');

    notifyRoles(['STORE_MANAGER'], {
      type: 'DISPATCH_ALERT',
      title: `Dispatch created: ${dispatch.dispatchNumber}`,
      message: `${quantity} unit(s) from batch ${batchExists.batchNumber} for ${customerExists.name}.`,
      link: '/dispatch',
    });

    res.status(201).json({
      success: true,
      message: 'Dispatch created successfully',
      dispatch: populatedDispatch,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to create dispatch',
      error: error.message,
    });
  }
};


// Get Dispatches
const getDispatches = async (req, res) => {
  try {
    const {
      customer,
      batch,
      product,
      status,
    } = req.query;

    const filter = {};

    if (customer) filter.customer = customer;
    if (batch) filter.batch = batch;
    if (product) filter.product = product;
    if (status) filter.status = status.toUpperCase();

    const dispatches = await Dispatch.find(filter)
      .populate('customer', 'name contactPerson phone email')
      .populate('batch', 'batchNumber heatNumber goodQuantity')
      .populate('product', 'name productCode')
      .sort({ dispatchDate: -1 });

    res.status(200).json({
      success: true,
      count: dispatches.length,
      dispatches,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dispatches',
      error: error.message,
    });
  }
};


// Get Single Dispatch
const getDispatch = async (req, res) => {
  try {
    const dispatch = await Dispatch.findById(req.params.id)
      .populate('customer')
      .populate('batch')
      .populate('product');

    if (!dispatch) {
      return res.status(404).json({
        success: false,
        message: 'Dispatch not found',
      });
    }

    res.status(200).json({
      success: true,
      dispatch,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dispatch',
      error: error.message,
    });
  }
};


// Update Dispatch
const updateDispatch = async (req, res) => {
  try {
    // Find existing dispatch
    const existingDispatch = await Dispatch.findById(req.params.id);

    if (!existingDispatch) {
      return res.status(404).json({
        success: false,
        message: 'Dispatch not found',
      });
    }

    const {
      customer,
      batch,
      product,
      quantity,
      dispatchDate,
      transportDetails,
      status,
    } = req.body;

    // Use existing values if they are not being changed
    const newCustomer = customer || existingDispatch.customer;
    const newBatch = batch || existingDispatch.batch;
    const newProduct = product || existingDispatch.product;
    const newQuantity =
      quantity !== undefined ? quantity : existingDispatch.quantity;

    // Validate quantity
    if (
      typeof newQuantity !== 'number' ||
      !Number.isFinite(newQuantity) ||
      newQuantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Dispatch quantity must be a positive number',
      });
    }

    // Check customer
    const customerExists = await Customer.findById(newCustomer);

    if (!customerExists) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found',
      });
    }

    // Check product
    const productExists = await Product.findById(newProduct);

    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Check batch
    const batchExists = await ProductionBatch.findById(newBatch);

    if (!batchExists) {
      return res.status(404).json({
        success: false,
        message: 'Production batch not found',
      });
    }

    // Ensure batch belongs to selected product
    if (batchExists.product.toString() !== newProduct.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Selected product does not belong to this batch',
      });
    }

    /*
      Calculate already dispatched quantity excluding
      the dispatch currently being updated.

      Example:

      Good quantity = 150

      Existing:
      Dispatch A = 50
      Dispatch B = 40  <-- current dispatch

      Total other dispatches = 50

      If new quantity = 80:
      50 + 80 = 130 <= 150  ✅

      If new quantity = 110:
      50 + 110 = 160 > 150 ❌
    */
    const previousDispatches = await Dispatch.aggregate([
      {
        $match: {
          batch: batchExists._id,
          _id: { $ne: existingDispatch._id },
          status: {
            $in: ['READY', 'DISPATCHED', 'DELIVERED'],
          },
        },
      },
      {
        $group: {
          _id: null,
          totalDispatched: {
            $sum: '$quantity',
          },
        },
      },
    ]);

    const alreadyDispatched =
      previousDispatches.length > 0
        ? previousDispatches[0].totalDispatched
        : 0;

    const availableQuantity =
      batchExists.goodQuantity - alreadyDispatched;

    // Check new quantity against available finished quantity
    if (newQuantity > availableQuantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient finished quantity. Available for this dispatch: ${availableQuantity}`,
      });
    }

    // Update only allowed fields
    existingDispatch.customer = newCustomer;
    existingDispatch.batch = newBatch;
    existingDispatch.product = newProduct;
    existingDispatch.quantity = newQuantity;

    if (dispatchDate !== undefined) {
      existingDispatch.dispatchDate = dispatchDate;
    }

    if (transportDetails !== undefined) {
      existingDispatch.transportDetails = transportDetails;
    }

    if (status !== undefined) {
      existingDispatch.status = status.toUpperCase();
    }

    await existingDispatch.save();

    const updatedDispatch =
      await Dispatch.findById(existingDispatch._id)
        .populate('customer')
        .populate('batch')
        .populate('product');

    res.status(200).json({
      success: true,
      message: 'Dispatch updated successfully',
      dispatch: updatedDispatch,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to update dispatch',
      error: error.message,
    });
  }
};


 // Delete Dispatch
const deleteDispatch = async (req, res) => {
  try {
    // Find dispatch first
    const dispatch = await Dispatch.findById(req.params.id);

    if (!dispatch) {
      return res.status(404).json({
        success: false,
        message: 'Dispatch not found',
      });
    }

    // ========================================================
    // PREVENT DELETE FOR ACTIVE / COMPLETED DISPATCH
    // ========================================================

    if (
      dispatch.status === 'READY' ||
      dispatch.status === 'DISPATCHED' ||
      dispatch.status === 'DELIVERED'
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete a ready, dispatched, or delivered dispatch. Cancel the dispatch instead.',
      });
    }

    // ========================================================
    // DELETE DISPATCH
    // ========================================================

    await Dispatch.findByIdAndDelete(dispatch._id);

    return res.status(200).json({
      success: true,
      message: 'Dispatch deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete dispatch',
      error: error.message,
    });
  }
};


module.exports = {
  createDispatch,
  getDispatches,
  getDispatch,
  getDispatchById: getDispatch,
  updateDispatch,
  deleteDispatch,
};