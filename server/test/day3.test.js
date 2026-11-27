const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_secret_forgeflow_key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { User, Notification } = require('../src/models');
const { notifyRoles } = require('../src/utils/notify');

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

// Pretend the DB is connected (readyState is a prototype getter, so shadow it)
function fakeConnected(value) {
  Object.defineProperty(mongoose.connection, 'readyState', {
    value,
    configurable: true,
  });
}
function restoreConnection() {
  delete mongoose.connection.readyState;
}

async function run() {
  console.log('🧪 Day 3: Notifications helper + Profile & Password API\n');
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

  const userId = new mongoose.Types.ObjectId();
  const me = new User({ _id: userId, name: 'Me', email: 'me@x.com', role: 'ADMIN' });
  const token = me.generateAuthToken();

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;

  // ---------- notify helper ----------
  console.log('📦 1. notifyRoles helper');

  await test('does nothing (and does not throw) when DB is disconnected', async () => {
    let touched = false;
    User.find = () => { touched = true; return { select: async () => [] }; };
    await notifyRoles(['STORE_MANAGER'], { title: 't', message: 'm' });
    assert.strictEqual(touched, false);
  });

  await test('creates one notification per active user; ADMIN always included', async () => {
    fakeConnected(1);
    let askedRoles;
    User.find = (q) => {
      askedRoles = q.role.$in;
      return { select: async () => [{ _id: 'u1' }, { _id: 'u2' }] };
    };
    let inserted;
    Notification.insertMany = async (docs) => { inserted = docs; };
    await notifyRoles(['QUALITY_MANAGER'], {
      type: 'QUALITY_ALERT', title: 'Inspection FAIL: B-1', message: 'msg', link: '/quality',
    });
    assert.ok(askedRoles.includes('ADMIN') && askedRoles.includes('QUALITY_MANAGER'));
    assert.strictEqual(inserted.length, 2);
    assert.strictEqual(inserted[0].type, 'QUALITY_ALERT');
    assert.strictEqual(inserted[0].link, '/quality');
  });

  await test('dedupe skips users who already have the same unread alert', async () => {
    fakeConnected(1);
    User.find = () => ({ select: async () => [{ _id: 'u1' }, { _id: 'u2' }] });
    Notification.exists = async ({ user }) => (user === 'u1' ? { _id: 'x' } : null);
    let inserted;
    Notification.insertMany = async (docs) => { inserted = docs; };
    await notifyRoles(['STORE_MANAGER'], { type: 'LOW_STOCK', title: 'Low stock: A', message: 'm' }, { dedupe: true });
    assert.strictEqual(inserted.length, 1);
    assert.strictEqual(inserted[0].user, 'u2');
  });

  await test('swallows database errors instead of throwing', async () => {
    fakeConnected(1);
    User.find = () => { throw new Error('db exploded'); };
    await notifyRoles(['STORE_MANAGER'], { title: 't', message: 'm' }); // must not throw
  });

  // ---------- notifications API ----------
  console.log('\n📦 2. GET /api/notifications');
  await test('returns notifications and unreadCount', async () => {
    const q = (data) => { const o = { sort: () => o, limit: () => o, then: (r, j) => Promise.resolve(data).then(r, j) }; return o; };
    Notification.find = () => q([{ title: 'A', isRead: false }]);
    Notification.countDocuments = async () => 7;
    const res = await request(port, { path: '/api/notifications?limit=5', token });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.unreadCount, 7);
    assert.strictEqual(res.body.notifications.length, 1);
  });

  // ---------- profile ----------
  console.log('\n📦 3. PUT /api/auth/profile');

  function fakeUser(extra = {}) {
    return { _id: userId, name: 'Old', email: 'old@x.com', phone: '', saved: false, async save() { this.saved = true; }, ...extra };
  }

  await test('updates name, phone and email', async () => {
    const u = fakeUser();
    User.findById = async () => u;
    User.findOne = async () => null;
    const res = await request(port, { method: 'PUT', path: '/api/auth/profile', token, body: { name: '  New Name ', phone: ' 98765 ', email: 'NEW@X.com' } });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(u.name, 'New Name');
    assert.strictEqual(u.phone, '98765');
    assert.strictEqual(u.email, 'new@x.com');
    assert.ok(u.saved);
  });

  await test('rejects an empty name with 400', async () => {
    User.findById = async () => fakeUser();
    const res = await request(port, { method: 'PUT', path: '/api/auth/profile', token, body: { name: '   ' } });
    assert.strictEqual(res.status, 400);
  });

  await test('rejects an email used by another account with 409', async () => {
    User.findById = async () => fakeUser();
    User.findOne = async () => ({ _id: new mongoose.Types.ObjectId() });
    const res = await request(port, { method: 'PUT', path: '/api/auth/profile', token, body: { email: 'taken@x.com' } });
    assert.strictEqual(res.status, 409);
  });

  await test('cannot change role through the profile endpoint', async () => {
    const u = fakeUser({ role: 'OPERATOR' });
    User.findById = async () => u;
    User.findOne = async () => null;
    await request(port, { method: 'PUT', path: '/api/auth/profile', token, body: { name: 'X', role: 'ADMIN' } });
    assert.strictEqual(u.role, 'OPERATOR');
  });

  await test('requires authentication (401 without token)', async () => {
    const res = await request(port, { method: 'PUT', path: '/api/auth/profile', body: { name: 'X' } });
    assert.strictEqual(res.status, 401);
  });

  // ---------- change password ----------
  console.log('\n📦 4. PUT /api/auth/change-password');

  function fakePwUser(correct = 'OldPass123') {
    return {
      _id: userId, password: 'hash', saved: false,
      async comparePassword(p) { return p === correct; },
      async save() { this.saved = true; },
    };
  }
  const withSelect = (u) => ({ select: async () => u });

  await test('changes the password when the current one is correct', async () => {
    const u = fakePwUser();
    User.findById = () => withSelect(u);
    const res = await request(port, { method: 'PUT', path: '/api/auth/change-password', token, body: { currentPassword: 'OldPass123', newPassword: 'NewPass456' } });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(u.password, 'NewPass456'); // model pre-save hook hashes it
    assert.ok(u.saved);
  });

  await test('wrong current password returns 400 (NOT 401, which would log the user out)', async () => {
    const u = fakePwUser();
    User.findById = () => withSelect(u);
    const res = await request(port, { method: 'PUT', path: '/api/auth/change-password', token, body: { currentPassword: 'wrong', newPassword: 'NewPass456' } });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(u.saved, false);
  });

  await test('rejects a new password shorter than 8 characters', async () => {
    const res = await request(port, { method: 'PUT', path: '/api/auth/change-password', token, body: { currentPassword: 'OldPass123', newPassword: 'short' } });
    assert.strictEqual(res.status, 400);
  });

  await test('rejects a new password equal to the current one', async () => {
    const res = await request(port, { method: 'PUT', path: '/api/auth/change-password', token, body: { currentPassword: 'SamePass123', newPassword: 'SamePass123' } });
    assert.strictEqual(res.status, 400);
  });

  await test('rejects missing fields', async () => {
    const res = await request(port, { method: 'PUT', path: '/api/auth/change-password', token, body: {} });
    assert.strictEqual(res.status, 400);
  });

  server.close();
  console.log('\n======================================================');
  console.log(`Day 3 Suite Results: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');
  if (failed > 0) process.exit(1);
  process.exit(0);
}

run();