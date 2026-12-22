const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

// Set test environment variables
process.env.JWT_SECRET = 'test_secret_forgeflow_key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const User = require('../src/models/user.model');
const { authenticate } = require('../src/middleware/auth.middleware');
const { authorizeRoles } = require('../src/middleware/role.middleware');
const { notFoundHandler, errorHandler } = require('../src/middleware/error.middleware');
const app = require('../src/app');

// Helper to make HTTP request against Express app
function makeRequest(server, options, requestBody = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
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

async function runTests() {
  console.log('🧪 Starting ForgeFlow Auth & Setup Test Suite...\n');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     Error: ${err.message}`);
      failed++;
    }
  }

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

  // --- 1. Password Hashing & Bcrypt Tests ---
  console.log('📦 Testing 1: Bcrypt Password Hashing & Comparison');

  await asyncTest('bcrypt correctly hashes and validates passwords', async () => {
    const rawPassword = 'SecurePassword123!';
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(rawPassword, salt);

    const isMatch = await bcrypt.compare(rawPassword, hash);
    const isWrongMatch = await bcrypt.compare('WrongPassword', hash);

    assert.strictEqual(isMatch, true, 'Valid password should match hash');
    assert.strictEqual(isWrongMatch, false, 'Invalid password should not match hash');
  });

  // --- 2. User Model Methods & JWT Generation ---
  console.log('\n📦 Testing 2: User Model & JWT Generation');

  await asyncTest('User.generateAuthToken generates valid JWT with id and role', async () => {
    const mockId = new mongoose.Types.ObjectId();
    const userDoc = new User({
      _id: mockId,
      name: 'John Doe',
      email: 'john@example.com',
      password: 'password123',
      role: 'ADMIN',
    });

    const token = userDoc.generateAuthToken();
    assert.ok(token, 'Token should be generated');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    assert.strictEqual(decoded.id, mockId.toString(), 'Decoded ID should match user ID');
    assert.strictEqual(decoded.email, 'john@example.com', 'Decoded email should match');
    assert.strictEqual(decoded.role, 'ADMIN', 'Decoded role should match');
  });

  test('User.toJSON strips password and reset token fields from serialized object', () => {
    const userDoc = new User({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'secretPassword',
      role: 'USER',
      resetPasswordToken: 'hashed_reset_token',
      resetPasswordExpires: new Date(),
    });

    const json = userDoc.toJSON();
    assert.strictEqual(json.password, undefined, 'Password should be excluded from JSON output');
    assert.strictEqual(json.resetPasswordToken, undefined, 'Reset token should be excluded from JSON output');
    assert.strictEqual(json.resetPasswordExpires, undefined, 'Reset expiry should be excluded from JSON output');
    assert.strictEqual(json.name, 'Jane Doe');
    assert.strictEqual(json.role, 'USER');
  });

  // --- 3. Authentication Middleware Tests ---
  console.log('\n📦 Testing 3: Authentication Middleware');

  await asyncTest('Authentication middleware rejects requests with no token (401)', async () => {
    let responseStatus, responseData;
    const req = { headers: {} };
    const res = {
      status: (code) => {
        responseStatus = code;
        return {
          json: (data) => {
            responseData = data;
          },
        };
      },
    };
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    await authenticate(req, res, next);
    assert.strictEqual(responseStatus, 401, 'Status should be 401');
    assert.strictEqual(responseData.success, false);
    assert.strictEqual(nextCalled, false, 'next() should not be called');
  });

  await asyncTest('Authentication middleware rejects requests with invalid/malformed token (401)', async () => {
    let responseStatus, responseData;
    const req = { headers: { authorization: 'Bearer invalid_token_xyz' } };
    const res = {
      status: (code) => {
        responseStatus = code;
        return {
          json: (data) => {
            responseData = data;
          },
        };
      },
    };
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    await authenticate(req, res, next);
    assert.strictEqual(responseStatus, 401, 'Status should be 401');
    assert.strictEqual(responseData.success, false);
    assert.strictEqual(nextCalled, false);
  });

  // --- 4. Role-based Authorization Middleware Tests ---
  console.log('\n📦 Testing 4: Role-based Authorization Middleware');

  test('authorizeRoles allows user with matching role', () => {
    const middleware = authorizeRoles('admin', 'manager');
    const req = { user: { role: 'admin', name: 'Admin User' } };
    let resCalled = false;
    const res = {
      status: () => {
        resCalled = true;
        return { json: () => {} };
      },
    };
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    middleware(req, res, next);
    assert.strictEqual(nextCalled, true, 'next() should be called for authorized role');
    assert.strictEqual(resCalled, false, 'res.status should not be called');
  });

  test('authorizeRoles blocks user with unauthorized role (403 Forbidden)', () => {
    const middleware = authorizeRoles('admin');
    const req = { user: { role: 'user', name: 'Regular User' } };
    let responseStatus, responseData;
    const res = {
      status: (code) => {
        responseStatus = code;
        return {
          json: (data) => {
            responseData = data;
          },
        };
      },
    };
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    middleware(req, res, next);
    assert.strictEqual(responseStatus, 403, 'Status should be 403 Forbidden');
    assert.strictEqual(responseData.success, false);
    assert.strictEqual(nextCalled, false, 'next() should not be called');
  });

  test('authorizeRoles blocks unauthenticated request (401)', () => {
    const middleware = authorizeRoles('admin');
    const req = {}; // No req.user
    let responseStatus;
    const res = {
      status: (code) => {
        responseStatus = code;
        return { json: () => {} };
      },
    };
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    middleware(req, res, next);
    assert.strictEqual(responseStatus, 401, 'Status should be 401 when req.user missing');
    assert.strictEqual(nextCalled, false);
  });

  // --- 5. Error & 404 Middleware Tests ---
  console.log('\n📦 Testing 5: Error and 404 Handlers');

  test('notFoundHandler returns 404 JSON response', () => {
    const req = { method: 'GET', originalUrl: '/api/nonexistent' };
    let responseStatus, responseData;
    const res = {
      status: (code) => {
        responseStatus = code;
        return {
          json: (data) => {
            responseData = data;
          },
        };
      },
    };

    notFoundHandler(req, res, () => {});
    assert.strictEqual(responseStatus, 404);
    assert.strictEqual(responseData.success, false);
    assert.ok(responseData.message.includes('/api/nonexistent'));
  });

  test('errorHandler handles Mongoose duplicate key error (code 11000)', () => {
    const duplicateErr = new Error('Duplicate key');
    duplicateErr.code = 11000;
    duplicateErr.keyValue = { email: 'duplicate@test.com' };

    let responseStatus, responseData;
    const res = {
      statusCode: 200,
      status: (code) => {
        responseStatus = code;
        return {
          json: (data) => {
            responseData = data;
          },
        };
      },
    };

    errorHandler(duplicateErr, {}, res, () => {});
    assert.strictEqual(responseStatus, 400);
    assert.strictEqual(responseData.success, false);
    assert.ok(responseData.message.includes('Duplicate field value entered: email'));
  });

  // --- 6. End-to-End HTTP Server & Endpoint Tests ---
  console.log('\n📦 Testing 6: HTTP Server & Route Endpoints');

  await asyncTest('Health check endpoint GET /api/health responds 200 OK', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/health',
        method: 'GET',
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.status, 'OK');
      assert.strictEqual(res.body.message, 'ForgeFlow backend server is healthy and running');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Protected route GET /api/auth/profile without token responds 401', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/auth/profile',
        method: 'GET',
      });

      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.message, 'Access denied. No token provided.');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Unknown endpoint GET /api/unknown responds with 404 handler', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(server, {
        hostname: 'localhost',
        port,
        path: '/api/unknown',
        method: 'GET',
      });

      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.success, false);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Register endpoint POST /api/auth/register validates missing fields (400)', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/auth/register',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        },
        { email: 'test@example.com' } // Missing name and password
      );

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
      assert.ok(res.body.message);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Register endpoint POST /api/auth/register enforces 8-character password minimum (400)', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/auth/register',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        },
        { name: 'Test User', email: 'test@example.com', password: '123456' }
      );

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
      assert.ok(res.body.message.includes('8 characters'));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Notification preferences endpoint PUT /api/auth/notification-preferences requires auth (401)', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/auth/notification-preferences',
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
        },
        { lowStock: false }
      );

      assert.strictEqual(res.status, 401);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Login endpoint POST /api/auth/login validates missing credentials (400)', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/auth/login',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        },
        { email: 'test@example.com' } // Missing password
      );

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
      assert.ok(res.body.message);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Forgot password endpoint POST /api/auth/forgot-password validates missing email (400)', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/auth/forgot-password',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        {}
      );

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await asyncTest('Reset password endpoint POST /api/auth/reset-password/:token enforces 8-char password (400)', async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    try {
      const res = await makeRequest(
        server,
        {
          hostname: 'localhost',
          port,
          path: '/api/auth/reset-password/sometoken',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        { password: '123' }
      );

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.success, false);
      assert.ok(res.body.message.includes('8 characters'));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  console.log(`\n========================================`);
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();

