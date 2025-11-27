import { ApiError } from "../../../utils/apiError.js";

/**
 * Validate replicate request parameters
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const validateReplicateRequest = (req, res, next) => {
  try {
    const { prompt, pose_image_path, images, mask_image, modelConfig } =
      req.body;

    // Validate required fields
    if (!prompt) {
      throw new ApiError(400, "Prompt is required", "MISSING_PROMPT");
    }

    if (!pose_image_path) {
      throw new ApiError(
        400,
        "Pose image path is required",
        "MISSING_POSE_IMAGE"
      );
    }

    if (!images || !Array.isArray(images) || images.length === 0) {
      throw new ApiError(
        400,
        "Images array is required and must not be empty",
        "MISSING_IMAGES"
      );
    }

    // Validate prompt length
    if (typeof prompt !== "string" || prompt.trim().length === 0) {
      throw new ApiError(
        400,
        "Prompt must be a non-empty string",
        "INVALID_PROMPT"
      );
    }

    if (prompt.length > 1000) {
      throw new ApiError(
        400,
        "Prompt is too long (max 1000 characters)",
        "PROMPT_TOO_LONG"
      );
    }

    // Validate image URLs
    if (!isValidUrl(pose_image_path)) {
      throw new ApiError(
        400,
        "Invalid pose image URL",
        "INVALID_POSE_IMAGE_URL"
      );
    }

    for (let i = 0; i < images.length; i++) {
      if (!isValidUrl(images[i])) {
        throw new ApiError(
          400,
          `Invalid image URL at index ${i}`,
          "INVALID_IMAGE_URL"
        );
      }
    }

    // Validate mask image if provided
    if (mask_image && !isValidUrl(mask_image)) {
      throw new ApiError(
        400,
        "Invalid mask image URL",
        "INVALID_MASK_IMAGE_URL"
      );
    }

    // Validate modelConfig if provided
    if (modelConfig && typeof modelConfig !== "object") {
      throw new ApiError(
        400,
        "Model config must be an object",
        "INVALID_MODEL_CONFIG"
      );
    }

    // Validate modelConfig parameters if provided
    if (modelConfig) {
      if (
        modelConfig.guidance_scale &&
        (typeof modelConfig.guidance_scale !== "number" ||
          modelConfig.guidance_scale < 0 ||
          modelConfig.guidance_scale > 20)
      ) {
        throw new ApiError(
          400,
          "Guidance scale must be a number between 0 and 20",
          "INVALID_GUIDANCE_SCALE"
        );
      }

      if (
        modelConfig.num_inference_steps &&
        (typeof modelConfig.num_inference_steps !== "number" ||
          modelConfig.num_inference_steps < 1 ||
          modelConfig.num_inference_steps > 100)
      ) {
        throw new ApiError(
          400,
          "Number of inference steps must be a number between 1 and 100",
          "INVALID_INFERENCE_STEPS"
        );
      }

      if (
        modelConfig.max_width &&
        (typeof modelConfig.max_width !== "number" ||
          modelConfig.max_width < 64 ||
          modelConfig.max_width > 2048)
      ) {
        throw new ApiError(
          400,
          "Max width must be a number between 64 and 2048",
          "INVALID_MAX_WIDTH"
        );
      }

      if (
        modelConfig.max_height &&
        (typeof modelConfig.max_height !== "number" ||
          modelConfig.max_height < 64 ||
          modelConfig.max_height > 2048)
      ) {
        throw new ApiError(
          400,
          "Max height must be a number between 64 and 2048",
          "INVALID_MAX_HEIGHT"
        );
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Validate lucataco/omnigen2 request parameters
 */
export const validateOmnigen2Request = (req, res, next) => {
  try {
    const { prompt, images, face_image_path, modelVersion, modelConfig } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      throw new ApiError(400, "Prompt is required", "MISSING_PROMPT");
    }
    if (prompt.length > 1000) {
      throw new ApiError(400, "Prompt is too long (max 1000 characters)", "PROMPT_TOO_LONG");
    }

    if (!Array.isArray(images) || images.length === 0) {
      throw new ApiError(400, "Images array with at least 1 URL is required", "MISSING_IMAGES");
    }
    if (!isValidUrl(images[0])) {
      throw new ApiError(400, "images[0] must be a valid URL (product image)", "INVALID_IMAGE_URL");
    }

    if (!face_image_path || !isValidUrl(face_image_path)) {
      throw new ApiError(400, "Valid face_image_path URL is required", "INVALID_FACE_IMAGE_URL");
    }

    if (modelVersion && typeof modelVersion !== "string") {
      throw new ApiError(400, "modelVersion must be a string", "INVALID_MODEL_VERSION");
    }

    if (modelConfig && typeof modelConfig !== "object") {
      throw new ApiError(400, "Model config must be an object", "INVALID_MODEL_CONFIG");
    }

    if (modelConfig) {
      const {
        width,
        height,
        max_pixels,
        num_inference_steps,
        text_guidance_scale,
        image_guidance_scale,
        cfg_range_start,
        cfg_range_end,
      } = modelConfig;

      if (width !== undefined && (typeof width !== "number" || width < 64 || width > 2048)) {
        throw new ApiError(400, "width must be between 64 and 2048", "INVALID_WIDTH");
      }
      if (height !== undefined && (typeof height !== "number" || height < 64 || height > 2048)) {
        throw new ApiError(400, "height must be between 64 and 2048", "INVALID_HEIGHT");
      }
      if (max_pixels !== undefined && (typeof max_pixels !== "number" || max_pixels < 65536 || max_pixels > 16777216)) {
        throw new ApiError(400, "max_pixels must be between 65,536 and 16,777,216", "INVALID_MAX_PIXELS");
      }
      if (num_inference_steps !== undefined && (typeof num_inference_steps !== "number" || num_inference_steps < 1 || num_inference_steps > 200)) {
        throw new ApiError(400, "num_inference_steps must be 1-200", "INVALID_INFERENCE_STEPS");
      }
      if (text_guidance_scale !== undefined && (typeof text_guidance_scale !== "number" || text_guidance_scale < 0 || text_guidance_scale > 20)) {
        throw new ApiError(400, "text_guidance_scale must be 0-20", "INVALID_TEXT_GUIDANCE_SCALE");
      }
      if (image_guidance_scale !== undefined && (typeof image_guidance_scale !== "number" || image_guidance_scale < 0 || image_guidance_scale > 10)) {
        throw new ApiError(400, "image_guidance_scale must be 0-10", "INVALID_IMAGE_GUIDANCE_SCALE");
      }
      if (cfg_range_start !== undefined && (typeof cfg_range_start !== "number" || cfg_range_start < 0 || cfg_range_start > 1)) {
        throw new ApiError(400, "cfg_range_start must be 0-1", "INVALID_CFG_RANGE_START");
      }
      if (cfg_range_end !== undefined && (typeof cfg_range_end !== "number" || cfg_range_end < 0 || cfg_range_end > 1)) {
        throw new ApiError(400, "cfg_range_end must be 0-1", "INVALID_CFG_RANGE_END");
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Validate request for flux-kontext-apps/multi-image-kontext-pro
 * Expected body: { modelVersion?, prompt, images[array>=1], face_image_path, pose_image_path?, modelConfig? }
 */
export const validateReplicateMultiImageRequest = (req, res, next) => {
  try {
    const { modelVersion, prompt, images, face_image_path, pose_image_path, modelConfig } = req.body;

    // prompt required
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      throw new ApiError(400, "Prompt is required", "MISSING_PROMPT");
    }
    if (prompt.length > 1000) {
      throw new ApiError(400, "Prompt is too long (max 1000 characters)", "PROMPT_TOO_LONG");
    }

    // images[0] required
    if (!Array.isArray(images) || images.length === 0) {
      throw new ApiError(400, "Images array is required and must contain at least 1 url", "MISSING_IMAGES");
    }
    if (!isValidUrl(images[0])) {
      throw new ApiError(400, "Invalid image URL at index 0", "INVALID_IMAGE_URL");
    }
    // Validate rest URLs if provided
    for (let i = 1; i < images.length; i++) {
      if (!isValidUrl(images[i])) {
        throw new ApiError(400, `Invalid image URL at index ${i}`, "INVALID_IMAGE_URL");
      }
    }

    // face_image_path required
    if (!face_image_path || !isValidUrl(face_image_path)) {
      throw new ApiError(400, "Valid face_image_path is required", "MISSING_FACE_IMAGE");
    }

    // pose optional but if present must be url
    if (pose_image_path && !isValidUrl(pose_image_path)) {
      throw new ApiError(400, "Invalid pose_image_path URL", "INVALID_POSE_IMAGE_URL");
    }

    // modelVersion optional string
    if (modelVersion && typeof modelVersion !== "string") {
      throw new ApiError(400, "modelVersion must be a string if provided", "INVALID_MODEL_VERSION");
    }

    // modelConfig optional object
    if (modelConfig && typeof modelConfig !== "object") {
      throw new ApiError(400, "Model config must be an object", "INVALID_MODEL_CONFIG");
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Unified validator for single-entry replicate route.
 * Requires a model flag (model or modelName) and validates the payload based on it.
 */
export const validateUnifiedReplicateRequest = (req, res, next) => {
  try {
    const {
      model,
      prompt,
      images,
      face_image_path,
      modelConfig,
    } = req.body || {};

    const flag = (model).toString().trim().toLowerCase();
    if (!flag) {
      throw new ApiError(400, "Model flag (model or modelName) is required", "MISSING_MODEL_FLAG");
    }


    // Common prompt validation
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      throw new ApiError(400, "Prompt is required", "MISSING_PROMPT");
    }

    // images array basic checks when present
    if (images !== undefined) {
      if (!Array.isArray(images)) {
        throw new ApiError(400, "Images must be an array when provided", "INVALID_IMAGES");
      }
    }






    // modelConfig optional object
    if (modelConfig && typeof modelConfig !== "object") {
      throw new ApiError(400, "Model config must be an object", "INVALID_MODEL_CONFIG");
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Check if a string is a valid URL
 * @param {string} url - URL to validate
 * @returns {boolean} True if valid URL
 */
function isValidUrl(url) {
  if (typeof url !== "string") return false;

  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

const replicateValidator = {
  validateReplicateRequest,
  validateReplicateMultiImageRequest,
  validateOmnigen2Request,
  validateUnifiedReplicateRequest,
};

export { replicateValidator };