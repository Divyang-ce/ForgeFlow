const Machine = require('../models/machine.model');
const ProductionBatch = require('../models/productionBatch.model');

// Turn database errors into short, readable messages for the screen
const describeMachineError = (error, fallback) => {
  if (error.code === 11000) {
    return { status: 409, message: 'A machine with this code already exists.' };
  }

  if (error.name === 'ValidationError') {
    return {
      status: 400,
      message: Object.values(error.errors)
        .map((item) => item.message)
        .join('. '),
    };
  }

  if (error.name === 'CastError') {
    return { status: 400, message: 'Invalid machine ID.' };
  }

  return { status: 400, message: `${fallback}: ${error.message}` };
};

// Create Machine
const createMachine = async (req, res) => {
  try {
    const machine = await Machine.create(req.body);

    res.status(201).json({
      success: true,
      message: 'Machine created successfully',
      machine,
    });
  } catch (error) {
    const { status, message } = describeMachineError(error, 'Failed to create machine');

    res.status(status).json({
      success: false,
      message,
      error: message,
    });
  }
};


// Get Machines
const getMachines = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {};

    if (status) {
      filter.status = status.toUpperCase();
    }

    const machines = await Machine.find(filter)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: machines.length,
      machines,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch machines',
      error: error.message,
    });
  }
};


// Get Single Machine
const getMachine = async (req, res) => {
  try {
    const machine = await Machine.findById(req.params.id);

    if (!machine) {
      return res.status(404).json({
        success: false,
        message: 'Machine not found',
      });
    }

    res.status(200).json({
      success: true,
      machine,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch machine',
      error: error.message,
    });
  }
};


// Update Machine
const updateMachine = async (req, res) => {
  try {
    const machine = await Machine.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!machine) {
      return res.status(404).json({
        success: false,
        message: 'Machine not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Machine updated successfully',
      machine,
    });
  } catch (error) {
    const { status, message } = describeMachineError(error, 'Failed to update machine');

    res.status(status).json({
      success: false,
      message,
      error: message,
    });
  }
};


// Delete Machine
const deleteMachine = async (req, res) => {
  try {
    const machine = await Machine.findById(req.params.id);

    if (!machine) {
      return res.status(404).json({
        success: false,
        message: 'Machine not found',
      });
    }

    // Check production history
    const productionBatch = await ProductionBatch.findOne({
      machine: machine._id,
    });

    if (productionBatch) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete machine because production history exists',
      });
    }

    await machine.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Machine deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete machine',
      error: error.message,
    });
  }
};


module.exports = {
  createMachine,
  getMachines,
  getMachine,
  getMachineById: getMachine,
  updateMachine,
  deleteMachine,
};