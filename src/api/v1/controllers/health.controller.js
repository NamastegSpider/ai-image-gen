// import { healthService } from "../../v1/services/health.service.js";
// import { logger } from "../../../utils/logger.js";
// import { ApiResponse } from "../../../utils/apiResponse.js";
// import { ApiError } from "../../../utils/apiError.js";

// /**
//  * Get overall system health status
//  * @param {Object} req - Express request object
//  * @param {Object} res - Express response object
//  */
// export const getSystemHealth = async (req, res) => {
//   try {
//     const healthStatus = await healthService.getSystemHealth();

//     return ApiResponse.success(res, "System health check", healthStatus);
//   } catch (error) {
//     logger.error("❌ System health check failed:", error);
//     return ApiResponse.error(
//       res,
//       new ApiError(
//         500,
//         "System health check failed",
//         "SYSTEM_HEALTH_CHECK_ERROR"
//       )
//     );
//   }
// };

// /**
//  * Get detailed health information for all services
//  * @param {Object} req - Express request object
//  * @param {Object} res - Express response object
//  */
// export const getDetailedHealth = async (req, res) => {
//   try {
//     const detailedHealth = await healthService.getDetailedHealth();

//     return ApiResponse.success(res, "Detailed health check", detailedHealth);
//   } catch (error) {
//     logger.error("❌ Detailed health check failed:", error);
//     return ApiResponse.error(
//       res,
//       new ApiError(
//         500,
//         "Detailed health check failed",
//         "DETAILED_HEALTH_CHECK_ERROR"
//       )
//     );
//   }
// };

// /**
//  * Check if the service is ready to handle requests
//  * @param {Object} req - Express request object
//  * @param {Object} res - Express response object
//  */
// export const getReadiness = async (req, res) => {
//   try {
//     const readiness = await healthService.getReadiness();

//     if (readiness.ready) {
//       return ApiResponse.success(res, "Service is ready", readiness);
//     } else {
//       return ApiResponse.error(
//         res,
//         new ApiError(
//           503,
//           "Service is not ready",
//           "SERVICE_NOT_READY",
//           readiness
//         )
//       );
//     }
//   } catch (error) {
//     logger.error("❌ Readiness check failed:", error);
//     return ApiResponse.error(
//       res,
//       new ApiError(503, "Readiness check failed", "READINESS_CHECK_ERROR")
//     );
//   }
// };

// /**
//  * Check if the service is alive (liveness probe)
//  * @param {Object} req - Express request object
//  * @param {Object} res - Express response object
//  */
// export const getLiveness = async (req, res) => {
//   try {
//     const liveness = await healthService.getLiveness();

//     return ApiResponse.success(res, "Service is alive", liveness);
//   } catch (error) {
//     logger.error("❌ Liveness check failed:", error);
//     return ApiResponse.error(
//       res,
//       new ApiError(503, "Service is not alive", "LIVENESS_CHECK_ERROR")
//     );
//   }
// };

// const healthController = {
//   getSystemHealth,
//   getDetailedHealth,
//   getReadiness,
//   getLiveness
// };

// // Export the controller object as a named export
// export { healthController };
