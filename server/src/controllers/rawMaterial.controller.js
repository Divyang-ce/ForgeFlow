const RawMaterial = require('../models/rawMaterial.model');
const Supplier = require('../models/supplier.model');
const InventoryTransaction = require('../models/inventoryTransaction.model');
const ProductionBatch = require('../models/productionBatch.model');

// ============================================================
// Helper: Validate ObjectId
// ============================================================
const mongoose = require('mongoose');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// ============================================================
// Helper: Update Material Status
// ============================================================
const updateMaterialStatus = (rawMaterial) => {
  if (rawMaterial.availableQuantity <= 0) {
    rawMaterial.availableQuantity = 0;
    rawMaterial.status = 'CONSUMED';
  } else if (
    rawMaterial.availableQuantity < rawMaterial.receivedQuantity
  ) {
    rawMaterial.status = 'PARTIALLY_USED';
  } else {
    rawMaterial.status = 'AVAILABLE';
  }
};

// ============================================================
// Create Raw Material
// POST /api/raw-materials
// ============================================================
const createRawMaterial = async (req, res) => {
  try {
    const {
      materialName,
      materialCode,
      grade,
      heatNumber,
      supplier,
      receivedQuantity,
      minStock,
      location,
      unit,
      receivedDate,
    } = req.body;

    // Validate required fields
    if (
      !materialName?.trim() ||
      !materialCode?.trim() ||
      !grade?.trim() ||
      !heatNumber?.trim() ||
      !supplier
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Material name, material code, grade, heat number and supplier are required',
      });
    }

    // Validate supplier ID
    if (!isValidObjectId(supplier)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid supplier ID',
      });
    }

    // Validate received quantity
    const quantity = Number(receivedQuantity);

    if (
      receivedQuantity === undefined ||
      receivedQuantity === null ||
      receivedQuantity === '' ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Received quantity must be greater than 0',
      });
    }

    // Validate minimum stock
    const minimumStock =
      minStock === undefined || minStock === ''
        ? 500
        : Number(minStock);

    if (!Number.isFinite(minimumStock) || minimumStock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Minimum stock must be a valid non-negative number',
      });
    }

    // Validate supplier
    const supplierExists = await Supplier.findById(supplier);

    if (!supplierExists) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found',
      });
    }

    // Create material
    // Initial available stock equals received quantity.
    // Do not create a second RECEIVE transaction for this opening stock.
    const material = await RawMaterial.create({
      materialName: materialName.trim(),
      materialCode: materialCode.trim().toUpperCase(),
      grade: grade.trim().toUpperCase(),
      heatNumber: heatNumber.trim().toUpperCase(),
      supplier: supplierExists._id,

      receivedQuantity: quantity,
      availableQuantity: quantity,

      minStock: minimumStock,
      location: location?.trim() || 'Main Warehouse',

      unit: unit?.trim()?.toUpperCase() || 'KG',
      receivedDate: receivedDate || new Date(),
      status: 'AVAILABLE',
    });

    const populatedMaterial = await RawMaterial.findById(material._id)
      .populate('supplier', 'name code contactPerson phone email');

    return res.status(201).json({
      success: true,
      message: 'Raw material created successfully',
      material: populatedMaterial,
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0];

      return res.status(409).json({
        success: false,
        message:
          duplicateField === 'materialCode'
            ? 'Material code already exists'
            : 'Heat number already exists',
      });
    }

    return res.status(400).json({
      success: false,
      message: 'Failed to create raw material',
      error: error.message,
    });
  }
};

// ============================================================
// Get All Raw Materials
// GET /api/raw-materials
// Supports: search, grade, status, supplier, location
// ============================================================
const getRawMaterials = async (req, res) => {
  try {
    const {
      search,
      grade,
      status,
      supplier,
      location,
    } = req.query;

    const filter = {};

    // Search material name, code and heat number
    if (search?.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&'
      );

      filter.$or = [
        {
          materialName: {
            $regex: escapedSearch,
            $options: 'i',
          },
        },
        {
          materialCode: {
            $regex: escapedSearch,
            $options: 'i',
          },
        },
        {
          grade: {
            $regex: escapedSearch,
            $options: 'i',
          },
        },
        {
          heatNumber: {
            $regex: escapedSearch,
            $options: 'i',
          },
        },
        {
          location: {
            $regex: escapedSearch,
            $options: 'i',
          },
        },
      ];
    }

    if (grade?.trim()) {
      filter.grade = grade.trim().toUpperCase();
    }

    if (status?.trim()) {
      const allowedStatuses = [
        'AVAILABLE',
        'PARTIALLY_USED',
        'CONSUMED',
        'HOLD',
        'REJECTED',
      ];

      const normalizedStatus = status.trim().toUpperCase();

      if (!allowedStatuses.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid raw material status',
        });
      }

      filter.status = normalizedStatus;
    }

    if (supplier) {
      if (!isValidObjectId(supplier)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid supplier ID',
        });
      }

      filter.supplier = supplier;
    }

    if (location?.trim()) {
      filter.location = {
        $regex: location.trim().replace(
          /[.*+?^${}()|[\]\\]/g,
          '\\$&'
        ),
        $options: 'i',
      };
    }

    const materials = await RawMaterial.find(filter)
      .populate('supplier', 'name code contactPerson phone email')
      .sort({ receivedDate: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: materials.length,
      materials,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch raw materials',
      error: error.message,
    });
  }
};

// ============================================================
// Get Single Raw Material
// GET /api/raw-materials/:id
// ============================================================
const getRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid raw material ID',
      });
    }

    const material = await RawMaterial.findById(id).populate(
      'supplier',
      'name code contactPerson phone email address city state gstNumber'
    );

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Raw material not found',
      });
    }

    return res.status(200).json({
      success: true,
      material,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch raw material',
      error: error.message,
    });
  }
};

// ============================================================
// Update Raw Material
// PUT /api/raw-materials/:id
// ============================================================
const updateRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid raw material ID',
      });
    }

    const existingMaterial = await RawMaterial.findById(id);

    if (!existingMaterial) {
      return res.status(404).json({
        success: false,
        message: 'Raw material not found',
      });
    }

    // Stock fields must only be changed through transactions.
    const allowedFields = [
      'materialName',
      'materialCode',
      'grade',
      'heatNumber',
      'supplier',
      'minStock',
      'location',
      'unit',
      'receivedDate',
    ];

    const updateData = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    // Normalize string fields
    if (updateData.materialName !== undefined) {
      updateData.materialName = String(updateData.materialName).trim();

      if (!updateData.materialName) {
        return res.status(400).json({
          success: false,
          message: 'Material name cannot be empty',
        });
      }
    }

    if (updateData.materialCode !== undefined) {
      updateData.materialCode = String(updateData.materialCode)
        .trim()
        .toUpperCase();

      if (!updateData.materialCode) {
        return res.status(400).json({
          success: false,
          message: 'Material code cannot be empty',
        });
      }
    }

    if (updateData.grade !== undefined) {
      updateData.grade = String(updateData.grade).trim().toUpperCase();

      if (!updateData.grade) {
        return res.status(400).json({
          success: false,
          message: 'Material grade cannot be empty',
        });
      }
    }

    if (updateData.heatNumber !== undefined) {
      updateData.heatNumber = String(updateData.heatNumber)
        .trim()
        .toUpperCase();

      if (!updateData.heatNumber) {
        return res.status(400).json({
          success: false,
          message: 'Heat number cannot be empty',
        });
      }
    }

    if (updateData.supplier !== undefined) {
      if (!isValidObjectId(updateData.supplier)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid supplier ID',
        });
      }

      const supplierExists = await Supplier.findById(updateData.supplier);

      if (!supplierExists) {
        return res.status(404).json({
          success: false,
          message: 'Supplier not found',
        });
      }
    }

    if (updateData.minStock !== undefined) {
      const minimumStock = Number(updateData.minStock);

      if (
        updateData.minStock === '' ||
        !Number.isFinite(minimumStock) ||
        minimumStock < 0
      ) {
        return res.status(400).json({
          success: false,
          message: 'Minimum stock must be a valid non-negative number',
        });
      }

      updateData.minStock = minimumStock;
    }

    if (updateData.location !== undefined) {
      updateData.location = String(updateData.location).trim();

      if (!updateData.location) {
        return res.status(400).json({
          success: false,
          message: 'Warehouse location cannot be empty',
        });
      }
    }

    if (updateData.unit !== undefined) {
      updateData.unit = String(updateData.unit).trim().toUpperCase();

      if (!updateData.unit) {
        return res.status(400).json({
          success: false,
          message: 'Unit cannot be empty',
        });
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update',
      });
    }

    // Heat number and unit carry meaning that other records depend on, so they
    // can only be corrected while the material has not been used yet:
    //  - production batches COPY the heat number when they are created, so
    //    changing it later would break traceability for those batches
    //  - changing the unit (e.g. KG to TON) would silently change what every
    //    stored quantity means
    const heatNumberChanging =
      updateData.heatNumber !== undefined &&
      updateData.heatNumber !== existingMaterial.heatNumber;

    const unitChanging =
      updateData.unit !== undefined &&
      updateData.unit !== existingMaterial.unit;

    if (heatNumberChanging || unitChanging) {
      const usedInBatch = await ProductionBatch.findOne({
        rawMaterial: existingMaterial._id,
      });

      if (heatNumberChanging && usedInBatch) {
        return res.status(400).json({
          success: false,
          message:
            'Heat number cannot be changed because this material is already used in a production batch. Batches keep their own heat number record.',
        });
      }

      if (unitChanging) {
        const hasTransactions = await InventoryTransaction.findOne({
          material: existingMaterial._id,
        });

        if (usedInBatch || hasTransactions) {
          return res.status(400).json({
            success: false,
            message:
              'Unit cannot be changed because this material already has stock movements.',
          });
        }
      }
    }

    Object.assign(existingMaterial, updateData);

    await existingMaterial.save();

    const updatedMaterial = await RawMaterial.findById(existingMaterial._id)
      .populate('supplier', 'name code contactPerson phone email');

    return res.status(200).json({
      success: true,
      message: 'Raw material updated successfully',
      material: updatedMaterial,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Material code or heat number already exists',
      });
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors)
          .map((item) => item.message)
          .join('. '),
        error: error.message,
      });
    }

    return res.status(400).json({
      success: false,
      message: 'Failed to update raw material',
      error: error.message,
    });
  }
};

// ============================================================
// Delete Raw Material
// DELETE /api/raw-materials/:id
// ============================================================
const deleteRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid raw material ID',
      });
    }

    const material = await RawMaterial.findById(id);

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Raw material not found',
      });
    }

    // Prevent deleting materials with transaction history
    const inventoryTransaction = await InventoryTransaction.findOne({
      material: material._id,
    });

    if (inventoryTransaction) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete raw material because inventory transaction history exists',
      });
    }

    // Prevent deleting materials used in production
    const productionBatch = await ProductionBatch.findOne({
      rawMaterial: material._id,
    });

    if (productionBatch) {
      return res.status(400).json({
        success: false,
        message:
          'Cannot delete raw material because it is used in a production batch',
      });
    }

    await material.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Raw material deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete raw material',
      error: error.message,
    });
  }
};

// ============================================================
// Get Low Stock Raw Materials
// GET /api/raw-materials/alerts/low-stock
// ============================================================
const getLowStockMaterials = async (req, res) => {
  try {
    const lowStock = await RawMaterial.find({
      $expr: {
        $lte: ['$availableQuantity', '$minStock'],
      },
      status: {
        $in: ['AVAILABLE', 'PARTIALLY_USED'],
      },
    })
      .populate('supplier', 'name code phone')
      .sort({ availableQuantity: 1 });

    return res.status(200).json({
      success: true,
      count: lowStock.length,
      materials: lowStock,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch low stock materials',
      error: error.message,
    });
  }
};

// ============================================================
// Exports
// ============================================================
module.exports = {
  createRawMaterial,
  getRawMaterials,
  getRawMaterial,
  getRawMaterialById: getRawMaterial,
  updateRawMaterial,
  deleteRawMaterial,
  getLowStockMaterials,
};