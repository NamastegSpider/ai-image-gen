import app from "./app.js";
import { logger } from "./utils/logger.js";
import { connectDatabase } from "./config/database.js";

const PORT = 4000;
const NODE_ENV = process.env.NODE_ENV || "development";

// Graceful shutdown handling
const gracefulShutdown = (signal) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  server.close(() => {
    logger.info("HTTP server closed");
    process.exit(0);
  });

  // Force close after 30 seconds
  setTimeout(() => {
    logger.error(
      "Could not close connections in time, forcefully shutting down"
    );
    process.exit(1);
  }, 30000);
};

// Start server
const startServer = async () => {
  try {
    // Initialize database connection if needed
    if (process.env.SUPABASE_URL) {
      await connectDatabase();
    }

    const server = app.listen(PORT, () => {
      console.log("found the client url:", process.env.CLIENT_URL);
      logger.info(`🚀 Server running in ${NODE_ENV} mode on port ${PORT}`);
      // logger.info(
      //   `Health check available at http://localhost:${PORT}/api/v1/health`
      // );
      // logger.info(
      //   `API documentation available at http://localhost:${PORT}/api/v1/docs`
      // );
    });

    // Handle graceful shutdown
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));

    // Handle uncaught exceptions
    process.on("uncaughtException", (error) => {
      logger.error("Uncaught Exception:", error);
      process.exit(1);
    });

    process.on("unhandledRejection", (reason, promise) => {
      logger.error("Unhandled Rejection at:", promise, "reason:", reason);
      process.exit(1);
    });

    return server;
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

// Start the server
startServer();
