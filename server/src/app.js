const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Import Route Handlers
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const supplierRoutes = require('./routes/supplier.routes');
const customerRoutes = require('./routes/customer.routes');
const productRoutes = require('./routes/product.routes');
const rawMaterialRoutes = require('./routes/rawMaterial.routes');
const machineRoutes = require('./routes/machine.routes');
const productionBatchRoutes = require('./routes/productionBatch.routes');
const qualityInspectionRoutes = require('./routes/qualityInspection.routes');
const rejectionRoutes = require('./routes/rejection.routes');
const inventoryTransactionRoutes = require('./routes/inventoryTransaction.routes');
const dispatchRoutes = require('./routes/dispatch.routes');
const notificationRoutes = require('./routes/notification.routes');
const traceabilityRoutes = require('./routes/traceability.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const reportRoutes = require('./routes/report.routes');
const settingsRoutes = require('./routes/settings.routes');
const searchRoutes = require('./routes/search.routes');

const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

// Security headers
app.use(helmet());

// CORS allowlist: set CLIENT_URL in .env (comma-separated for several origins)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow tools without an Origin header (Postman, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS: origin ${origin} is not allowed`));
    },
    credentials: true,
  })
);

// Limit brute-force attempts on login/register (disabled in tests)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many attempts. Please try again after 15 minutes.',
  },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/change-password', authLimiter);

// Global Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'OK',
    app: 'ForgeFlow API',
    message: 'ForgeFlow backend server is healthy and running',
    timestamp: new Date().toISOString(),
  });
});

// API Routes Mounting
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/products', productRoutes);
app.use('/api/raw-materials', rawMaterialRoutes);
app.use('/api/machines', machineRoutes);
app.use('/api/production-batches', productionBatchRoutes);
app.use('/api/batches', productionBatchRoutes);
app.use('/api/quality-inspections', qualityInspectionRoutes);
app.use('/api/rejections', rejectionRoutes);
app.use('/api/inventory-transactions', inventoryTransactionRoutes);
app.use('/api/dispatches', dispatchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/traceability', traceabilityRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/search', searchRoutes);

// 404 Handler
app.use(notFoundHandler);

// Global Error Handler
app.use(errorHandler);

module.exports = app;