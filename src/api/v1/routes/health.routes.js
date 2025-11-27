// import express from "express";
// import { healthController } from "../../v1/controllers/health.controller.js";
// import { asyncHandler } from "../../../middlewares/asyncHandler.middleware.js";

// const router = express.Router();

// /**
//  * @route   GET /api/v1/health
//  * @desc    Get overall system health status
//  * @access  Public
//  */
// router.get("/", asyncHandler(healthController.getSystemHealth));

// /**
//  * @route   GET /api/v1/health/detailed
//  * @desc    Get detailed health information for all services
//  * @access  Public
//  */
// router.get("/detailed", asyncHandler(healthController.getDetailedHealth));

// /**
//  * @route   GET /api/v1/health/ready
//  * @desc    Check if the service is ready to handle requests
//  * @access  Public
//  */
// router.get("/ready", asyncHandler(healthController.getReadiness));

// /**
//  * @route   GET /api/v1/health/live
//  * @desc    Check if the service is alive (liveness probe)
//  * @access  Public
//  */
// router.get("/live", asyncHandler(healthController.getLiveness));

// export default router;
