// import { replicateService } from "./replicate.service.js";
// import { paypalService } from "./paypal.service.js";
// import { logger } from "../../../utils/logger.js";

// /**
//  * Get overall system health status
//  * @returns {Promise<Object>} System health status
//  */
// export const getSystemHealth = async () => {
//   try {
//     const timestamp = new Date().toISOString();

//     // Check core services
//     const services = {
//       replicate: !!process.env.REPLICATE_API_TOKEN,
//       paypal: !!process.env.BRAINTREE_MERCHANT_ID,
//       supabase: !!process.env.SUPABASE_URL,
//     };

//     // Determine overall status
//     const allServicesHealthy = Object.values(services).every(
//       (status) => status
//     );
//     const status = allServicesHealthy ? "healthy" : "degraded";

//     return {
//       status,
//       timestamp,
//       services,
//       uptime: process.uptime(),
//       memory: process.memoryUsage(),
//       nodeVersion: process.version,
//       environment: process.env.NODE_ENV || "development",
//     };
//   } catch (error) {
//     logger.error("❌ System health check failed:", error);
//     return {
//       status: "unhealthy",
//       timestamp: new Date().toISOString(),
//       error: error.message,
//       services: {
//         replicate: false,
//         paypal: false,
//         supabase: false,
//       },
//     };
//   }
// };

// /**
//  * Get detailed health information for all services
//  * @returns {Promise<Object>} Detailed health information
//  */
// export const getDetailedHealth = async () => {
//   try {
//     const timestamp = new Date().toISOString();

//     // Get individual service health statuses
//     const replicateHealth = await replicateService
//       .getHealthStatus()
//       .catch(() => ({
//         status: "unhealthy",
//         error: "Failed to check Replicate health",
//       }));

//     const paypalHealth = await paypalService.getHealthStatus().catch(() => ({
//       status: "unhealthy",
//       error: "Failed to check PayPal health",
//     }));

//     // Determine overall status
//     const serviceStatuses = [replicateHealth.status, paypalHealth.status];
//     const allHealthy = serviceStatuses.every((status) => status === "healthy");
//     const anyUnhealthy = serviceStatuses.some(
//       (status) => status === "unhealthy"
//     );

//     let overallStatus = "healthy";
//     if (anyUnhealthy) {
//       overallStatus = "unhealthy";
//     } else if (!allHealthy) {
//       overallStatus = "degraded";
//     }

//     return {
//       status: overallStatus,
//       timestamp,
//       services: {
//         replicate: replicateHealth,
//         paypal: paypalHealth,
//       },
//       system: {
//         uptime: process.uptime(),
//         memory: process.memoryUsage(),
//         nodeVersion: process.version,
//         environment: process.env.NODE_ENV || "development",
//         platform: process.platform,
//         arch: process.arch,
//       },
//     };
//   } catch (error) {
//     logger.error("❌ Detailed health check failed:", error);
//     return {
//       status: "unhealthy",
//       timestamp: new Date().toISOString(),
//       error: error.message,
//       services: {
//         replicate: { status: "unknown", error: "Failed to check" },
//         paypal: { status: "unknown", error: "Failed to check" },
//       },
//     };
//   }
// };

// /**
//  * Check if the service is ready to handle requests
//  * @returns {Promise<Object>} Readiness status
//  */
// export const getReadiness = async () => {
//   try {
//     const timestamp = new Date().toISOString();

//     // Check if all required environment variables are present
//     const requiredEnvVars = [
//       "REPLICATE_API_TOKEN",
//       "SUPABASE_URL",
//       "SUPABASE_ANON_KEY",
//     ];

//     const missingEnvVars = requiredEnvVars.filter(
//       (varName) => !process.env[varName]
//     );

//     if (missingEnvVars.length > 0) {
//       return {
//         ready: false,
//         timestamp,
//         error: `Missing required environment variables: ${missingEnvVars.join(
//           ", "
//         )}`,
//         missingEnvVars,
//       };
//     }

//     // Check if core services are accessible
//     const replicateHealth = await replicateService
//       .getHealthStatus()
//       .catch(() => null);
//     const paypalHealth = await paypalService
//       .getHealthStatus()
//       .catch(() => null);

//     const servicesReady = replicateHealth && paypalHealth;

//     if (!servicesReady) {
//       return {
//         ready: false,
//         timestamp,
//         error: "One or more core services are not accessible",
//         services: {
//           replicate: !!replicateHealth,
//           paypal: !!paypalHealth,
//         },
//       };
//     }

//     return {
//       ready: true,
//       timestamp,
//       services: {
//         replicate: replicateHealth.status === "healthy",
//         paypal: paypalHealth.status === "healthy",
//       },
//     };
//   } catch (error) {
//     logger.error("❌ Readiness check failed:", error);
//     return {
//       ready: false,
//       timestamp: new Date().toISOString(),
//       error: error.message,
//     };
//   }
// };

// /**
//  * Check if the service is alive (liveness probe)
//  * @returns {Promise<Object>} Liveness status
//  */
// export const getLiveness = async () => {
//   try {
//     const timestamp = new Date().toISOString();

//     // Basic liveness check - just ensure the process is running
//     return {
//       alive: true,
//       timestamp,
//       uptime: process.uptime(),
//       memory: process.memoryUsage(),
//       pid: process.pid,
//     };
//   } catch (error) {
//     logger.error("❌ Liveness check failed:", error);
//     return {
//       alive: false,
//       timestamp: new Date().toISOString(),
//       error: error.message,
//     };
//   }
// };

// const healthService = {
//   getSystemHealth,
//   getDetailedHealth,
//   getReadiness,
//   getLiveness
// };

// export { healthService };
