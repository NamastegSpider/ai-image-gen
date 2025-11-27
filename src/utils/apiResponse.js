/**
 * Utility class for consistent API responses
 */
export class ApiResponse {
  /**
   * Send success response
   * @param {Object} res - Express response object
   * @param {string} message - Success message
   * @param {*} data - Response data
   * @param {number} statusCode - HTTP status code
   */
  static success(res, message = "Success", data = null, statusCode = 200) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send error response
   * @param {Object} res - Express response object
   * @param {ApiError|Object} error - Error object
   */
  static error(res, error) {
    const statusCode = error.statusCode || 500;
    const message = error.message || "Internal Server Error";
    const code = error.code || "INTERNAL_SERVER_ERROR";
    const data = error.data || null;

    return res.status(statusCode).json({
      success: false,
      message,
      code,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send paginated response
   * @param {Object} res - Express response object
   * @param {string} message - Success message
   * @param {Array} data - Response data
   * @param {Object} pagination - Pagination info
   * @param {number} statusCode - HTTP status code
   */
  static paginated(
    res,
    message = "Success",
    data = [],
    pagination = {},
    statusCode = 200
  ) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      pagination: {
        page: pagination.page || 1,
        limit: pagination.limit || 10,
        total: pagination.total || 0,
        totalPages: pagination.totalPages || 0,
        hasNext: pagination.hasNext || false,
        hasPrev: pagination.hasPrev || false,
      },
      timestamp: new Date().toISOString(),
    });
  }
}
