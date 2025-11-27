import { ApiError } from "../../../utils/apiError.js";

/**
 * Validate PayPal order creation request
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const validatePayPalOrder = (req, res, next) => {
  try {
    const { userId, amountCents, currency, items } = req.body;

    // Validate required fields
    if (!userId) {
      throw new ApiError(400, "User ID is required", "MISSING_USER_ID");
    }

    if (!amountCents) {
      throw new ApiError(400, "Amount in cents is required", "MISSING_AMOUNT");
    }

    // Validate amount
    if (typeof amountCents !== "number" || amountCents <= 0) {
      throw new ApiError(
        400,
        "Amount must be a positive number",
        "INVALID_AMOUNT"
      );
    }

    if (amountCents > 1000000) {
      // $10,000 limit
      throw new ApiError(
        400,
        "Amount exceeds maximum limit",
        "AMOUNT_TOO_HIGH"
      );
    }

    // Validate currency
    if (currency && typeof currency !== "string") {
      throw new ApiError(400, "Currency must be a string", "INVALID_CURRENCY");
    }

    // Validate items if provided
    if (items) {
      if (!Array.isArray(items)) {
        throw new ApiError(400, "Items must be an array", "INVALID_ITEMS");
      }

      for (let i = 0; i < items.length; i++) {
        const item = items[i];

        if (!item.planName) {
          throw new ApiError(
            400,
            `Item at index ${i} must have a name`,
            "MISSING_ITEM_NAME"
          );
        }

        if (!item.price || typeof item.price !== "number" || item.price <= 0) {
          throw new ApiError(
            400,
            `Item at index ${i} must have a valid amount`,
            "INVALID_ITEM_UNIT_AMOUNT"
          );
        }
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

const paypalValidator = {
  validatePayPalOrder,
};

export { paypalValidator };
