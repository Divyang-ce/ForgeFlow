const mongoose = require('mongoose');
const Dispatch = require('../models/dispatch.model');
const ProductionBatch = require('../models/productionBatch.model');
const QualityInspection = require('../models/qualityInspection.model');
const Customer = require('../models/customer.model');
const Product = require('../models/product.model');
const { notifyRoles } = require('../utils/notify');

const ACTIVE_DISPATCH_STATUSES = ['READY', 'DISPATCHED', 'DELIVERED'];
const APPROVED_INSPECTION_RESULTS = ['PASS', 'CONDITIONAL_PASS'];

// Validate that a batch is completed and cleared by quality inspection.
const validateBatchDispatchEligibility = async (batchDoc, session) => {
  if (batchDoc.status !== 'COMPLETED') {
    const err = new Error(
      `Cannot dispatch batch '${batchDoc.batchNumber}' because its status is '${batchDoc.status}'. Only COMPLETED batches can be dispatched.`
    );
    err.statusCode = 400;
    throw err;
  }

  const latestInspectionQuery = QualityInspection.findOne({
    batch: batchDoc._id,
  }).sort({ inspectionDate: -1, createdAt: -1 });

  if (session && typeof latestInspectionQuery.session === 'function') {
    latestInspectionQuery.session(session);
  }

  const latestInspection = await latestInspectionQuery;

  if (!latestInspection) {
    const err = new Error(
      `Cannot dispatch batch '${batchDoc.batchNumber}' because no quality inspection record exists.`
    );
    err.statusCode = 400;
    throw err;
  }

  if (!APPROVED_INSPECTION_RESULTS.includes(latestInspection.result)) {
    const err = new Error(
      `Cannot dispatch batch '${batchDoc.batchNumber}' because its latest quality inspection result is '${latestInspection.result}'.`
    );
    err.statusCode = 400;
    throw err;
  }
};

// Create Dispatch (serialized per batch via transaction + batch lock)
const createDispatch = async (req, res) => {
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

  const targetStatus = status ? String(status).toUpperCase() : 'READY';

  if (
    typeof quantity !== 'number' ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return res.status(400).json({
      success: false,
      message: 'Dispatch quantity must be a positive number (KG)',
    });
  }

  const session = await mongoose.startSession();
  let createdId = null;
  let notifyPayload = null;

  try {
    await session.withTransaction(async () => {
      // Check customer
      const customerExists = await Customer.findById(customer).session(session);
      if (!customerExists) {
        const err = new Error('Customer not found');
        err.statusCode = 404;
        throw err;
      }

      // Check product
      const productExists = await Product.findById(product).session(session);
      if (!productExists) {
        const err = new Error('Product not found');
        err.statusCode = 404;
        throw err;
      }

      // Atomically lock the parent batch document so concurrent dispatches serialize
      const batchExists = await ProductionBatch.findByIdAndUpdate(
        batch,
        { $inc: { concurrencyLock: 1 } },
        { new: true, session }
      );

      if (!batchExists) {
        const err = new Error('Production batch not found');
        err.statusCode = 404;
        throw err;
      }

      // Ensure batch belongs to selected product
      if (batchExists.product.toString() !== product.toString()) {
        const err = new Error('Selected product does not belong to this batch');
        err.statusCode = 400;
        throw err;
      }

      // Block dispatching failed, held, uninspected, or incomplete batches
      if (ACTIVE_DISPATCH_STATUSES.includes(targetStatus)) {
        await validateBatchDispatchEligibility(batchExists, session);

        // Find already dispatched quantity within the locked transaction snapshot
        const previousDispatches = await Dispatch.aggregate([
          {
            $match: {
              batch: batchExists._id,
              status: {
                $in: ACTIVE_DISPATCH_STATUSES,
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
        ]).session(session);

        const alreadyDispatched =
          previousDispatches.length > 0
            ? previousDispatches[0].totalDispatched
            : 0;

        const availableQuantity =
          Number(batchExists.goodQuantity || 0) - alreadyDispatched;

        if (quantity > availableQuantity) {
          const err = new Error(
            `Insufficient finished quantity. Available for dispatch: ${availableQuantity} KG`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // Create dispatch
      const [dispatch] = await Dispatch.create(
        [
          {
            dispatchNumber,
            customer,
            batch,
            product,
            quantity,
            dispatchDate,
            transportDetails,
            status: targetStatus,
          },
        ],
        { session }
      );

      createdId = dispatch._id;
      notifyPayload = {
        dispatchNumber: dispatch.dispatchNumber,
        batchNumber: batchExists.batchNumber,
        customerName: customerExists.name,
      };
    });

    const populatedDispatch = await Dispatch.findById(createdId)
      .populate('customer')
      .populate('batch')
      .populate('product');

    if (notifyPayload) {
      notifyRoles(['STORE_MANAGER'], {
        type: 'DISPATCH_ALERT',
        title: `Dispatch created: ${notifyPayload.dispatchNumber}`,
        message: `${quantity} KG from batch ${notifyPayload.batchNumber} for ${notifyPayload.customerName}.`,
        link: '/dispatch',
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Dispatch created successfully',
      dispatch: populatedDispatch,
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.statusCode ? error.message : 'Failed to create dispatch',
      error: error.message,
    });
  } finally {
    await session.endSession();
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
      .populate('batch', 'batchNumber heatNumber goodQuantity status')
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


// Update Dispatch (serialized per batch via transaction + batch lock)
const updateDispatch = async (req, res) => {
  const {
    customer,
    batch,
    product,
    quantity,
    dispatchDate,
    transportDetails,
    status,
  } = req.body;

  const session = await mongoose.startSession();
  let updatedId = null;

  try {
    await session.withTransaction(async () => {
      const existingDispatch = await Dispatch.findById(req.params.id).session(session);

      if (!existingDispatch) {
        const err = new Error('Dispatch not found');
        err.statusCode = 404;
        throw err;
      }

      const newCustomer = customer || existingDispatch.customer;
      const newBatch = batch || existingDispatch.batch;
      const newProduct = product || existingDispatch.product;
      const newQuantity =
        quantity !== undefined ? quantity : existingDispatch.quantity;
      const newStatus =
        status !== undefined
          ? String(status).toUpperCase()
          : existingDispatch.status;

      // Validate quantity
      if (
        typeof newQuantity !== 'number' ||
        !Number.isFinite(newQuantity) ||
        newQuantity <= 0
      ) {
        const err = new Error('Dispatch quantity must be a positive number (KG)');
        err.statusCode = 400;
        throw err;
      }

      // Check customer
      const customerExists = await Customer.findById(newCustomer).session(session);
      if (!customerExists) {
        const err = new Error('Customer not found');
        err.statusCode = 404;
        throw err;
      }

      // Check product
      const productExists = await Product.findById(newProduct).session(session);
      if (!productExists) {
        const err = new Error('Product not found');
        err.statusCode = 404;
        throw err;
      }

      // Atomically lock target batch document
      const batchExists = await ProductionBatch.findByIdAndUpdate(
        newBatch,
        { $inc: { concurrencyLock: 1 } },
        { new: true, session }
      );

      if (!batchExists) {
        const err = new Error('Production batch not found');
        err.statusCode = 404;
        throw err;
      }

      // Ensure batch belongs to selected product
      if (batchExists.product.toString() !== newProduct.toString()) {
        const err = new Error('Selected product does not belong to this batch');
        err.statusCode = 400;
        throw err;
      }

      // Allow cancelling even if batch status/quality changed later;
      // enforce eligibility & quantity ceiling for all active statuses.
      if (ACTIVE_DISPATCH_STATUSES.includes(newStatus)) {
        await validateBatchDispatchEligibility(batchExists, session);

        const previousDispatches = await Dispatch.aggregate([
          {
            $match: {
              batch: batchExists._id,
              _id: { $ne: existingDispatch._id },
              status: {
                $in: ACTIVE_DISPATCH_STATUSES,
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
        ]).session(session);

        const alreadyDispatched =
          previousDispatches.length > 0
            ? previousDispatches[0].totalDispatched
            : 0;

        const availableQuantity =
          Number(batchExists.goodQuantity || 0) - alreadyDispatched;

        if (newQuantity > availableQuantity) {
          const err = new Error(
            `Insufficient finished quantity. Available for this dispatch: ${availableQuantity} KG`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // Update only allowed fields
      existingDispatch.customer = newCustomer;
      existingDispatch.batch = newBatch;
      existingDispatch.product = newProduct;
      existingDispatch.quantity = newQuantity;
      existingDispatch.status = newStatus;

      if (dispatchDate !== undefined) {
        existingDispatch.dispatchDate = dispatchDate;
      }

      if (transportDetails !== undefined) {
        existingDispatch.transportDetails = transportDetails;
      }

      await existingDispatch.save({ session });
      updatedId = existingDispatch._id;
    });

    const updatedDispatch = await Dispatch.findById(updatedId)
      .populate('customer')
      .populate('batch')
      .populate('product');

    return res.status(200).json({
      success: true,
      message: 'Dispatch updated successfully',
      dispatch: updatedDispatch,
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.statusCode ? error.message : 'Failed to update dispatch',
      error: error.message,
    });
  } finally {
    await session.endSession();
  }
};


// Delete Dispatch
const deleteDispatch = async (req, res) => {
  try {
    const dispatch = await Dispatch.findById(req.params.id);

    if (!dispatch) {
      return res.status(404).json({
        success: false,
        message: 'Dispatch not found',
      });
    }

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
