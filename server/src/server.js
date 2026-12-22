const dotenv = require('dotenv');
const mongoose = require('mongoose');

// Load environment variables
dotenv.config();

const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

// Fail fast on missing critical environment variables
const REQUIRED_ENV_VARS = ['MONGO_URI', 'JWT_SECRET'];
const missingEnvVars = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
if (missingEnvVars.length > 0) {
  console.error(
    `[Server] Missing required environment variable(s): ${missingEnvVars.join(', ')}`
  );
  process.exit(1);
}

// Connect to MongoDB and start server
const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(
        `[Server] ForgeFlow server is running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
      );
    });

    // Graceful shutdown for cloud hosts (Render, Railway, Docker, etc.)
    const shutdown = (signal) => {
      console.log(`[Server] ${signal} received. Closing server and database connection...`);
      server.close(async () => {
        try {
          await mongoose.connection.close();
          console.log('[Server] Shutdown complete.');
          process.exit(0);
        } catch (closeErr) {
          console.error(`[Server] Error closing MongoDB connection: ${closeErr.message}`);
          process.exit(1);
        }
      });

      // Force exit if connections hang longer than 10s
      setTimeout(() => {
        console.error('[Server] Forced shutdown after timeout.');
        process.exit(1);
      }, 10000).unref();
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle Unhandled Promise Rejections
    process.on('unhandledRejection', (err) => {
      console.error(`[Server] Unhandled Rejection: ${err.message}`);
      server.close(() => process.exit(1));
    });

    // Handle Uncaught Exceptions
    process.on('uncaughtException', (err) => {
      console.error(`[Server] Uncaught Exception: ${err.message}`);
      process.exit(1);
    });
  } catch (error) {
    console.error(`[Server] Startup error: ${error.message}`);
    process.exit(1);
  }
};

startServer();
