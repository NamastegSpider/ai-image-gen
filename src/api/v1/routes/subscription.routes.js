// src/routes/subscription.routes.js
import { Router } from "express";
import {
  getPlans,
  getMySubscription,
  submitContactSales
} from "../controllers/subscription.controller.js";

const router = Router();

/**
 * @route   GET /api/v1/subscription/plans
 * @desc    Get all subscription plans (public)
 * @access  Public
 */
router.get("/plans", getPlans);

/**
 * @route   POST /api/v1/subscription/my-subscription
 * @desc    Get current user's subscription details
 * @access  Public (with userId validation)
 */
router.post("/my-subscription", getMySubscription);

/**
 * @route   POST /api/v1/subscription/contact-sales
 * @desc    Submit contact sales form
 * @access  Public
 */
router.post("/contact-sales", submitContactSales);

export default router;
