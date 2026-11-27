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
const Machine = require('../src/models/machine.model');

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

async function run() {
  console.log('🧪 Day 4: User safety guards + Machine errors\n');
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
    }
  }

  // The logged-in admin making the requests
  const adminId = new mongoose.Types.ObjectId();
  const me = new User({ _id: adminId, name: 'Boss', email: 'boss@x.com', role: 'ADMIN' });
  const token = me.generateAuthToken();
  const operatorToken = new User({ _id: new mongoose.Types.ObjectId(), name: 'Op', email: 'op@x.com', role: 'OPERATOR' }).generateAuthToken();

  // Fake user documents
  const makeUser = (extra = {}) => ({
    _id: new mongoose.Types.ObjectId(),
    name: 'Someone',
    email: 's@x.com',
    role: 'OPERATOR',
    isActive: true,
    saved: false,
    deleted: false,
    async save() { this.saved = true; },
    async deleteOne() { this.deleted = true; },
    ...extra,
  });

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const call = (opts) => request(port, { token, ...opts });

  // ---------- create ----------
  console.log('📦 1. POST /api/users');

  await test('rejects a missing email (and does not run a lookup with undefined)', async () => {
    let looked = false;
    User.findOne = async () => { looked = true; return { _id: 'any' }; };
    const res = await call({ method: 'POST', path: '/api/users', body: { name: 'A', password: 'Password123' } });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(looked, false);
  });

  await test('rejects a password shorter than 8 characters', async () => {
    const res = await call({ method: 'POST', path: '/api/users', body: { name: 'A', email: 'a@x.com', password: 'short' } });
    assert.strictEqual(res.status, 400);
  });

  await test('rejects an email that already exists with 409', async () => {
    User.findOne = async () => ({ _id: 'exists' });
    const res = await call({ method: 'POST', path: '/api/users', body: { name: 'A', email: 'A@x.com', password: 'Password123' } });
    assert.strictEqual(res.status, 409);
  });

  await test('creates the user with least-privilege default role (OPERATOR) and no password in response', async () => {
    let created;
    User.findOne = async () => null;
    User.create = async (doc) => { created = doc; return new User({ ...doc, _id: new mongoose.Types.ObjectId() }); };
    const res = await call({ method: 'POST', path: '/api/users', body: { name: '  New Person ', email: 'NEW@X.com', password: 'Password123' } });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(created.role, 'OPERATOR');
    assert.strictEqual(created.email, 'new@x.com');
    assert.strictEqual(created.name, 'New Person');
    assert.strictEqual(res.body.data.password, undefined);
  });

  await test('creates a user with the chosen role', async () => {
    let created;
    User.findOne = async () => null;
    User.create = async (doc) => { created = doc; return new User({ ...doc, _id: new mongoose.Types.ObjectId() }); };
    await call({ method: 'POST', path: '/api/users', body: { name: 'Q', email: 'q@x.com', password: 'Password123', role: 'quality_manager' } });
    assert.strictEqual(created.role, 'QUALITY_MANAGER');
  });

  await test('only ADMIN may create users (OPERATOR gets 403)', async () => {
    const res = await request(port, { method: 'POST', path: '/api/users', token: operatorToken, body: { name: 'A', email: 'a@x.com', password: 'Password123' } });
    assert.strictEqual(res.status, 403);
  });

  // ---------- update ----------
  console.log('\n📦 2. PUT /api/users/:id');

  await test('admin cannot change their own role', async () => {
    const self = makeUser({ _id: adminId, role: 'ADMIN' });
    User.findById = async () => self;
    const res = await call({ method: 'PUT', path: `/api/users/${adminId}`, body: { role: 'OPERATOR' } });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(self.saved, false);
  });

  await test('admin cannot deactivate their own account', async () => {
    const self = makeUser({ _id: adminId, role: 'ADMIN' });
    User.findById = async () => self;
    const res = await call({ method: 'PUT', path: `/api/users/${adminId}`, body: { isActive: false } });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(self.saved, false);
  });

  await test('the last active admin cannot be demoted by another admin', async () => {
    const lastAdmin = makeUser({ role: 'ADMIN' });
    User.findById = async () => lastAdmin;
    User.countDocuments = async () => 0; // no other active admins
    const res = await call({ method: 'PUT', path: `/api/users/${lastAdmin._id}`, body: { role: 'OPERATOR' } });
    assert.strictEqual(res.status, 400);
    assert.ok(/administrator/i.test(res.body.message));
    assert.strictEqual(lastAdmin.saved, false);
  });

  await test('the last active admin cannot be deactivated by another admin', async () => {
    const lastAdmin = makeUser({ role: 'ADMIN' });
    User.findById = async () => lastAdmin;
    User.countDocuments = async () => 0;
    const res = await call({ method: 'PUT', path: `/api/users/${lastAdmin._id}`, body: { isActive: false } });
    assert.strictEqual(res.status, 400);
  });

  await test('an admin CAN be demoted when another active admin exists', async () => {
    const other = makeUser({ role: 'ADMIN' });
    User.findById = async () => other;
    User.countDocuments = async () => 1;
    const res = await call({ method: 'PUT', path: `/api/users/${other._id}`, body: { role: 'STORE_MANAGER' } });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(other.role, 'STORE_MANAGER');
    assert.ok(other.saved);
  });

  await test('updates another user: role, phone, status and password reset', async () => {
    const u = makeUser();
    User.findById = async () => u;
    const res = await call({ method: 'PUT', path: `/api/users/${u._id}`, body: { name: ' Renamed ', role: 'quality_manager', phone: '99999', isActive: false, password: 'BrandNew123' } });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(u.name, 'Renamed');
    assert.strictEqual(u.role, 'QUALITY_MANAGER');
    assert.strictEqual(u.phone, '99999');
    assert.strictEqual(u.isActive, false);
    assert.strictEqual(u.password, 'BrandNew123');
  });

  await test('rejects a reset password shorter than 8 characters', async () => {
    const u = makeUser();
    User.findById = async () => u;
    const res = await call({ method: 'PUT', path: `/api/users/${u._id}`, body: { password: 'abc' } });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(u.saved, false);
  });

  await test('an empty password field leaves the password unchanged', async () => {
    const u = makeUser({ password: 'oldhash' });
    User.findById = async () => u;
    const res = await call({ method: 'PUT', path: `/api/users/${u._id}`, body: { name: 'Same', password: '' } });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(u.password, 'oldhash');
  });

  await test('isActive must be a real boolean', async () => {
    const u = makeUser();
    User.findById = async () => u;
    const res = await call({ method: 'PUT', path: `/api/users/${u._id}`, body: { isActive: 'false' } });
    assert.strictEqual(res.status, 400);
  });

  // ---------- delete ----------
  console.log('\n📦 3. DELETE /api/users/:id');

  const noHistory = () => {
    ProductionBatch.findOne = async () => null;
    QualityInspection.findOne = async () => null;
    Rejection.findOne = async () => null;
    InventoryTransaction.findOne = async () => null;
  };

  await test('admin cannot delete their own account', async () => {
    const self = makeUser({ _id: adminId, role: 'ADMIN' });
    User.findById = async () => self;
    const res = await call({ method: 'DELETE', path: `/api/users/${adminId}` });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(self.deleted, false);
  });

  await test('the last active admin cannot be deleted', async () => {
    const lastAdmin = makeUser({ role: 'ADMIN' });
    User.findById = async () => lastAdmin;
    User.countDocuments = async () => 0;
    noHistory();
    const res = await call({ method: 'DELETE', path: `/api/users/${lastAdmin._id}` });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(lastAdmin.deleted, false);
  });

  await test('a user with history still cannot be deleted', async () => {
    const u = makeUser();
    User.findById = async () => u;
    noHistory();
    ProductionBatch.findOne = async () => ({ _id: 'batch' });
    const res = await call({ method: 'DELETE', path: `/api/users/${u._id}` });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(u.deleted, false);
  });

  await test('deleting a clean user also removes their notifications', async () => {
    const u = makeUser();
    User.findById = async () => u;
    noHistory();
    let removedFor;
    Notification.deleteMany = async (q) => { removedFor = q.user; };
    const res = await call({ method: 'DELETE', path: `/api/users/${u._id}` });
    assert.strictEqual(res.status, 200);
    assert.ok(u.deleted);
    assert.strictEqual(String(removedFor), String(u._id));
  });

  // ---------- machines ----------
  console.log('\n📦 4. Machine error messages');

  await test('duplicate machine code returns 409 with a readable message', async () => {
    Machine.create = async () => { const e = new Error('E11000 duplicate key error collection: x'); e.code = 11000; throw e; };
    const res = await call({ method: 'POST', path: '/api/machines', body: { machineName: 'Press', machineCode: 'FP-01', machineType: 'Press' } });
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.body.message, 'A machine with this code already exists.');
    assert.strictEqual(res.body.error, res.body.message);
  });

  await test('validation errors return 400 with the field messages', async () => {
    Machine.create = async () => {
      const e = new Error('Machine validation failed');
      e.name = 'ValidationError';
      e.errors = { machineName: { message: 'Please provide machine name' }, machineType: { message: 'Please provide machine type' } };
      throw e;
    };
    const res = await call({ method: 'POST', path: '/api/machines', body: {} });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.message.includes('Please provide machine name'));
    assert.ok(res.body.message.includes('Please provide machine type'));
  });

  await test('updating to a duplicate code returns 409', async () => {
    Machine.findByIdAndUpdate = async () => { const e = new Error('dup'); e.code = 11000; throw e; };
    const id = new mongoose.Types.ObjectId();
    const res = await call({ method: 'PUT', path: `/api/machines/${id}`, body: { machineCode: 'FP-02' } });
    assert.strictEqual(res.status, 409);
  });

  server.close();
  console.log('\n======================================================');
  console.log(`Day 4 Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');
  if (failed > 0) process.exit(1);
  process.exit(0);
}

run();