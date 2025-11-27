// src/routes/paypal.routes.js
import { Router } from "express";
import { createOrder, captureOrder, getOrders } from "../controllers/paypal.controller.js";

const router = Router();

router.post("/create-order", createOrder);
router.post("/capture-order/:paypalOrderId", captureOrder);
router.get("/orders", getOrders);

export default router;
