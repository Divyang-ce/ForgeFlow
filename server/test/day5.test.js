const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_secret_forgeflow_key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const {
  User,
  Notification,
  ProductionBatch,
  QualityInspection,
  Rejection,
  InventoryTransaction,
} = require('../src/models');
const RawMaterial = require('../src/models/rawMaterial.model');

function request(port, { method = 'GET', path, token, body }) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: 'localhost',
        port,
        path,
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
            : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          let parsed = data;
          try { parsed = JSON.parse(data); } catch (e) { /* not json */ }
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

// Mongoose queries can be awaited directly OR chained with .populate()
const chain = (value) => {
  const o = { populate: () => o, then: (res, rej) => Promise.resolve(value).then(res, rej) };
  return o;
};

function fakeConnected() {
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
}
function restoreConnection() {
  delete mongoose.connection.readyState;
}
const tick = () => new Promise((r) => setTimeout(r, 25));

async function run() {
  console.log('🧪 Day 5: Edit rules for materials, inspections and rejections\n');
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}\n     Error: ${err.message}`);
      failed++;
    } finally {
      restoreConnection();
    }
  }

  const tokenFor = (role) =>
    new User({ _id: new mongoose.Types.ObjectId(), name: role, email: `${role}@x.com`, role }).generateAuthToken();
  const tokens = {
    admin: tokenFor('ADMIN'),
    store: tokenFor('STORE_MANAGER'),
    quality: tokenFor('QUALITY_MANAGER'),
    production: tokenFor('PRODUCTION_MANAGER'),
    operator: tokenFor('OPERATOR'),
  };

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const call = (role, opts) => request(port, { token: tokens[role], ...opts });

  const id = () => new mongoose.Types.ObjectId();

  // ====================================================================
  console.log('📦 1. PUT /api/raw-materials/:id');

  const makeMaterial = (extra = {}) => ({
    _id: id(), materialName: 'EN8 Steel', materialCode: 'EN8-001', grade: 'EN8', heatNumber: 'HEAT-1',
    unit: 'KG', minStock: 50, location: 'Warehouse A', availableQuantity: 500, receivedQuantity: 500,
    saved: false, async save() { this.saved = true; }, ...extra,
  });
  const useMaterial = (m, { batch = null, transaction = null } = {}) => {
    RawMaterial.findById = () => chain(m);
    ProductionBatch.findOne = async () => batch;
    InventoryTransaction.findOne = async () => transaction;
  };
  const putMaterial = (m, body, role = 'admin') =>
    call(role, { method: 'PUT', path: `/api/raw-materials/${m._id}`, body });

  await test('edits name, minimum stock and location', async () => {
    const m = makeMaterial(); useMaterial(m);
    const res = await putMaterial(m, { materialName: '  EN8 Bright Bar ', minStock: 120, location: 'Rack 5' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(m.materialName, 'EN8 Bright Bar');
    assert.strictEqual(m.minStock, 120);
    assert.strictEqual(m.location, 'Rack 5');
    assert.ok(m.saved);
    assert.ok(res.body.material);
  });

  await test('stock quantities can NOT be edited (only via transactions)', async () => {
    const m = makeMaterial(); useMaterial(m);
    const res = await putMaterial(m, { availableQuantity: 9999, receivedQuantity: 1 });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(m.availableQuantity, 500);
    assert.strictEqual(m.receivedQuantity, 500);
    assert.strictEqual(m.saved, false);
  });

  await test('heat number is LOCKED once the material is used in a production batch', async () => {
    const m = makeMaterial(); useMaterial(m, { batch: { _id: id() } });
    const res = await putMaterial(m, { heatNumber: 'HEAT-2' });
    assert.strictEqual(res.status, 400);
    assert.ok(/production batch/i.test(res.body.message));
    assert.strictEqual(m.heatNumber, 'HEAT-1');
    assert.strictEqual(m.saved, false);
  });

  await test('heat number CAN be corrected while the material is unused (and is upper-cased)', async () => {
    const m = makeMaterial(); useMaterial(m);
    const res = await putMaterial(m, { heatNumber: ' heat-9 ' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(m.heatNumber, 'HEAT-9');
  });

  await test('sending the SAME heat number (any case) is fine even for a used material', async () => {
    const m = makeMaterial(); useMaterial(m, { batch: { _id: id() } });
    const res = await putMaterial(m, { heatNumber: 'heat-1', location: 'Rack 7' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(m.location, 'Rack 7');
  });

  await test('unit is LOCKED when the material has inventory transactions', async () => {
    const m = makeMaterial(); useMaterial(m, { transaction: { _id: id() } });
    const res = await putMaterial(m, { unit: 'ton' });
    assert.strictEqual(res.status, 400);
    assert.ok(/stock movements/i.test(res.body.message));
    assert.strictEqual(m.unit, 'KG');
  });

  await test('unit is LOCKED when the material is used in a batch', async () => {
    const m = makeMaterial(); useMaterial(m, { batch: { _id: id() } });
    const res = await putMaterial(m, { unit: 'TON' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(m.unit, 'KG');
  });

  await test('unit CAN be corrected while the material has no history', async () => {
    const m = makeMaterial(); useMaterial(m);
    const res = await putMaterial(m, { unit: 'ton' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(m.unit, 'TON');
  });

  await test('sending the SAME unit alongside other edits is fine when history exists', async () => {
    const m = makeMaterial(); useMaterial(m, { batch: { _id: id() }, transaction: { _id: id() } });
    const res = await putMaterial(m, { unit: 'kg', minStock: 75 });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(m.minStock, 75);
  });

  await test('duplicate material code / heat number returns 409', async () => {
    const m = makeMaterial({ async save() { const e = new Error('dup'); e.code = 11000; throw e; } });
    useMaterial(m);
    const res = await putMaterial(m, { materialCode: 'TAKEN-1' });
    assert.strictEqual(res.status, 409);
  });

  await test('database validation errors come back as a readable message', async () => {
    const m = makeMaterial({ async save() {
      const e = new Error('RawMaterial validation failed'); e.name = 'ValidationError';
      e.errors = { unit: { message: 'Invalid unit value' } }; throw e;
    } });
    useMaterial(m);
    const res = await putMaterial(m, { minStock: 10 });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.message, 'Invalid unit value');
  });

  await test('roles: ADMIN and STORE_MANAGER may edit; others get 403', async () => {
    const m = makeMaterial(); useMaterial(m);
    assert.strictEqual((await putMaterial(m, { location: 'A' }, 'admin')).status, 200);
    assert.strictEqual((await putMaterial(m, { location: 'B' }, 'store')).status, 200);
    for (const role of ['quality', 'production', 'operator']) {
      assert.strictEqual((await putMaterial(m, { location: 'C' }, role)).status, 403, role);
    }
  });

  await test('roles: only ADMIN may delete a raw material', async () => {
    const m = makeMaterial({ async deleteOne() { this.deleted = true; } }); useMaterial(m);
    for (const role of ['store', 'quality', 'production', 'operator']) {
      const res = await call(role, { method: 'DELETE', path: `/api/raw-materials/${m._id}` });
      assert.strictEqual(res.status, 403, role);
    }
    assert.strictEqual((await call('admin', { method: 'DELETE', path: `/api/raw-materials/${m._id}` })).status, 200);
    assert.ok(m.deleted);
  });

  await test('a used material cannot be deleted (history guard still works)', async () => {
    const m = makeMaterial({ async deleteOne() { this.deleted = true; } });
    useMaterial(m, { transaction: { _id: id() } });
    const res = await call('admin', { method: 'DELETE', path: `/api/raw-materials/${m._id}` });
    assert.strictEqual(res.status, 400);
    assert.ok(/transaction history/i.test(res.body.message));
    assert.ok(!m.deleted);
  });

  // ====================================================================
  console.log('\n📦 2. PUT /api/quality-inspections/:id');

  const batchId = id();
  const makeInspection = (extra = {}) => ({
    _id: id(), batch: batchId, result: 'PASS', remarks: '', parameters: [], inspector: id(),
    inspectionDate: new Date('2026-10-01'), saved: false, async save() { this.saved = true; }, ...extra,
  });
  const useInspection = (insp) => {
    QualityInspection.findById = () => chain(insp);
    ProductionBatch.findById = async () => ({ _id: batchId, batchNumber: 'BATCH-7' });
  };
  const putInspection = (insp, body, role = 'quality') =>
    call(role, { method: 'PUT', path: `/api/quality-inspections/${insp._id}`, body });

  // capture notifications created in the background
  const captureNotifications = () => {
    fakeConnected();
    const adminDoc = { _id: id(), role: 'ADMIN', isActive: true };
    User.findById = async () => adminDoc;
    User.find = () => ({ select: async () => [{ _id: 'recipient-1' }] });
    const captured = { docs: [] };
    Notification.insertMany = async (docs) => { captured.docs.push(...docs); };
    return captured;
  };

  await test('edits result, remarks, date and parameters; keeps the original inspector', async () => {
    const insp = makeInspection(); const inspector = insp.inspector; useInspection(insp);
    const params = [{ name: 'Hardness', specification: '200-250 HB', actualValue: '230 HB', status: 'PASS' }];
    const res = await putInspection(insp, { result: 'conditional_pass', remarks: 'Minor scale', inspectionDate: '2026-10-05', parameters: params, inspector: 'someone-else' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(insp.result, 'CONDITIONAL_PASS');
    assert.strictEqual(insp.remarks, 'Minor scale');
    assert.deepStrictEqual(insp.parameters, params);
    assert.strictEqual(insp.inspector, inspector, 'inspector must not change');
    assert.ok(res.body.inspection);
  });

  await test('invalid inspection date is rejected with 400', async () => {
    const insp = makeInspection(); useInspection(insp);
    const res = await putInspection(insp, { inspectionDate: 'not-a-date' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(insp.saved, false);
  });

  await test('correcting PASS -> FAIL alerts quality + production managers', async () => {
    const insp = makeInspection({ result: 'PASS' }); useInspection(insp);
    const captured = captureNotifications();
    const res = await putInspection(insp, { result: 'FAIL' });
    await tick();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(captured.docs.length, 1);
    assert.strictEqual(captured.docs[0].type, 'QUALITY_ALERT');
    assert.strictEqual(captured.docs[0].title, 'Inspection FAIL: BATCH-7');
    assert.strictEqual(captured.docs[0].link, '/quality');
  });

  await test('correcting PASS -> HOLD also alerts', async () => {
    const insp = makeInspection({ result: 'PASS' }); useInspection(insp);
    const captured = captureNotifications();
    await putInspection(insp, { result: 'HOLD' });
    await tick();
    assert.strictEqual(captured.docs.length, 1);
    assert.strictEqual(captured.docs[0].title, 'Inspection HOLD: BATCH-7');
  });

  await test('NO alert when the result is unchanged (FAIL -> FAIL, only remarks edited)', async () => {
    const insp = makeInspection({ result: 'FAIL' }); useInspection(insp);
    const captured = captureNotifications();
    const res = await putInspection(insp, { result: 'FAIL', remarks: 'typo fixed' });
    await tick();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(captured.docs.length, 0);
  });

  await test('NO alert for harmless changes (PASS -> PASS, PASS -> CONDITIONAL_PASS)', async () => {
    const a = makeInspection({ result: 'PASS' }); useInspection(a);
    const captured = captureNotifications();
    await putInspection(a, { result: 'PASS' });
    const b = makeInspection({ result: 'PASS' }); useInspection(b);
    await putInspection(b, { result: 'CONDITIONAL_PASS' });
    await tick();
    assert.strictEqual(captured.docs.length, 0);
  });

  await test('database validation errors come back as a readable message', async () => {
    const insp = makeInspection({ async save() {
      const e = new Error('validation failed'); e.name = 'ValidationError';
      e.errors = { result: { message: '`BAD` is not a valid result' } }; throw e;
    } });
    useInspection(insp);
    const res = await putInspection(insp, { result: 'bad' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.message, '`BAD` is not a valid result');
  });

  await test('roles: ADMIN and QUALITY_MANAGER may edit; production/store/operator get 403', async () => {
    const insp = makeInspection(); useInspection(insp);
    assert.strictEqual((await putInspection(insp, { remarks: 'a' }, 'admin')).status, 200);
    assert.strictEqual((await putInspection(insp, { remarks: 'b' }, 'quality')).status, 200);
    for (const role of ['production', 'store', 'operator']) {
      assert.strictEqual((await putInspection(insp, { remarks: 'c' }, role)).status, 403, role);
    }
  });

  // ====================================================================
  console.log('\n📦 3. PUT /api/rejections/:id');

  const makeRejection = (extra = {}) => ({
    _id: id(), batch: batchId, quantity: 10, reason: 'Crack', stage: 'FORGING', action: 'SCRAP', remarks: '',
    reportedBy: id(), saved: false, async save() { this.saved = true; }, ...extra,
  });
  const useRejection = (rej, { batchRejected = 50, otherRejected = 20 } = {}) => {
    Rejection.findById = () => chain(rej);
    ProductionBatch.findById = async () => ({ _id: batchId, batchNumber: 'BATCH-7', rejectedQuantity: batchRejected });
    Rejection.aggregate = async () => (otherRejected ? [{ _id: null, totalRejected: otherRejected }] : []);
  };
  const putRejection = (rej, body, role = 'quality') =>
    call(role, { method: 'PUT', path: `/api/rejections/${rej._id}`, body });

  await test('edits reason, stage, action and remarks (upper-casing stage/action)', async () => {
    const rej = makeRejection(); useRejection(rej);
    const res = await putRejection(rej, { reason: 'Dimensional', stage: 'trimming', action: 'rework', remarks: 'Recheck' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(rej.reason, 'Dimensional');
    assert.strictEqual(rej.stage, 'TRIMMING');
    assert.strictEqual(rej.action, 'REWORK');
    assert.ok(res.body.rejection);
  });

  await test('quantity above the batch\'s remaining rejected quantity is refused with the number', async () => {
    const rej = makeRejection(); useRejection(rej, { batchRejected: 50, otherRejected: 20 });
    const res = await putRejection(rej, { quantity: 40 });
    assert.strictEqual(res.status, 400);
    assert.ok(/Remaining: 30/.test(res.body.message));
    assert.strictEqual(rej.quantity, 10);
  });

  await test('quantity exactly equal to the remaining amount is accepted', async () => {
    const rej = makeRejection(); useRejection(rej, { batchRejected: 50, otherRejected: 20 });
    const res = await putRejection(rej, { quantity: 30 });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(rej.quantity, 30);
  });

  await test('quantity must be sent as a number (a string is rejected) - the UI converts it', async () => {
    const rej = makeRejection(); useRejection(rej);
    const res = await putRejection(rej, { quantity: '5' });
    assert.strictEqual(res.status, 400);
    assert.ok(/positive number/i.test(res.body.message));
  });

  await test('zero or negative quantity is rejected', async () => {
    const rej = makeRejection(); useRejection(rej);
    assert.strictEqual((await putRejection(rej, { quantity: 0 })).status, 400);
    assert.strictEqual((await putRejection(rej, { quantity: -3 })).status, 400);
  });

  await test('the original reporter can not be changed', async () => {
    const rej = makeRejection(); const reporter = rej.reportedBy; useRejection(rej);
    await putRejection(rej, { reason: 'x', reportedBy: 'someone-else' });
    assert.strictEqual(rej.reportedBy, reporter);
  });

  await test('database validation errors come back as a readable message', async () => {
    const rej = makeRejection({ async save() {
      const e = new Error('validation failed'); e.name = 'ValidationError';
      e.errors = { stage: { message: '`NOPE` is not a valid stage' } }; throw e;
    } });
    useRejection(rej);
    const res = await putRejection(rej, { stage: 'nope' });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.message, '`NOPE` is not a valid stage');
  });

  await test('roles: ADMIN and QUALITY_MANAGER may edit; PRODUCTION_MANAGER may NOT (but may create)', async () => {
    const rej = makeRejection(); useRejection(rej);
    assert.strictEqual((await putRejection(rej, { reason: 'a' }, 'admin')).status, 200);
    assert.strictEqual((await putRejection(rej, { reason: 'b' }, 'quality')).status, 200);
    for (const role of ['production', 'store', 'operator']) {
      assert.strictEqual((await putRejection(rej, { reason: 'c' }, role)).status, 403, role);
    }
    // creating is allowed for production managers (they get past the role check)
    const create = await call('production', { method: 'POST', path: '/api/rejections', body: {} });
    assert.notStrictEqual(create.status, 403);
  });

  await test('roles: only ADMIN may delete inspections and rejections', async () => {
    const insp = makeInspection(); const rej = makeRejection();
    for (const role of ['quality', 'production', 'store', 'operator']) {
      assert.strictEqual((await call(role, { method: 'DELETE', path: `/api/quality-inspections/${insp._id}` })).status, 403, `inspection/${role}`);
      assert.strictEqual((await call(role, { method: 'DELETE', path: `/api/rejections/${rej._id}` })).status, 403, `rejection/${role}`);
    }
  });

  server.close();
  console.log('\n======================================================');
  console.log(`Day 5 Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');
  if (failed > 0) process.exit(1);
  process.exit(0);
}

run();