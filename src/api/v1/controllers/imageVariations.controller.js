import {
  generateImageVariations as svcGenerateImageVariations,
  generateFluxVariations as svcGenerateFluxVariations,
  generateFluxReduxVariations as svcGenerateFluxReduxVariations,
} from "#services/imageVariations.service.js";
import crypto from "crypto";
import { VariationModelRepository } from "../repositories/modelRepository.js";
import { ensureImage } from "#utils/s3Upload.js";
import { persistVariationJob } from "#services/dbInsert.service.js";
import usageLimitService from "#services/usageLimit.service.js";

// In-memory dedupe for identical concurrent variation requests
const inflight = new Map(); // key -> Promise

export const generateVariations = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "Image file is required (field name: 'image')",
      });
    }

    let { n, size, response_format, user } = req.body || {};

    // Normalize and validate
    const allowedSizes = new Set(["256x256", "512x512", "1024x1024"]);
    n = Number.isFinite(Number(n)) ? Math.max(1, Math.min(5, Number(n))) : 5;
    size =
      typeof size === "string" && allowedSizes.has(size) ? size : "1024x1024";
    response_format =
      typeof response_format === "string" &&
      ["url", "b64_json"].includes(response_format)
        ? response_format
        : "url";
    user = typeof user === "string" ? user : "clothing_app_user";

    // Dedupe key: file content + options
    const hash = crypto
      .createHash("sha1")
      .update(req.file.buffer)
      .digest("hex");
    const key = `${hash}:${n}:${size}:${response_format}:${user}`;

    if (inflight.has(key)) {
      const existing = inflight.get(key);
      const result = await existing;
      return res.status(200).json({ success: true, ...result });
    }

    const p = svcGenerateImageVariations(req.file, {
      n,
      size,
      response_format,
      user,
    }).finally(() => inflight.delete(key));

    inflight.set(key, p);

    const result = await p;
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("❌ generateVariations error:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: error.message || "Failed to generate variations",
    });
  }
};

export const generateFluxVariations = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "Image file is required (field name: 'image')",
      });
    }

    // Same dedupe key strategy but independent namespace for flux
    const { user = "clothing_app_user" } = req.body || {};
    const hash = crypto
      .createHash("sha1")
      .update(req.file.buffer)
      .digest("hex");
    const key = `flux:${hash}:${user}`;

    if (inflight.has(key)) {
      const existing = inflight.get(key);
      const result = await existing;
      return res.status(200).json({ success: true, ...result });
    }

    const p = svcGenerateFluxVariations(req.file).finally(() =>
      inflight.delete(key)
    );

    inflight.set(key, p);

    const result = await p;
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("❌ generateFluxVariations error:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: error.message || "Failed to generate flux variations",
    });
  }
};

export const generateFluxReduxVariations = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "Image file is required (field name: 'image')",
      });
    }

    const {
      guidance,
      megapixels,
      num_outputs,
      aspect_ratio,
      output_format,
      output_quality,
      num_inference_steps,
      user = "clothing_app_user",
    } = req.body || {};

    // Dedupe key including options
    const hash = crypto
      .createHash("sha1")
      .update(req.file.buffer)
      .digest("hex");
    const key = `flux-redux:${hash}:${guidance || ""}:${megapixels || ""}:${
      num_outputs || ""
    }:${aspect_ratio || ""}:${output_format || ""}:${output_quality || ""}:${
      num_inference_steps || ""
    }:${user}`;

    if (inflight.has(key)) {
      const existing = inflight.get(key);
      const result = await existing;
      return res.status(200).json({ success: true, ...result });
    }

    const p = svcGenerateFluxReduxVariations(req.file, {
      guidance: guidance !== undefined ? Number(guidance) : undefined,
      megapixels: typeof megapixels === "string" ? megapixels : undefined,
      num_outputs: 4,
      aspect_ratio: typeof aspect_ratio === "string" ? aspect_ratio : undefined,
      output_format:
        typeof output_format === "string" ? output_format : undefined,
      output_quality:
        output_quality !== undefined ? Number(output_quality) : undefined,
      num_inference_steps:
        num_inference_steps !== undefined
          ? Number(num_inference_steps)
          : undefined,
      user,
    }).finally(() => inflight.delete(key));

    inflight.set(key, p);

    const result = await p;
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("❌ generateFluxReduxVariations error:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: error.message || "Failed to generate flux redux variations",
    });
  }
};

export const getUnifiedImageVariations = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "Image file is required (field name: 'image')",
      });
    }

    const { userId, optionalInputs } = req.body;

    // Hardcode google/nano-banana as primary model
    const hardcodedModel = "google/nano-banana";
    const selectedModel = hardcodedModel;

    const modelFn = VariationModelRepository[selectedModel];

    if (!modelFn) {
      return res.status(400).json({ success: false, error: `Unsupported model: ${selectedModel}` });
    }

    if (!userId) {
      return res
        .status(400)
        .json({ success: false, error: "User ID is required" });
    }

    console.log("The current model is :", modelFn);

    const eligibility = await usageLimitService.checkJobEligibility(
      userId,
      "variation"
    );
    if (!eligibility.canPerform) {
      return res.status(403).json({
        success: false,
        error: eligibility.error,
        message:
          "Either You have exceeded your free plan usage limits or Your Subscription is expired",
      });
    }

    const hash = crypto
      .createHash("sha1")
      .update(req.file.buffer)
      .digest("hex");
    const key = `flux:${hash}:${userId}:${selectedModel}`;

    if (inflight.has(key)) {
      const existing = inflight.get(key);
      const result = await existing;
      return res.status(200).json({ success: true, ...result });
    }

    if (!req.file?.buffer) {
      ``;
      const err = new Error("Image file buffer is required");
      err.statusCode = 400;
      throw err;
    }

    // Ensure image is available via a public URL on S3
    const ensured = await ensureImage(req.file.buffer, {
      filename: req.file.originalname || "image.jpg",
      contentType: req.file.mimetype || "image/jpeg",
      prefix: "ai-studio",
      category: "flux-redux-dev",
    });

    const imageUrl = ensured.url;

    // Parse optionalInputs if it's a string (now expecting array)
    let parsedOptionalInputs = null;
    if (optionalInputs) {
      try {
        parsedOptionalInputs =
          typeof optionalInputs === "string"
            ? JSON.parse(optionalInputs)
            : optionalInputs;

        // Ensure it's an array
        if (!Array.isArray(parsedOptionalInputs)) {
          console.warn("optionalInputs is not an array, ignoring");
          parsedOptionalInputs = null;
        }
      } catch (error) {
        console.error("Failed to parse optionalInputs:", error);
      }
    }

    const p = modelFn(imageUrl, {
      optionalInputs: parsedOptionalInputs,
    }).finally(() => inflight.delete(key));

    inflight.set(key, p);

    const result = await p;
    const variationUrls = (result?.variations || []).map((v) => v.url);

    try {
      persistVariationJob({
        userId: userId,
        inputFilePath: imageUrl,
        outputUrls: variationUrls,
        model: selectedModel,
        provider: "replicate",
        providerRunId: p.id,
      });
    } catch (err) {
      console.error("❌ Failed to persist variation job:", err);
    }

    try {
      const incrementUsage = await usageLimitService.incrementUsage(
        userId,
        "variation"
      );
      console.log("incrementUsage", incrementUsage);
    } catch (error) {
      console.error("❌ Failed to increment usage counter:", error);
    }

    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error("❌ generateUnifiedImageVariations error:", error);
    const status = error.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: error.message || "Failed to generate unified image variations",
    });
  }
};
