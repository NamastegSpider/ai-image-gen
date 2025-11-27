import { unifiedHistoryController } from "#controllers/history.controller.js";
import { validateHistoryRequest } from "#validators/history.validator.js";
import { asyncHandler } from "../../../middlewares/asyncHandler.middleware.js";
import { Router } from "express";

const router = Router();

router.get(
  "/",
  validateHistoryRequest,
  asyncHandler(unifiedHistoryController)
);

export default router;
