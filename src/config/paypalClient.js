// src/config/paypalClient.js
import {
  Client,
  Environment,
  LogLevel,
  OrdersController,
  PaymentsController,
} from "@paypal/paypal-server-sdk";

const {
  PAYPAL_CLIENT_ID,
  PAYPAL_CLIENT_SECRET,
  PAYPAL_ENV = "live",
} = process.env;

const client = new Client({
  clientCredentialsAuthCredentials: {
    oAuthClientId: PAYPAL_CLIENT_ID,
    oAuthClientSecret: PAYPAL_CLIENT_SECRET,
  },
  environment:
    PAYPAL_ENV.toLowerCase() === "live"
      ? Environment.Production
      : Environment.Sandbox,
  logging: { logLevel: LogLevel.Info },
});

export const ordersController = new OrdersController(client);
export const paymentsController = new PaymentsController(client);
