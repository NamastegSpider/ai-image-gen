// Helper to dollars (string)

import { ordersController } from "../../../config/paypalClient.js";

const centsToAmount = (cents) => (cents / 100).toFixed(2);

export async function paypalCreateOrder({
  amountCents,
  currency = "USD",
  items = [],
  shipping,
}) {
  const value = centsToAmount(amountCents);

  const purchaseUnit = {
    amount: {
      currencyCode: currency,
      value,
      breakdown: { itemTotal: { currencyCode: currency, value } },
    },
    items: items?.length
      ? items.map((it) => ({
          name: it.planName || it.name || "Item",
          unitAmount: { currencyCode: currency, value },
          quantity: "1",
          sku: it.planId || it.sku || "sku",
          description: it.description || "Order item",
        }))
      : [
          {
            name: "Order",
            unitAmount: { currencyCode: currency, value },
            quantity: "1",
            sku: "order",
            description: "Single order",
          },
        ],
  };

  if (shipping?.addressLine1) {
    purchaseUnit.shipping = {
      address: {
        addressLine1: shipping.addressLine1,
        addressLine2: shipping.addressLine2 || "",
        adminArea2: shipping.adminArea2, // city
        adminArea1: shipping.adminArea1, // state
        postalCode: shipping.postalCode,
        countryCode: shipping.countryCode || "US",
      },
    };
  }

  const req = {
    body: { intent: "CAPTURE", purchaseUnits: [purchaseUnit] },
    prefer: "return=minimal",
  };

  const { body, ...httpResponse } = await ordersController.createOrder(req);
  const json = JSON.parse(body);
  return { statusCode: httpResponse.statusCode, orderID: json.id, raw: json };
}

export async function paypalCaptureOrder(paypalOrderId) {
  const req = { id: paypalOrderId, prefer: "return=minimal" };
  const { body, ...httpResponse } = await ordersController.captureOrder(req);
  const json = JSON.parse(body);

  // Best-effort extraction
  const cap = json?.purchase_units?.[0]?.payments?.captures?.[0] ?? {};
  return {
    statusCode: httpResponse.statusCode,
    status: cap.status || json.status,
    captureId: cap.id,
    raw: json,
  };
}
