const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const QRCode = require('qrcode');

process.env.JWT_SECRET = 'test_secret_forgeflow_key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const {
  User,
  ProductionBatch,
  RawMaterial,
  QualityInspection,
  Rejection,
  Dispatch,
  Machine,
} = require('../src/models');
const { getReverseTraceability } = require('../src/controllers/traceability.controller');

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
    exec: () => Promise.resolve(data),
    then: (resolve, reject) => Promise.resolve(data).then(resolve, reject),
  };
  return query;
}

async function runBlueprintTests() {
  console.log('🧪 Starting ForgeTrack Blueprint Features Integration Suite...\n');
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

  // Create admin token
  const adminUser = new User({
    _id: new mongoose.Types.ObjectId(),
    name: 'Admin Supervisor',
    email: 'supervisor@forgetrack.com',
    role: 'ADMIN',
  });
  const token = adminUser.generateAuthToken();

  // Setup Mongoose mocks for endpoints when running without live MongoDB daemon
  ProductionBatch.aggregate = async () => [
    { totalBatches: 5, totalInput: 5000, totalGood: 4600, totalRejected: 400, monthLabel: '2026-08' },
  ];
  ProductionBatch.countDocuments = async () => 2;
  ProductionBatch.find = () => createMockQuery([
    {
      _id: new mongoose.Types.ObjectId(),
      batchNumber: 'BATCH-001',
      product: { name: 'Forged Shaft', productCode: 'FS-001', materialGrade: 'EN8' },
      heatNumber: 'HN-2026-001',
      inputQuantity: 1000,
      goodQuantity: 920,
      rejectedQuantity: 80,
      yieldPercentage: 92,
      rejectionPercentage: 8,
      machine: { machineName: 'Press-01', machineCode: 'M-01' },
      operator: { name: 'Raj' },
      rawMaterial: {
        materialName: 'Steel EN8',
        grade: 'EN8',
        heatNumber: 'HN-2026-001',
        supplier: { name: 'ABC Steel', contactPerson: 'Amit Shah', phone: '9876543210', gstNumber: '24AAAAA0000A1Z5' },
      },
      status: 'COMPLETED',
      productionDate: new Date(),
    },
  ]);
  ProductionBatch.findOne = () => createMockQuery({
    _id: new mongoose.Types.ObjectId(),
    batchNumber: 'BATCH-001',
    product: { name: 'Forged Shaft', productCode: 'FS-001', materialGrade: 'EN8' },
    heatNumber: 'HN-2026-001',
    inputQuantity: 1000,
    goodQuantity: 920,
    rejectedQuantity: 80,
    yieldPercentage: 92,
    rejectionPercentage: 8,
    machine: { machineName: 'Press-01', machineCode: 'M-01' },
    operator: { name: 'Raj' },
    rawMaterial: {
      materialName: 'Steel EN8',
      grade: 'EN8',
      heatNumber: 'HN-2026-001',
      supplier: { name: 'ABC Steel', contactPerson: 'Amit Shah', phone: '9876543210', gstNumber: '24AAAAA0000A1Z5' },
    },
    status: 'COMPLETED',
    productionDate: new Date(),
  });

  RawMaterial.aggregate = async () => [
    { totalReceivedStock: 10000, totalAvailableStock: 8000, lowStockCount: 1, grade: 'EN8', availableQuantity: 5000, receivedQuantity: 5000, itemCount: 1 },
  ];
  RawMaterial.find = () => createMockQuery([
    {
      materialCode: 'RM-001',
      materialName: 'Steel Bar',
      grade: 'EN8',
      heatNumber: 'HN-2026-001',
      supplier: { name: 'ABC Steel', contactPerson: 'Amit Shah', phone: '9876543210' },
      receivedQuantity: 5000,
      availableQuantity: 4000,
      status: 'AVAILABLE',
      createdAt: new Date(),
    },
  ]);

  QualityInspection.aggregate = async () => [
    { totalInspections: 10, passCount: 9, failCount: 1, holdCount: 0 },
  ];
  QualityInspection.find = () => createMockQuery([
    {
      _id: new mongoose.Types.ObjectId(),
      batch: { batchNumber: 'BATCH-001', product: { name: 'Forged Shaft' } },
      inspector: { name: 'Quality Officer', email: 'quality@forgetrack.com', role: 'QUALITY_MANAGER' },
      result: 'PASS',
      inspectionDate: new Date(),
      remarks: 'Within specification',
      parameters: [
        { name: 'Hardness', specification: '45-50 HRC', actualValue: '48 HRC', status: 'PASS' },
      ],
    },
  ]);

  Rejection.aggregate = async () => [
    { reason: 'Dimension Out of Range', totalQuantity: 80, count: 1, stage: 'FORGING' },
  ];
  Rejection.find = () => createMockQuery([
    {
      _id: new mongoose.Types.ObjectId(),
      quantity: 80,
      reason: 'Dimension Out of Range',
      stage: 'FORGING',
      action: 'REWORK',
      remarks: 'Reheat and reforge',
      reportedBy: { name: 'Quality Officer' },
      createdAt: new Date(),
    },
  ]);

  Machine.aggregate = async () => [
    { status: 'ACTIVE', count: 3 },
  ];

  Dispatch.countDocuments = async () => 3;
  Dispatch.find = () => createMockQuery([
    {
      _id: new mongoose.Types.ObjectId(),
      dispatchNumber: 'DSP-2026-001',
      customer: { name: 'Precision Auto Ltd', contactPerson: 'Vikram', phone: '9123456780' },
      quantity: 500,
      dispatchDate: new Date(),
      status: 'DISPATCHED',
      transportDetails: { transporterName: 'V-Trans', vehicleNumber: 'GJ-01-AB-1234' },
    },
  ]);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  try {
    // --- 1. Dashboard KPIs & Charts ---
    console.log('📦 1. Dashboard Analytics & KPIs');

    await asyncTest('GET /api/dashboard/kpis without auth is protected (401)', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/dashboard/kpis',
        method: 'GET',
      });
      assert.strictEqual(res.status, 401);
    });

    await asyncTest('GET /api/dashboard/kpis returns aggregated stats structure', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/dashboard/kpis',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.data.production);
      assert.ok(res.body.data.inventory);
      assert.ok(res.body.data.quality);
      assert.ok(res.body.data.dispatch);
    });

    await asyncTest('GET /api/dashboard/charts returns chart datasets', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/dashboard/charts',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.productionTrend));
      assert.ok(Array.isArray(res.body.data.rejectionByReason));
      assert.ok(Array.isArray(res.body.data.rejectionByStage));
      assert.ok(Array.isArray(res.body.data.stockByGrade));
      assert.ok(Array.isArray(res.body.data.machineStatus));
    });

    // --- 2. Batch QR Code Generation ---
    console.log('\n📦 2. Batch QR Code Generation');

    await asyncTest('QRCode package generates valid Base64 Data URL for batch payload', async () => {
      const qrPayload = {
        app: 'ForgeTrack',
        batchNumber: 'BATCH-001',
        product: 'Forged Shaft',
        heatNumber: 'HN-2026-001',
        yieldPercentage: 92,
        status: 'COMPLETED',
      };

      const qrDataUrl = await QRCode.toDataURL(JSON.stringify(qrPayload));
      assert.ok(qrDataUrl.startsWith('data:image/png;base64,'));
    });

    // --- 3. Reverse Traceability Engine ---
    console.log('\n📦 3. Reverse Traceability (Customer Complaint & Root Cause)');

    await asyncTest('Reverse Traceability resolves Batch and Supplier origin by heat number', async () => {
      const req = { query: { heatNumber: 'HN-2026-001' } };
      let responseData, responseCode;
      const res = {
        status: (code) => {
          responseCode = code;
          return {
            json: (data) => {
              responseData = data;
            },
          };
        },
      };

      await getReverseTraceability(req, res, () => {});

      assert.strictEqual(responseCode, 200);
      assert.strictEqual(responseData.success, true);
      assert.strictEqual(responseData.data.rootCauseOrigin[0].batchNumber, 'BATCH-001');
      assert.strictEqual(responseData.data.rootCauseOrigin[0].rawMaterialOrigin.supplierName, 'ABC Steel');
      assert.strictEqual(responseData.data.rootCauseOrigin[0].heatNumber, 'HN-2026-001');
    });

    // --- 4. Reports & Exports ---
    console.log('\n📦 4. Reports Engine & Excel / PDF Exports');

    await asyncTest('GET /api/reports/production returns JSON production summary', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/reports/production',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.summary);
      assert.ok(Array.isArray(res.body.data));
    });

    await asyncTest('GET /api/reports/inventory returns JSON inventory summary', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/reports/inventory',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.summary);
      assert.ok(Array.isArray(res.body.data));
    });

    await asyncTest('GET /api/reports/quality returns JSON quality summary', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/reports/quality',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.summary);
      assert.ok(Array.isArray(res.body.data));
    });

    await asyncTest('GET /api/reports/export/excel?type=production returns Excel stream', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/reports/export/excel?type=production',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('spreadsheetml.sheet'));
      assert.ok(Buffer.isBuffer(res.body));
      assert.ok(res.body.length > 0);
    });

    await asyncTest('GET /api/reports/export/pdf/traceability/BATCH-001 returns PDF stream', async () => {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/reports/export/pdf/traceability/BATCH-001',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.strictEqual(res.status, 200);
      assert.ok(res.headers['content-type'].includes('application/pdf'));
      assert.ok(Buffer.isBuffer(res.body));
      assert.ok(res.body.length > 0);
    });

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n======================================================`);
  console.log(`Blueprint Features Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runBlueprintTests();

