import { logger } from "../utils/logger.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";

/**
 * Global error handling middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const errorHandler = (err, req, res, next) => {
  let error = err;

  // Log the error
  logger.error("❌ Error occurred:", {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get("User-Agent"),
  });

  // If error is not an instance of ApiError, create one
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || error.status || 500;
    const message = error.message || "Internal Server Error";
    const errorCode = error.code || "INTERNAL_SERVER_ERROR";

    error = new ApiError(statusCode, message, errorCode);
  }

  // Handle specific error types
  if (error.name === "ValidationError") {
    error.statusCode = 400;
    error.code = "VALIDATION_ERROR";
  } else if (error.name === "CastError") {
    error.statusCode = 400;
    error.code = "INVALID_ID";
    error.message = "Invalid ID format";
  } else if (error.code === "11000") {
    error.statusCode = 409;
    error.code = "DUPLICATE_ENTRY";
    error.message = "Duplicate field value entered";
  } else if (error.name === "JsonWebTokenError") {
    error.statusCode = 401;
    error.code = "INVALID_TOKEN";
    error.message = "Invalid token";
  } else if (error.name === "TokenExpiredError") {
    error.statusCode = 401;
    error.code = "TOKEN_EXPIRED";
    error.message = "Token expired";
  }

  // Send error response
  return ApiResponse.error(res, error);
};
