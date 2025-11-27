import { body } from "express-validator";

export const generateVariationsValidator = [
  body("n")
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage("n must be an integer between 1 and 5"),
  body("size")
    .optional()
    .isIn(["256x256", "512x512", "1024x1024"])
    .withMessage("size must be one of 256x256, 512x512, 1024x1024"),
  body("response_format")
    .optional()
    .isIn(["url", "b64_json"])
    .withMessage("response_format must be 'url' or 'b64_json'"),
  body("user")
    .optional()
    .isString()
    .isLength({ max: 64 })
    .withMessage("user must be a string up to 64 characters"),
];

export const generateFluxReduxValidator = [
  body("guidance")
    .optional()
    .isFloat({ min: 0, max: 10 })
    .withMessage("guidance must be a number between 0 and 10"),
  body("megapixels")
    .optional()
    .isString()
    .isIn(["0.25", "0.5", "1", "2"])
    .withMessage("megapixels must be one of 0.25, 0.5, 1, 2"),
  body("num_outputs")
    .optional()
    .isInt({ min: 1, max: 4 })
    .withMessage("num_outputs must be an integer between 1 and 4"),
  body("aspect_ratio")
    .optional()
    .isString()
    .withMessage("aspect_ratio must be a string like '4:3' or '1:1'"),
  body("output_format")
    .optional()
    .isIn(["webp", "png", "jpg"])
    .withMessage("output_format must be webp, png, or jpg"),
  body("output_quality")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("output_quality must be 1-100"),
  body("num_inference_steps")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("num_inference_steps must be 1-100"),
  body("user")
    .optional()
    .isString()
    .isLength({ max: 64 })
    .withMessage("user must be a string up to 64 characters"),
];

/**
 * Accepts both models behind a single route. Uses conditional checks so each
 * model validates only the fields it actually cares about.
 *
 * Expected multipart/form-data with field name "image" for the file.
 */
export const unifiedImageVariationsValidator = [
  // Which underlying model to use
  body("model").exists().withMessage("model is required").bail(),

  // Common meta
  body("user")
    .optional()
    .isString()
    .isLength({ max: 64 })
    .withMessage("user must be a string up to 64 chars"),

  /**
   * -------- flux-kontext-pro specific --------
   * You can send either:
   *  - prompt: string
   *  - prompts: string[]
   * Both are optional; your existing service may have defaults. We still validate shape if provided.
   */
  body("prompt")
    .if(body("model").equals("flux-kontext-pro"))
    .optional()
    .isString()
    .isLength({ min: 1, max: 2000 })
    .withMessage("prompt must be a non-empty string (<=2000 chars)"),

  body("prompts")
    .if(body("model").equals("flux-kontext-pro"))
    .optional()
    .custom((val) => {
      if (!Array.isArray(val)) return false;
      if (val.length < 1 || val.length > 10) return false;
      return val.every(
        (p) => typeof p === "string" && p.length > 0 && p.length <= 2000
      );
    })
    .withMessage(
      "prompts must be an array (1..10) of non-empty strings (<=2000 chars each)"
    ),

  body("aspect_ratio")
    .if(body("model").equals("flux-kontext-pro"))
    .optional()
    .isString()
    .isIn([
      "match_input_image",
      "1:1",
      "16:9",
      "21:9",
      "3:2",
      "2:3",
      "4:5",
      "5:4",
      "3:4",
      "4:3",
      "9:16",
      "9:21",
    ])
    .withMessage("aspect_ratio invalid"),

  body("output_format")
    .if(body("model").equals("flux-kontext-pro"))
    .optional()
    .isIn(["webp", "jpg", "png"])
    .withMessage("output_format must be webp, jpg, or png"),

  body("safety_tolerance")
    .if(body("model").equals("flux-kontext-pro"))
    .optional()
    .isInt({ min: 0, max: 5 })
    .withMessage("safety_tolerance must be 0..5"),

  body("prompt_upsampling")
    .if(body("model").equals("flux-kontext-pro"))
    .optional()
    .isBoolean()
    .withMessage("prompt_upsampling must be boolean"),

  /**
   * -------- flux-redux-dev specific --------
   */
  body("guidance")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isFloat({ min: 0, max: 10 })
    .withMessage("guidance must be a number between 0 and 10"),

  body("megapixels")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isString()
    .isIn(["0.25", "0.5", "1", "2"])
    .withMessage("megapixels must be one of 0.25, 0.5, 1, 2"),

  body("num_outputs")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isInt({ min: 1, max: 4 })
    .withMessage("num_outputs must be 1..4"),

  body("aspect_ratio")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isString()
    .isIn([
      "1:1",
      "16:9",
      "21:9",
      "3:2",
      "2:3",
      "4:5",
      "5:4",
      "3:4",
      "4:3",
      "9:16",
      "9:21",
    ])
    .withMessage("aspect_ratio invalid"),

  body("output_format")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isIn(["webp", "jpg", "png"])
    .withMessage("output_format must be webp, jpg, or png"),

  body("output_quality")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("output_quality must be 1..100"),

  body("num_inference_steps")
    .if(body("model").equals("flux-redux-dev"))
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("num_inference_steps must be 1..100"),
];
