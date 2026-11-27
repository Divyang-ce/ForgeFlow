const User = require('./user.model');
const Supplier = require('./supplier.model');
const Customer = require('./customer.model');
const Product = require('./product.model');
const RawMaterial = require('./rawMaterial.model');
const Machine = require('./machine.model');
const ProductionBatch = require('./productionBatch.model');
const QualityInspection = require('./qualityInspection.model');
const Rejection = require('./rejection.model');
const InventoryTransaction = require('./inventoryTransaction.model');
const Dispatch = require('./dispatch.model');
const Notification = require('./notification.model');

module.exports = {
  User,
  Supplier,
  Customer,
  Product,
  RawMaterial,
  Machine,
  ProductionBatch,
  QualityInspection,
  Rejection,
  InventoryTransaction,
  Dispatch,
  Notification,
};

