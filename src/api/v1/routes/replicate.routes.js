import express from "express";
import { replicateController } from "../../v1/controllers/replicate.controller.js";
import { asyncHandler } from "../../../middlewares/asyncHandler.middleware.js";
import { validateUnifiedReplicateRequest } from "#validators/replicate.validator.js";

const router = express.Router();

/**
 * @route   POST /api/v1/replicate/run
 * @desc    Generate images using Replicate AI models (single entry)
 * @access  Public
 */
router.post(
  "/run",
  validateUnifiedReplicateRequest,
  asyncHandler(replicateController.runReplicateModel)
);

/**
 * @route   POST /api/v1/replicate/debug
 * @desc    Debug endpoint for testing without using credits
 * @access  Public
 */
router.post("/debug", asyncHandler(replicateController.debugRequest));

/**
 * @route   POST /api/v1/replicate/test-simple
 * @desc    Test endpoint with simple Stable Diffusion model
 * @access  Public
 */
router.post("/test-simple", asyncHandler(replicateController.testSimpleModel));

/**
 * @route   GET /api/v1/replicate/health
 * @desc    Check Replicate service health
 * @access  Public
 */
router.get("/health", asyncHandler(replicateController.getHealth));

export default router;
