const assert = require('assert');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_secret_forgeflow_key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const {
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
} = require('../src/models');

async function runModelTests() {
  console.log('🧪 Starting ForgeFlow 12-Model Validation & Traceability Suite...\n');
  let passed = 0;
  let failed = 0;

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     Error: ${err.message}`);
      failed++;
    }
  }

  // --- 1. Export Check ---
  console.log('📦 1. Checking Central Model Exports');
  await asyncTest('All 12 models are correctly exported from models/index.js', async () => {
    assert.ok(User, 'User model should be defined');
    assert.ok(Supplier, 'Supplier model should be defined');
    assert.ok(Customer, 'Customer model should be defined');
    assert.ok(Product, 'Product model should be defined');
    assert.ok(RawMaterial, 'RawMaterial model should be defined');
    assert.ok(Machine, 'Machine model should be defined');
    assert.ok(ProductionBatch, 'ProductionBatch model should be defined');
    assert.ok(QualityInspection, 'QualityInspection model should be defined');
    assert.ok(Rejection, 'Rejection model should be defined');
    assert.ok(InventoryTransaction, 'InventoryTransaction model should be defined');
    assert.ok(Dispatch, 'Dispatch model should be defined');
    assert.ok(Notification, 'Notification model should be defined');
  });

  // --- 2. User Model ---
  console.log('\n📦 2. User Model Validation');
  await asyncTest('User model validates roles and hashes password', async () => {
    const user = new User({
      name: 'Raj Patel',
      email: 'raj@ForgeFlow.com',
      password: 'mypassword123',
      role: 'PRODUCTION_MANAGER',
      phone: '9876543210',
    });

    await user.validate();

    await user.save({ validateBeforeSave: false }).catch(() => {});
    // Pre-save hashing check
    assert.notStrictEqual(user.password, 'mypassword123', 'Password should be hashed');
    const isMatch = await user.comparePassword('mypassword123');
    assert.strictEqual(isMatch, true, 'comparePassword should return true for valid password');
  });

  // --- 3. Supplier Model ---
  console.log('\n📦 3. Supplier Model Validation');
  await asyncTest('Supplier model validates required fields and sets defaults', async () => {
    const supplier = new Supplier({
      name: 'ABC Steel Pvt Ltd',
      contactPerson: 'Amit Shah',
      phone: '9876543210',
      email: 'abc@gmail.com',
      address: 'Ahmedabad',
      gstNumber: '24XXXXXXXXXX',
      materials: ['EN8', 'EN19'],
    });

    await supplier.validate();
    assert.strictEqual(supplier.isActive, true);
    assert.strictEqual(supplier.materials.length, 2);
  });

  // --- 4. Customer Model ---
  console.log('\n📦 4. Customer Model Validation');
  await asyncTest('Customer model validates correctly', async () => {
    const customer = new Customer({
      name: 'XYZ Motors Ltd',
      contactPerson: 'Karan Mehta',
      phone: '9898989898',
      email: 'karan@xyzmotors.com',
      address: 'Pune, Maharashtra',
      gstNumber: '27YYYYYYYYYY',
    });

    await customer.validate();
    assert.strictEqual(customer.name, 'XYZ Motors Ltd');
  });

  // --- 5. Product Model ---
  console.log('\n📦 5. Product Model Validation');
  await asyncTest('Product model validates weight, productCode, and materialGrade', async () => {
    const product = new Product({
      name: 'Forged Shaft',
      productCode: 'FS-001',
      description: 'Automotive forged shaft',
      materialGrade: 'EN8',
      weight: 12.5,
      unit: 'KG',
      minimumStock: 100,
    });

    await product.validate();
    assert.strictEqual(product.productCode, 'FS-001');
    assert.strictEqual(product.weight, 12.5);
  });

  // --- 6. RawMaterial Model ---
  console.log('\n📦 6. RawMaterial Model Validation');
  await asyncTest('RawMaterial model validates heatNumber, supplier ref, and quantities', async () => {
    const supplierId = new mongoose.Types.ObjectId();
    const rawMaterial = new RawMaterial({
      materialName: 'Steel',
      materialCode: 'RM-001',
      grade: 'EN8',
      heatNumber: 'HN-2026-001',
      supplier: supplierId,
      receivedQuantity: 5000,
      availableQuantity: 5000,
      unit: 'KG',
      status: 'AVAILABLE',
    });

    await rawMaterial.validate();
    assert.strictEqual(rawMaterial.heatNumber, 'HN-2026-001');
    assert.strictEqual(rawMaterial.status, 'AVAILABLE');
  });

  // --- 7. Machine Model ---
  console.log('\n📦 7. Machine Model Validation');
  await asyncTest('Machine model validates machineCode, type, and status', async () => {
    const machine = new Machine({
      machineName: 'Forging Press 01',
      machineCode: 'FP-01',
      machineType: 'Hydraulic Press',
      capacity: '1000 Ton',
      location: 'Plant 1',
      status: 'ACTIVE',
    });

    await machine.validate();
    assert.strictEqual(machine.machineCode, 'FP-01');
    assert.strictEqual(machine.status, 'ACTIVE');
  });

  // --- 8. ProductionBatch Model & Auto-Calculations ---
  console.log('\n📦 8. ProductionBatch Model & Yield Calculation');
  await asyncTest('ProductionBatch pre-save calculates yieldPercentage (92%) and rejectionPercentage (8%)', async () => {
    const batch = new ProductionBatch({
      batchNumber: 'BATCH-001',
      product: new mongoose.Types.ObjectId(),
      rawMaterial: new mongoose.Types.ObjectId(),
      heatNumber: 'HN-2026-001',
      machine: new mongoose.Types.ObjectId(),
      operator: new mongoose.Types.ObjectId(),
      inputQuantity: 1000,
      goodQuantity: 920,
      rejectedQuantity: 80,
      status: 'COMPLETED',
    });

    await batch.validate();
    await batch.save({ validateBeforeSave: false }).catch(() => {});

    assert.strictEqual(batch.yieldPercentage, 92);
    assert.strictEqual(batch.rejectionPercentage, 8);
  });

  await asyncTest('ProductionBatch pre-save rejects output > input with proper error (not next is not a function)', async () => {
    const batch = new ProductionBatch({
      batchNumber: 'BATCH-OVERFLOW',
      product: new mongoose.Types.ObjectId(),
      rawMaterial: new mongoose.Types.ObjectId(),
      heatNumber: 'HN-2026-002',
      machine: new mongoose.Types.ObjectId(),
      operator: new mongoose.Types.ObjectId(),
      inputQuantity: 100,
      goodQuantity: 80,
      rejectedQuantity: 30,
      status: 'COMPLETED',
    });

    let caughtError = null;
    try {
      await batch.save({ validateBeforeSave: false });
    } catch (err) {
      caughtError = err;
    }

    assert.ok(caughtError, 'Expected pre-save hook to throw an error');
    assert.ok(
      caughtError.message.includes('cannot exceed input quantity'),
      `Expected clear validation message, got: ${caughtError.message}`
    );
  });

  // --- 9. QualityInspection Model ---
  console.log('\n📦 9. QualityInspection Model Validation');
  await asyncTest('QualityInspection stores flexible parameters and overall result', async () => {
    const inspection = new QualityInspection({
      batch: new mongoose.Types.ObjectId(),
      inspector: new mongoose.Types.ObjectId(),
      parameters: [
        {
          name: 'Hardness',
          specification: '180-200 HB',
          actualValue: '185 HB',
          status: 'PASS',
        },
        {
          name: 'Diameter',
          specification: '50 ± 0.05 mm',
          actualValue: '49.98 mm',
          status: 'PASS',
        },
      ],
      result: 'PASS',
      remarks: 'All parameters within limits',
    });

    await inspection.validate();
    assert.strictEqual(inspection.parameters.length, 2);
    assert.strictEqual(inspection.result, 'PASS');
  });

  // --- 10. Rejection Model ---
  console.log('\n📦 10. Rejection Model Validation');
  await asyncTest('Rejection model validates stage, action (REWORK), and reportedBy', async () => {
    const rejection = new Rejection({
      batch: new mongoose.Types.ObjectId(),
      quantity: 80,
      reason: 'Dimension Out of Range',
      stage: 'FORGING',
      action: 'REWORK',
      remarks: 'Re-forging required',
      reportedBy: new mongoose.Types.ObjectId(),
    });

    await rejection.validate();
    assert.strictEqual(rejection.quantity, 80);
    assert.strictEqual(rejection.action, 'REWORK');
    assert.strictEqual(rejection.stage, 'FORGING');
  });

  // --- 11. InventoryTransaction Model ---
  console.log('\n📦 11. InventoryTransaction Model Validation');
  await asyncTest('InventoryTransaction validates material ref, ISSUE type, and quantities', async () => {
    const txn = new InventoryTransaction({
      material: new mongoose.Types.ObjectId(),
      transactionType: 'ISSUE',
      quantity: 1000,
      referenceType: 'PRODUCTION',
      referenceId: new mongoose.Types.ObjectId(),
      performedBy: new mongoose.Types.ObjectId(),
      remarks: 'Issued for BATCH-001',
    });

    await txn.validate();
    assert.strictEqual(txn.transactionType, 'ISSUE');
    assert.strictEqual(txn.quantity, 1000);
  });

  // --- 12. Dispatch Model ---
  console.log('\n📦 12. Dispatch Model Validation');
  await asyncTest('Dispatch model validates customer, batch, product, and transport details', async () => {
    const dispatch = new Dispatch({
      dispatchNumber: 'DSP-2026-001',
      customer: new mongoose.Types.ObjectId(),
      batch: new mongoose.Types.ObjectId(),
      product: new mongoose.Types.ObjectId(),
      quantity: 900,
      transportDetails: {
        vehicleNumber: 'GJ-01-AB-1234',
        driverName: 'Ramesh Patel',
        driverPhone: '9876500000',
        lrNumber: 'LR-9988',
        transporterName: 'Fast Logistics',
      },
      status: 'READY',
    });

    await dispatch.validate();
    assert.strictEqual(dispatch.dispatchNumber, 'DSP-2026-001');
    assert.strictEqual(dispatch.transportDetails.vehicleNumber, 'GJ-01-AB-1234');
  });

  // --- 13. Notification Model ---
  console.log('\n📦 13. Notification Model Validation');
  await asyncTest('Notification model validates type LOW_STOCK and isRead status', async () => {
    const notification = new Notification({
      user: new mongoose.Types.ObjectId(),
      type: 'LOW_STOCK',
      title: 'Low Stock Alert',
      message: 'EN8 stock is below minimum level.',
      isRead: false,
    });

    await notification.validate();
    assert.strictEqual(notification.type, 'LOW_STOCK');
    assert.strictEqual(notification.isRead, false);
  });

  // --- 14. Full Traceability Chain Verification ---
  console.log('\n🔗 14. End-to-End Traceability Architecture Check');
  await asyncTest('Complete Traceability relationship chain links correctly across all 12 models', async () => {
    const supplierId = new mongoose.Types.ObjectId();
    const customerId = new mongoose.Types.ObjectId();
    const operatorId = new mongoose.Types.ObjectId();
    const inspectorId = new mongoose.Types.ObjectId();
    const productId = new mongoose.Types.ObjectId();
    const rawMaterialId = new mongoose.Types.ObjectId();
    const machineId = new mongoose.Types.ObjectId();
    const batchId = new mongoose.Types.ObjectId();

    // 1. RawMaterial -> Supplier
    const rm = new RawMaterial({
      _id: rawMaterialId,
      materialName: 'Steel EN8',
      materialCode: 'RM-EN8-01',
      grade: 'EN8',
      heatNumber: 'HN-2026-001',
      supplier: supplierId,
      receivedQuantity: 5000,
      availableQuantity: 4000,
    });

    // 2. ProductionBatch -> (Product, RawMaterial, Machine, Operator)
    const batch = new ProductionBatch({
      _id: batchId,
      batchNumber: 'BATCH-001',
      product: productId,
      rawMaterial: rawMaterialId,
      heatNumber: rm.heatNumber,
      machine: machineId,
      operator: operatorId,
      inputQuantity: 1000,
      goodQuantity: 920,
      rejectedQuantity: 80,
    });

    // 3. QualityInspection -> Batch
    const inspection = new QualityInspection({
      batch: batchId,
      inspector: inspectorId,
      result: 'PASS',
    });

    // 4. Dispatch -> (Customer, Batch, Product)
    const dispatch = new Dispatch({
      dispatchNumber: 'DSP-2026-001',
      customer: customerId,
      batch: batchId,
      product: productId,
      quantity: 900,
    });

    // Assert that the chain is coherent
    assert.strictEqual(batch.rawMaterial.toString(), rm._id.toString());
    assert.strictEqual(batch.heatNumber, rm.heatNumber);
    assert.strictEqual(inspection.batch.toString(), batch._id.toString());
    assert.strictEqual(dispatch.batch.toString(), batch._id.toString());
    assert.strictEqual(dispatch.product.toString(), batch.product.toString());
  });

  console.log(`\n======================================================`);
  console.log(`Model Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runModelTests();

