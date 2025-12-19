import { replicateService } from "../../v1/services/replicate.service.js";
import { logger } from "../../../utils/logger.js";
import { ApiResponse } from "../../../utils/apiResponse.js";
import { ApiError } from "../../../utils/apiError.js";
import { RemixRepository } from "../repositories/modelRepository.js";
import { persistRemixJob } from "#services/dbInsert.service.js";
import { ensureImage } from "#utils/s3Upload.js";
import usageLimitService from "#services/usageLimit.service.js";

/**
 * Generate image using Replicate AI models
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const generateImage = async (req, res) => {
  try {
    const {
      prompt,
      pose_image_path,
      images,
      mask_image,
      modelConfig = {},
    } = req.body;

    logger.info("🔄 Starting image generation request", {
      prompt: prompt?.substring(0, 50) + "...",
      hasPoseImage: !!pose_image_path,
      imagesCount: images?.length || 0,
      hasMaskImage: !!mask_image,
    });

    const result = await replicateService.generateImage({
      prompt,
      pose_image_path,
      images,
      mask_image,
      modelConfig,
    });
    logger.info("result received using replicate service", result);

    return res.status(200).json({
      success: true,
      message: "Multi-image Kontext generation completed",
      output: result.output,
    });
  } catch (error) {
    logger.error("❌ Image generation failed:", error);

    if (error instanceof ApiError) {
      return ApiResponse.error(res, error);
    }

    return ApiResponse.error(
      res,
      new ApiError(
        500,
        "Internal server error during image generation",
        "REPLICATE_GENERATION_ERROR"
      )
    );
  }
};

/**
 * Debug endpoint for testing without using credits
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const debugRequest = async (req, res) => {
  try {
    const { modelVersion, prompt, face_image_path, images, modelConfig } =
      req.body;

    logger.info("🔍 Debug request received:", {
      modelVersion,
      prompt: prompt?.substring(0, 50) + "...",
      hasFaceImage: !!face_image_path,
      imagesCount: images?.length || 0,
    });

    const mockResponse = {
      output: [
        "https://example.com/mock-generated-image-1.jpg",
        "https://example.com/mock-generated-image-2.jpg",
      ],
      debug: {
        requestValid: true,
        mockResponse: true,
        timestamp: new Date().toISOString(),
        requestData: {
          modelVersion,
          prompt,
          hasFaceImage: !!face_image_path,
          imagesCount: images?.length || 0,
          modelConfig,
        },
      },
    };

    return ApiResponse.success(res, "Debug request processed", mockResponse);
  } catch (error) {
    logger.error("❌ Debug request failed:", error);
    return ApiResponse.error(
      res,
      new ApiError(
        500,
        "Debug request processing failed",
        "DEBUG_REQUEST_ERROR"
      )
    );
  }
};

/**
 * Test endpoint with simple Stable Diffusion model
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const testSimpleModel = async (req, res) => {
  try {
    logger.info("🧪 Testing with simple Stable Diffusion model...");

    const result = await replicateService.testSimpleModel();

    logger.info("✅ Simple model test completed successfully");

    return ApiResponse.success(res, "Simple model test successful", result);
  } catch (error) {
    logger.error("❌ Simple model test failed:", error);
    return ApiResponse.error(
      res,
      new ApiError(500, "Simple model test failed", "SIMPLE_MODEL_TEST_ERROR")
    );
  }
};

/**
 * Get Replicate service health status
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getHealth = async (req, res) => {
  try {
    const healthStatus = await replicateService.getHealthStatus();

    return ApiResponse.success(
      res,
      "Replicate service health check",
      healthStatus
    );
  } catch (error) {
    logger.error("❌ Health check failed:", error);
    return ApiResponse.error(
      res,
      new ApiError(500, "Health check failed", "HEALTH_CHECK_ERROR")
    );
  }
};

/**
 * Generate image(s) using flux-kontext-apps/multi-image-kontext-pro
 */
export const generateImageMulti = async (req, res) => {
  try {
    const {
      modelVersion,
      prompt,
      images,
      face_image_path,
      pose_image_path,
      modelConfig = {},
    } = req.body;

    logger.info(
      "🔄 Starting multi-image Kontext generation at the level of controller",
      {
        modelVersion,
        prompt: prompt?.substring(0, 50) + "...",
        imagesCount: images?.length || 0,
        hasFaceImage: !!face_image_path,
        hasPoseImage: !!pose_image_path,
        modelConfig,
      }
    );

    const result = await replicateService.generateImageMulti({
      prompt,
      images,
      face_image_path,
    });

    logger.info("✅ Multi-image Kontext generation completed", result);

    return res.status(200).json({
      success: true,
      message: "Multi-image Kontext generation completed",
      output: result.output,
    });
  } catch (error) {
    logger.error("❌ Multi-image Kontext generation failed:", error);

    if (error instanceof ApiError) {
      return ApiResponse.error(res, error);
    }

    return ApiResponse.error(
      res,
      new ApiError(
        500,
        "Internal server error during multi-image generation",
        "REPLICATE_MULTI_GENERATION_ERROR"
      )
    );
  }
};

/**
 * Generate image using lucataco/omnigen2
 */
export const generateOmnigen2 = async (req, res) => {
  try {
    const {
      modelVersion,
      prompt,
      images,
      face_image_path,
      modelConfig = {},
    } = req.body;

    logger.info("🔄 Starting Omnigen2 generation", {
      modelVersion,
      prompt: prompt?.substring(0, 50) + "...",
      imagesCount: images?.length || 0,
      hasFaceImage: !!face_image_path,
      modelConfig,
    });

    const result = await replicateService.generateOmnigen2({
      modelVersion,
      prompt,
      images,
      face_image_path,
      modelConfig,
    });

    console.log("✅ Omnigen2 generation completed", result);

    return res.status(200).json({
      success: true,
      message: "Multi-image Kontext generation completed",
      output: result.output,
    });
  } catch (error) {
    logger.error("❌ Omnigen2 generation failed:", error);
    if (error instanceof ApiError) {
      return ApiResponse.error(res, error);
    }
    return ApiResponse.error(
      res,
      new ApiError(
        500,
        "Internal server error during Omnigen2 generation",
        "REPLICATE_OMNIGEN2_GENERATION_ERROR"
      )
    );
  }
};

/**
 * Unified parent controller that dispatches to appropriate service based on a model flag
 * Accepts body with common fields and a `model` or `modelName` specifying which model to run.
 */
export const runReplicateModel = async (req, res) => {
  try {
    const {
      model,
      modelVersion,
      prompt,
      images,
      face_image_path,
      modelConfig = {},
      userId,
      productInfo,
      personalInfo,
    } = req.body;

    // Hardcode qwen/qwen-image-edit-plus as primary model, fallback to input model if not available
    const hardcodedModel = "qwen/qwen-image-edit-plus";
    //const hardcodedModel="google/gemini-3-pro-image-preview"
    let selectedModel = hardcodedModel;

    // If hardcoded model is not available, use input model as fallback
    if (!RemixRepository[hardcodedModel]) {
      selectedModel = model || hardcodedModel;
    }

    const modelFn = RemixRepository[selectedModel];
    if (!modelFn) {
      throw new ApiError(
        400,
        `Unsupported model: ${selectedModel}`,
        "UNSUPPORTED_MODEL"
      );
    }

    console.log("The current model is :", selectedModel);

    const eligibility = await usageLimitService.checkJobEligibility(
      userId,
      "remix"
    );
    if (!eligibility.canPerform) {
      return res.status(403).json({
        success: false,
        error: eligibility.error,
        message:
          "Either You have Exceeded your free plan usage limits or Your Subsription has Expired",
      });
    }

    logger.info(
      "🔄 Starting Remix-Image generation at the level of Unified controller",
      {
        modelVersion,
        prompt: prompt?.substring(0, 50) + "...",
        imagesCount: images?.length || 0,
        hasFaceImage: !!face_image_path,
        modelConfig,
        productInfo,
        personalInfo,
      }
    );

    const faceImage = await ensureImage(face_image_path, {
      filename: "personImage.jpg", // optional but helpful
      contentType: "image/jpeg", // important for raw base64
    });

    const image = await ensureImage(images[0], {
      filename: "productImage.jpg",
      contentType: "image/jpeg",
    });
    // console.log("The face image s3 url  is ", faceImage.url);
    // console.log("The product image s3 url is ", image.url);

    const result = await modelFn({
      prompt,
      images: [image.url],
      face_image_path: faceImage.url,
      modelConfig,
      modelVersion,
      productInfo,
      personalInfo,
    });

    logger.info("✅ Remix-Image generation completed", result);

    const replicateUrl = result.output;
    console.log("This is the replicate url", replicateUrl);

    try {
      await persistRemixJob({
        userId: userId,
        prompt,
        images: [image.url],
        face_image_path: faceImage.url,
        replicateUrl,
        provider: "replicate",
        providerRunId: result.id,
      });
    } catch (dbErr) {
      logger.error("⚠️ Failed to persist remix job to DB", dbErr);
    }

    try {
      const incrementUsage = await usageLimitService.incrementUsage(
        userId,
        "remix"
      );
      console.log("incrementUsage", incrementUsage);
    } catch (error) {
      console.error("❌ Failed to increment usage counter:", error);
    }

    return res.status(200).json({
      success: true,
      message: "Remix-Image generation completed",
      output: result.output,
    });
  } catch (error) {
    logger.error(
      "❌ Remix-Image generation failed via Unified Controller:",
      error
    );

    if (error instanceof ApiError) {
      return ApiResponse.error(res, error);
    }

    return ApiResponse.error(
      res,
      new ApiError(500, "Internal server error during remix-image generation")
    );
  }
};

const replicateController = {
  generateImage,
  generateImageMulti,
  generateOmnigen2,
  debugRequest,
  testSimpleModel,
  getHealth,
  runReplicateModel,
};

export { replicateController };
