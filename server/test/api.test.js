const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_secret_forgeflow_key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const CompanySettings = require('../src/models/companySettings.model');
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

function makeRequest(server, options, requestBody = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(chunks);
        const contentType = res.headers['content-type'] || '';
        if (contentType.includes('application/json')) {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(buffer.toString()) });
          } catch (e) {
            resolve({ status: res.statusCode, headers: res.headers, body: buffer.toString() });
          }
        } else {
          resolve({ status: res.statusCode, headers: res.headers, body: buffer });
        }
      });
    });

    req.on('error', reject);

    if (requestBody) {
      req.write(typeof requestBody === 'string' ? requestBody : JSON.stringify(requestBody));
    }
    req.end();
  });
}

function createMockQuery(data) {
  const query = {
    populate: () => query,
    sort: () => query,
    select: () => query,
    limit: () => query,
    skip: () => query,
    lean: () => query,
    exec: () => Promise.resolve(data),
    then: (resolve, reject) => Promise.resolve(data).then(resolve, reject),
  };
  return query;
}

async function runApiTests() {
  console.log('🧪 Starting ForgeFlow Complete API & CRUD Route Suite...\n');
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

  // Generate tokens for various roles
  const adminUser = new User({ _id: new mongoose.Types.ObjectId(), name: 'Admin', role: 'ADMIN' });
  const prodManager = new User({ _id: new mongoose.Types.ObjectId(), name: 'Prod Mgr', role: 'PRODUCTION_MANAGER' });
  const qualityManager = new User({ _id: new mongoose.Types.ObjectId(), name: 'QC Mgr', role: 'QUALITY_MANAGER' });
  const storeManager = new User({ _id: new mongoose.Types.ObjectId(), name: 'Store Mgr', role: 'STORE_MANAGER' });
  const operator = new User({ _id: new mongoose.Types.ObjectId(), name: 'Operator', role: 'OPERATOR' });

  const adminToken = adminUser.generateAuthToken();
  const prodToken = prodManager.generateAuthToken();
  const qcToken = qualityManager.generateAuthToken();
  const storeToken = storeManager.generateAuthToken();
  const operatorToken = operator.generateAuthToken();

  // Setup Model mocks
  Supplier.find = () => createMockQuery([{ name: 'ABC Steel Ltd', supplierCode: 'SUP-001', materialTypes: ['EN8'] }]);
  Supplier.countDocuments = async () => 1;

  Customer.find = () => createMockQuery([{ name: 'Precision Auto Ltd', customerCode: 'CUST-001' }]);
  Customer.countDocuments = async () => 1;

  Product.find = () => createMockQuery([{ name: 'Forged Shaft', productCode: 'FS-001', materialGrade: 'EN8' }]);
  Product.countDocuments = async () => 1;

  Machine.find = () => createMockQuery([{ machineName: 'Forging Press 01', machineCode: 'M-01', status: 'ACTIVE' }]);
  Machine.countDocuments = async () => 1;

  RawMaterial.find = () => createMockQuery([{ materialName: 'Steel Bar', materialCode: 'RM-001', grade: 'EN8', heatNumber: 'HN-2026-001', supplier: { name: 'ABC Steel' } }]);
  RawMaterial.countDocuments = async () => 1;

  User.find = () => createMockQuery([{ name: 'Raj', email: 'raj@ForgeFlow.com', role: 'PRODUCTION_MANAGER' }]);
  User.countDocuments = async () => 1;

  Notification.find = () => createMockQuery([{ title: 'Low Stock Alert', type: 'LOW_STOCK', isRead: false }]);
  Notification.countDocuments = async () => 1;

  InventoryTransaction.find = () => createMockQuery([{ type: 'RECEIVE', quantity: 5000 }]);
  InventoryTransaction.countDocuments = async () => 1;

  let mockCompanyDoc = { companyName: 'ForgeFlow Manufacturing', city: 'Rajkot', state: 'Gujarat' };
  CompanySettings.findOne = () => ({
    lean: () => Promise.resolve(mockCompanyDoc),
  });
  CompanySettings.findOneAndUpdate = async (_filter, update) => {
    mockCompanyDoc = { ...mockCompanyDoc, ...update.$set, updatedAt: new Date() };
    return mockCompanyDoc;
  };

  ProductionBatch.find = () => createMockQuery([{ batchNumber: 'BATCH-001', heatNumber: 'HN-2026-001', product: { name: 'Forged Shaft' } }]);
  ProductionBatch.countDocuments = async () => 1;
  ProductionBatch.findOne = () => createMockQuery({
    _id: new mongoose.Types.ObjectId(),
    batchNumber: 'BATCH-001',
    product: { name: 'Forged Shaft', productCode: 'FS-001' },
    rawMaterial: { materialName: 'Steel EN8', grade: 'EN8', heatNumber: 'HN-2026-001', supplier: { name: 'ABC Steel' } },
    machine: { machineName: 'Press 01', machineCode: 'M-01' },
    operator: { name: 'Raj', role: 'OPERATOR' },
    inputQuantity: 1000,
    goodQuantity: 920,
    rejectedQuantity: 80,
    yieldPercentage: 92,
    rejectionPercentage: 8,
    status: 'COMPLETED',
    productionDate: new Date(),
  });

  QualityInspection.find = () => createMockQuery([
    { _id: new mongoose.Types.ObjectId(), result: 'PASS', remarks: 'Passed quality specs', parameters: [] },
  ]);

  Rejection.find = () => createMockQuery([
    { _id: new mongoose.Types.ObjectId(), reason: 'Dimension issue', quantity: 80, stage: 'FORGING', action: 'REWORK' },
  ]);

  Dispatch.find = () => createMockQuery([
    { _id: new mongoose.Types.ObjectId(), dispatchNumber: 'DSP-001', quantity: 500, status: 'DISPATCHED', customer: { name: 'Precision Auto' } },
  ]);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  try {
    // 1. Supplier API
    console.log('📦 1. Supplier API Routes');
    await asyncTest('GET /api/suppliers returns supplier list', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/suppliers',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 2. Customer API
    console.log('\n📦 2. Customer API Routes');
    await asyncTest('GET /api/customers returns customer list', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/customers',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 3. Product API
    console.log('\n📦 3. Product API Routes');
    await asyncTest('GET /api/products returns product list', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/products',
        method: 'GET',
        headers: { Authorization: `Bearer ${prodToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 4. Raw Material API & Role Protection
    console.log('\n📦 4. Raw Material API Routes & Role Protection');
    await asyncTest('GET /api/raw-materials allowed for STORE_MANAGER', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/raw-materials',
        method: 'GET',
        headers: { Authorization: `Bearer ${storeToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 5. Machine API
    console.log('\n📦 5. Machine Management Routes');
    await asyncTest('GET /api/machines returns machine fleet list', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/machines',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 6. Production Batch API & Yield Protection
    console.log('\n📦 6. Production Batch Routes');
    await asyncTest('GET /api/batches returns batch list with filters', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/batches',
        method: 'GET',
        headers: { Authorization: `Bearer ${prodToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 7. Quality Inspection API
    console.log('\n📦 7. Quality Inspection Routes');
    await asyncTest('GET /api/quality-inspections accessible for QUALITY_MANAGER', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/quality-inspections',
        method: 'GET',
        headers: { Authorization: `Bearer ${qcToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 8. Rejection API
    console.log('\n📦 8. Rejection Tracking Routes');
    await asyncTest('GET /api/rejections returns rejections summary', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/rejections',
        method: 'GET',
        headers: { Authorization: `Bearer ${qcToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 9. Inventory Transactions API
    console.log('\n📦 9. Inventory Transaction Routes');
    await asyncTest('GET /api/inventory-transactions returns stock audit logs', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/inventory-transactions',
        method: 'GET',
        headers: { Authorization: `Bearer ${storeToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 10. Dispatch API
    console.log('\n📦 10. Dispatch API Routes');
    await asyncTest('GET /api/dispatches returns dispatches', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/dispatches',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 11. Notification API
    console.log('\n📦 11. Notification API Routes');
    await asyncTest('GET /api/notifications returns user alerts', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/notifications',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 12. Forward Traceability API
    console.log('\n📦 12. Forward Traceability API Route');
    await asyncTest('GET /api/traceability/batch/BATCH-001 returns complete Forward Traceability payload', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/traceability/batch/BATCH-001',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.batchInfo.batchNumber, 'BATCH-001');
      assert.strictEqual(res.body.data.timelineSummary.supplierName, 'ABC Steel');
      assert.strictEqual(res.body.data.timelineSummary.heatNumber, 'HN-2026-001');
    });

    await asyncTest('Traceability reports HOLD inspection as HOLD and excludes CANCELLED dispatches', async () => {
      const origQcFind = QualityInspection.find;
      const origDispFind = Dispatch.find;
      QualityInspection.find = () => createMockQuery([{ result: 'HOLD', parameters: [] }]);
      Dispatch.find = () =>
        createMockQuery([
          { dispatchNumber: 'DSP-1', quantity: 200, status: 'DELIVERED', customer: { name: 'A' } },
          { dispatchNumber: 'DSP-2', quantity: 300, status: 'CANCELLED', customer: { name: 'B' } },
        ]);
      try {
        const res = await makeRequest(server, {
          hostname: 'localhost',
          port,
          path: '/api/traceability/batch/BATCH-001',
          method: 'GET',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.data.timelineSummary.overallQuality, 'HOLD');
        assert.strictEqual(res.body.data.dispatchSummary.totalDispatchedQuantity, 200);
      } finally {
        QualityInspection.find = origQcFind;
        Dispatch.find = origDispFind;
      }
    });

    // 13. Reverse Traceability by Heat Number
    console.log('\n📦 13. Reverse Traceability by Heat Number API');
    await asyncTest('GET /api/traceability/heat/HN-2026-001 returns derived batches & dispatches', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/traceability/heat/HN-2026-001',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 14. User Management Admin API
    console.log('\n📦 14. User Management & Admin RBAC');
    await asyncTest('GET /api/users is blocked for OPERATOR (403 Forbidden)', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/users',
        method: 'GET',
        headers: { Authorization: `Bearer ${operatorToken}` },
      });
      assert.strictEqual(res.status, 403);
    });

    await asyncTest('GET /api/users is permitted for ADMIN (200 OK)', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/users',
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
    });

    // 15. Company Settings Admin-Only RBAC
    console.log('\n📦 15. Company Settings & Admin-Only RBAC');
    await asyncTest('GET /api/settings/company is allowed for OPERATOR (200 OK)', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/settings/company',
        method: 'GET',
        headers: { Authorization: `Bearer ${operatorToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.company.companyName, 'ForgeFlow Manufacturing');
    });

    await asyncTest('PUT /api/settings/company is blocked for OPERATOR (403 Forbidden)', async () => {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/settings/company',
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${operatorToken}`,
          },
        },
        { companyName: 'Hacked Corp' }
      );
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.success, false);
    });

    await asyncTest('PUT /api/settings/company is blocked for PRODUCTION_MANAGER (403 Forbidden)', async () => {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/settings/company',
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${prodToken}`,
          },
        },
        { companyName: 'Unauthorized Corp' }
      );
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.success, false);
    });

    await asyncTest('POST /api/settings/company/reset is blocked for STORE_MANAGER (403 Forbidden)', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/settings/company/reset',
        method: 'POST',
        headers: { Authorization: `Bearer ${storeToken}` },
      });
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.success, false);
    });

    await asyncTest('PUT /api/settings/company is permitted for ADMIN (200 OK)', async () => {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/settings/company',
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
        },
        { companyName: 'ForgeFlow Industries', city: 'Ahmedabad', state: 'Gujarat', gst: '24abcde1234f1z5' }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.company.companyName, 'ForgeFlow Industries');
      assert.strictEqual(res.body.data.company.gst, '24ABCDE1234F1Z5');
    });

    await asyncTest('POST /api/settings/company/reset is permitted for ADMIN (200 OK)', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/settings/company/reset',
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.company.companyName, 'ForgeFlow Manufacturing');
    });

    // 16. Global Search API
    console.log('\n📦 16. Global Search API');
    await asyncTest('GET /api/search without token responds 401', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/search?q=BATCH',
        method: 'GET',
      });
      assert.strictEqual(res.status, 401);
    });

    await asyncTest('GET /api/search with 1 char returns empty result set cleanly', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/search?q=a',
        method: 'GET',
        headers: { Authorization: `Bearer ${operatorToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.total, 0);
    });

    await asyncTest('GET /api/search returns grouped matches across modules and handles regex characters', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/search?q=' + encodeURIComponent('BATCH-001 (EN8)+'),
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.batches));
      assert.ok(Array.isArray(res.body.data.materials));
      assert.ok(Array.isArray(res.body.data.products));
      assert.ok(Array.isArray(res.body.data.suppliers));
      assert.ok(Array.isArray(res.body.data.customers));
      assert.ok(Array.isArray(res.body.data.machines));
      assert.ok(Array.isArray(res.body.data.dispatches));
      assert.ok(typeof res.body.total === 'number');
    });

    await asyncTest('GET /api/search hides sensitive business records for OPERATOR', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/search?q=Steel',
        method: 'GET',
        headers: { Authorization: `Bearer ${operatorToken}` },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.customers.length, 0);
      assert.strictEqual(res.body.data.suppliers.length, 0);
      assert.strictEqual(res.body.data.dispatches.length, 0);
      assert.strictEqual(res.body.data.materials.length, 0);
    });

    // 17. Operator Least-Privilege RBAC on Business Data
    console.log('\n📦 17. Operator RBAC on Sensitive Business Routes');
    for (const restrictedPath of [
      '/api/customers',
      '/api/suppliers',
      '/api/reports/production',
      '/api/dispatches',
      '/api/inventory-transactions',
      '/api/raw-materials',
      '/api/traceability/reverse?heatNumber=HN-2026-001',
    ]) {
      await asyncTest(`GET ${restrictedPath} is blocked for OPERATOR (403 Forbidden)`, async () => {
        const res = await makeRequest(server, {
          hostname: 'localhost',
          port,
          path: restrictedPath,
          method: 'GET',
          headers: { Authorization: `Bearer ${operatorToken}` },
        });
        assert.strictEqual(res.status, 403);
        assert.strictEqual(res.body.success, false);
      });
    }

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n======================================================`);
  console.log(`API & CRUD Route Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runApiTests();
