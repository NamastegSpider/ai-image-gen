import express from "express";
import { asyncHandler } from "../../../middlewares/asyncHandler.middleware.js";
import {
  getProfile,
  getMyUsage,
  updateProfile,
} from "#controllers/user.controller.js";
import { validateGetProfile } from "#validators/user.validator.js";
import { unifiedHistoryController } from "#controllers/history.controller.js";
import { validateHistoryRequest } from "#validators/history.validator.js";

const router = express.Router();
// POST /api/v1/user/profile
router.post("/profile", validateGetProfile, asyncHandler(getProfile));

// PATCH /api/v1/user/profile
router.patch("/update", asyncHandler(updateProfile));

// POST /api/v1/user/usage
router.post("/usage", validateGetProfile, asyncHandler(getMyUsage));

// GET /api/v1/user/user-history
router.get(
  "/user-history",
  validateHistoryRequest,
  asyncHandler(unifiedHistoryController)
);

export default router;
