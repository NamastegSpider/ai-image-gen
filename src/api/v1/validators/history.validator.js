import { ApiError } from "../../../utils/apiError.js";

/**
 * Validate history fetch request
 * Expects query params on GET:
 *   - userId: string (required)
 *   - type: "all" | "remix" | "analyze" | "variation" (required)
 *   - exportToCsv: optional (string boolean: "true"/"false")
 */
export const validateHistoryRequest = (req, res, next) => {
  try {
    const { userId, type , exportToCsv} = req.query || {};

    // userId required
    if (!userId || typeof userId !== "string" || !userId.trim()) {
      throw new ApiError(400, "userId is required", "MISSING_USER_ID");
    }

    // type required and must be one of allowed
    const allowed = new Set(["all", "remix", "analyze", "variation"]);
    const normalizedType = typeof type === "string" ? type.trim().toLowerCase() : undefined;

    if (!normalizedType) {
      throw new ApiError(400, "type is required", "MISSING_TYPE");
    }

    if (!allowed.has(normalizedType)) {
      throw new ApiError(
        400,
        "type must be one of: all | remix | analyze | variation",
        "INVALID_TYPE"
      );
    }

    // normalize exportToCsv if provided (accept "true"/"1"/"yes")
    const normalizedExport =
      typeof exportToCsv === "string"
        ? ["true", "1", "yes"].includes(exportToCsv.trim().toLowerCase())
        : Boolean(exportToCsv);

    // Optionally attach normalized/validated values
    req.validated = { ...(req.validated || {}), userId: userId.trim(), type: normalizedType , exportToCsv: normalizedExport };

    next();
  } catch (error) {
    next(error);
  }
};

const historyValidator = {
  validateHistoryRequest,
};

export { historyValidator };