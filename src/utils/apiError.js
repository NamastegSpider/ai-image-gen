/**
 * Custom API Error class for consistent error handling
 */
export class ApiError extends Error {
  constructor(statusCode, message, code = "API_ERROR", data = null) {
    super(message);

    this.statusCode = statusCode;
    this.code = code;
    this.data = data;
    this.success = false;
    this.timestamp = new Date().toISOString();

    // Capture stack trace
    Error.captureStackTrace(this, this.constructor);
  }
}
