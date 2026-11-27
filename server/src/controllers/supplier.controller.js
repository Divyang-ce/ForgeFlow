const mongoose = require('mongoose');
const Supplier = require('../models/supplier.model');
const RawMaterial = require('../models/rawMaterial.model');

// Convert materials input into an array.
const normalizeMaterials = (materials) => {
  if (Array.isArray(materials)) {
    return materials
      .map((material) => String(material).trim())
      .filter(Boolean);
  }

  if (typeof materials === 'string') {
    return materials
      .split(',')
      .map((material) => material.trim())
      .filter(Boolean);
  }

  return [];
};

// Normalize frontend fields before saving.
const normalizeSupplierData = (body) => {
  const data = { ...body };

  if (data.name !== undefined) {
    data.name = String(data.name).trim();
  }

  if (data.code !== undefined) {
    data.code = String(data.code).trim().toUpperCase();
  }

  if (data.contactPerson !== undefined) {
    data.contactPerson = String(data.contactPerson).trim();
  }

  if (data.phone !== undefined) {
    data.phone = String(data.phone).trim();
  }

  if (data.email !== undefined) {
    data.email = String(data.email).trim().toLowerCase();
  }

  if (data.gstNumber !== undefined) {
    data.gstNumber = String(data.gstNumber).trim().toUpperCase();
  }

  if (data.city !== undefined) {
    data.city = String(data.city).trim();
  }

  if (data.state !== undefined) {
    data.state = String(data.state).trim();
  }

  if (data.address !== undefined) {
    data.address = String(data.address).trim();
  }

  if (data.materials !== undefined) {
    data.materials = normalizeMaterials(data.materials);
  }

  // Support the existing frontend status field.
  if (data.status !== undefined) {
    const status = String(data.status).trim().toLowerCase();

    if (!['active', 'inactive'].includes(status)) {
      throw new Error('Status must be Active or Inactive');
    }

    data.isActive = status === 'active';
    delete data.status;
  }

  // Do not accept arbitrary status strings.
  if (data.isActive !== undefined) {
    if (typeof data.isActive !== 'boolean') {
      throw new Error('isActive must be a boolean');
    }
  }

  return data;
};

// Create Supplier
const createSupplier = async (req, res) => {
  try {
    const data = normalizeSupplierData(req.body);

    if (!data.name || !data.code) {
      return res.status(400).json({
        success: false,
        message: 'Supplier name and code are required',
      });
    }

    const supplier = await Supplier.create(data);

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      supplier,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Supplier code already exists',
      });
    }

    res.status(400).json({
      success: false,
      message: 'Failed to create supplier',
      error: error.message,
    });
  }
};

// Get All Suppliers
const getSuppliers = async (req, res) => {
  try {
    const { search, status, city } = req.query;

    const filter = {};

    if (search && search.trim()) {
      const escapedSearch = search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const searchRegex = new RegExp(escapedSearch, 'i');

      filter.$or = [
        { name: searchRegex },
        { code: searchRegex },
        { contactPerson: searchRegex },
        { phone: searchRegex },
        { email: searchRegex },
        { city: searchRegex },
        { materials: searchRegex },
      ];
    }

    if (status) {
      const normalizedStatus = status.trim().toLowerCase();

      if (!['active', 'inactive'].includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: 'Status must be Active or Inactive',
        });
      }

      filter.isActive = normalizedStatus === 'active';
    }

    if (city && city.trim()) {
      filter.city = new RegExp(
        city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
    }

    const suppliers = await Supplier.find(filter)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: suppliers.length,
      suppliers,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch suppliers',
      error: error.message,
    });
  }
};

// Get Single Supplier
const getSupplier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid supplier ID',
      });
    }

    const supplier = await Supplier.findById(req.params.id);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found',
      });
    }

    res.status(200).json({
      success: true,
      supplier,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch supplier',
      error: error.message,
    });
  }
};

// Update Supplier
const updateSupplier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid supplier ID',
      });
    }

    const data = normalizeSupplierData(req.body);

    // Do not allow changing MongoDB's internal ID.
    delete data._id;
    delete data.id;

    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Supplier updated successfully',
      supplier,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Supplier code already exists',
      });
    }

    res.status(400).json({
      success: false,
      message: 'Failed to update supplier',
      error: error.message,
    });
  }
};

// Delete Supplier
const deleteSupplier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid supplier ID',
      });
    }

    const supplier = await Supplier.findById(req.params.id);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found',
      });
    }

    // Preserve supplier history when raw materials reference it.
    const rawMaterial = await RawMaterial.findOne({
      supplier: supplier._id,
    });

    if (rawMaterial) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete supplier because raw material history exists',
      });
    }

    await supplier.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Supplier deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete supplier',
      error: error.message,
    });
  }
};

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplier,
  getSupplierById: getSupplier,
  updateSupplier,
  deleteSupplier,
};