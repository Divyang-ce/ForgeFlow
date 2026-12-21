const {
  ProductionBatch,
  RawMaterial,
  Product,
  Supplier,
  Customer,
  Machine,
  Dispatch,
} = require('../models');

// Escape special regex characters to prevent regex errors or ReDoS.
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/search?q=<query>&limit=<n>
const globalSearch = async (req, res, next) => {
  try {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (rawQuery.length < 2) {
      return res.status(200).json({
        success: true,
        query: rawQuery,
        total: 0,
        data: {
          batches: [],
          materials: [],
          products: [],
          suppliers: [],
          customers: [],
          machines: [],
          dispatches: [],
        },
      });
    }

    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 10)
      : 5;

    const regex = new RegExp(escapeRegex(rawQuery), 'i');
    const role = (req.user?.role || '').toUpperCase();
    const isOperator = role === 'OPERATOR';
    const canViewCustomers = ['ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER'].includes(role);

    const [
      batches,
      materials,
      products,
      suppliers,
      customers,
      machines,
      dispatches,
    ] = await Promise.all([
      ProductionBatch.find({
        $or: [{ batchNumber: regex }, { heatNumber: regex }],
      })
        .populate('product', 'name productCode')
        .select('batchNumber heatNumber status product')
        .limit(limit)
        .lean(),

      isOperator
        ? Promise.resolve([])
        : RawMaterial.find({
            $or: [
              { materialName: regex },
              { materialCode: regex },
              { grade: regex },
              { heatNumber: regex },
            ],
          })
            .select('materialName materialCode grade heatNumber availableQuantity unit status')
            .limit(limit)
            .lean(),

      Product.find({
        $or: [
          { name: regex },
          { productCode: regex },
          { materialGrade: regex },
        ],
      })
        .select('name productCode materialGrade category isActive')
        .limit(limit)
        .lean(),

      isOperator
        ? Promise.resolve([])
        : Supplier.find({
            $or: [{ name: regex }, { code: regex }, { contactPerson: regex }],
          })
            .select('name code city contactPerson isActive')
            .limit(limit)
            .lean(),

      canViewCustomers
        ? Customer.find({
            $or: [
              { name: regex },
              { contactPerson: regex },
              { gstNumber: regex },
            ],
          })
            .select('name contactPerson gstNumber isActive')
            .limit(limit)
            .lean()
        : Promise.resolve([]),

      Machine.find({
        $or: [
          { machineName: regex },
          { machineCode: regex },
          { location: regex },
        ],
      })
        .select('machineName machineCode machineType status')
        .limit(limit)
        .lean(),

      isOperator
        ? Promise.resolve([])
        : Dispatch.find({
            $or: [
              { dispatchNumber: regex },
              { 'transportDetails.vehicleNumber': regex },
              { 'transportDetails.lrNumber': regex },
            ],
          })
            .populate('customer', 'name')
            .populate('batch', 'batchNumber')
            .select('dispatchNumber status quantity customer batch')
            .limit(limit)
            .lean(),
    ]);

    const total =
      batches.length +
      materials.length +
      products.length +
      suppliers.length +
      customers.length +
      machines.length +
      dispatches.length;

    return res.status(200).json({
      success: true,
      query: rawQuery,
      total,
      data: {
        batches,
        materials,
        products,
        suppliers,
        customers,
        machines,
        dispatches,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  globalSearch,
};
