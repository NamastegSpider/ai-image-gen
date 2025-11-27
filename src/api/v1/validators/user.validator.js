import { ApiError } from "../../../utils/apiError.js";

export const validateGetProfile = (req, res, next) => {
  const { userId } = req.body;
  if (!userId) {
    throw new ApiError(400, "User ID is required", "MISSING_USER_ID");
  }
  next();
};
