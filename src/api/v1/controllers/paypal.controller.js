// src/controllers/paypal.controller.js
import {
  paypalCreateOrder,
  paypalCaptureOrder,
} from "../services/paypal.service.js";
import {
  insertOrderRow,
  setPaypalInfo,
  markCaptured,
  fetchOrders,
} from "../services/order.service.js";
import { processSubscriptionCreation } from "#services/subscription.service.js";

export const createOrder = async (req, res, next) => {
  try {
    const { userId, amountCents, currency = "USD", items, shipping } = req.body;

    if (!userId || !amountCents) {
      return res.status(400).json({ message: "Missing userId or amountCents" });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Missing or Inavlid items" });
    }

    // 1) create DB row
    const { dbOrderId } = await insertOrderRow({
      userId,
      amountCents,
      currency,
      items,
    });

    // 2) create PayPal order
    const { orderID, raw } = await paypalCreateOrder({
      amountCents,
      currency,
      items,
      shipping,
    });

    // 3) link PayPal info to DB row
    await setPaypalInfo({ dbOrderId, paypalOrderId: orderID, raw });

    // Return both IDs so client can stash dbOrderId for later
    res.status(201).json({ orderID, dbOrderId, status: "created" });
  } catch (err) {
    next(err);
  }
};

export const captureOrder = async (req, res, next) => {
  const startTime = Date.now();
  try {
    const { paypalOrderId } = req.params;

    if (!paypalOrderId) {
      return res.status(400).json({ message: "missing paypal order Id" });
    }

    const { status, captureId, raw } = await paypalCaptureOrder(paypalOrderId);

    if (status !== "COMPLETED") {
      return res.status(400).json({ status, message: "Capture not completed" });
    }

    const result = await markCaptured({ paypalOrderId, captureId, raw });

    console.log("result after capturing the order", result);

    console.log("result-ITEMS after capturing the order", result.items);

    try {
      const subscriptions = await processSubscriptionCreation({
        userId: result.user_id,
        orderId: result.id,
        items: result.items,
      });

      console.log("subscriptions added sucessfully", subscriptions);
    } catch (err) {
      console.log("failed to add subscriptions", err);
    }
    const dbOrderId = result.id;
    res.json({
      status,
      captureId,
      dbOrderId,
      orderID: paypalOrderId,
      amountCents: result.amount_cents,
      currency: result.currency,
    });
  } catch (err) {
    next(err);
  }
};

export const getOrders = async (req, res, next) => {
  try {
    const { userId, status } = req.query;
    const data = await fetchOrders({ userId, status });
    res.json({ orders: data });
  } catch (err) {
    next(err);
  }
};

const ordersController = {
  createOrder,
  captureOrder,
  getOrders,
};

export default ordersController;
