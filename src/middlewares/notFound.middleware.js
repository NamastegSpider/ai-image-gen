import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";

/**
 * Handle 404 Not Found errors
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const notFoundHandler = (req, res, next) => {
  const error = new ApiError(
    404,
    `Route ${req.originalUrl} not found`,
    "ROUTE_NOT_FOUND"
  );

  return ApiResponse.error(res, error);
};
