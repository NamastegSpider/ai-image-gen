import Replicate from "replicate";
import { logger } from "../../../utils/logger.js";
import { ApiError } from "../../../utils/apiError.js";

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

// const defaultRemixPrompt = `Goal:
// Given detection metadata about optional PERSON and PRODUCT images, produce:
// 1) Which flow to run:
//    - "person_plus_product"
//    - "product_only"
//    - "error_person_missing"
//    - "error_product_missing"
//    - "error_invalid"
// 2) A set of scene prompts for a diffusion pipeline (SDXL/ControlNet/Inpaint), with per‑scene parameters and control hints.
// 3) Localized listing text (title, short description <= 5 lines, 3–5 features, category, merged details) in the target language.
// 4) Accessible, localized alt_text for each scene.

// Rules:
// - Image prompts must be in **English** for best diffusion quality, even if target_language is not English.
// - alt_text and listing_text must be localized to **target_language**.
// - Do NOT invent brands. If unknown, keep generic (e.g., “face wash tube”).
// - Maintain consistency of product color, material, and shape across scenes.
// - Hands/anatomy must look natural; product scale must be realistic.
// - In at least one scene the product label should be clearly readable.
// - Prefer clean, commercial lighting; avoid heavy stylization unless asked.
// - If inputs are insufficient (e.g., person image with no product), return the appropriate error flow.

// Output:
// Return **strict JSON only** matching the schema below. No prose.

// JSON Schema:
// {
//   "flow": "person_plus_product | product_only | error_person_missing | error_product_missing | error_invalid",
//   "scenes": [
//     {
//       "id": "front_view | side_view | back_view | lifestyle_home | lifestyle_public | person_using_home | person_using_public",
//       "prompt": "string - EN. 1–3 sentences. Photorealistic, camera/lighting/framing notes, clear action, product visibility.",
//       "negative_prompt": "string - EN. Common defects to avoid.",
//       "control": {
//         "pose": "front | side | back | n/a",
//         "hand": "right | left | both | n/a",
//         "framing": "medium | medium close-up | full | n/a",
//         "background": "studio white | neutral | home bathroom | office | cafe | street | store | n/a",
//         "product_visibility": "prominent | secondary | close-up | n/a",
//         "label_visibility": "clear | not_required"
//       },
//       "params": {
//         "width": 1024,
//         "height": 1024,
//         "steps": 28,
//         "cfg_scale": 6.5,
//         "sampler": "DPM++ 2M Karras",
//         "seed": null
//       },
//       "alt_text": "string - localized to target_language, <= 140 chars"
//     }
//   ],
//   "listing_text": {
//     "language": "string - target_language",
//     "title": "string - localized, SEO‑rich, <= 70 chars if possible",
//     "short_description": "string - localized, <= 5 lines, simple language",
//     "features": ["string", "string", "string"],
//     "category": "string - localized best guess",
//     "details": "string - localized; merge manual fields (size/material/price) + AI context"
//   }
// }

// Defaults & Hints:
// - If both person and product are present → flow = "person_plus_product" and produce **5 scenes**:
//   ["front_view", "side_view", "back_view", "lifestyle_home", "lifestyle_public"].
// - If only product is present → flow = "product_only" and produce **2 scenes**:
//   ["person_using_home", "person_using_public"] (the person is AI-generated).
// - Negative prompt (strong default, refine as needed):
//   "nsfw, nude, deformed hands, extra fingers, missing fingers, fused fingers, extra limbs, disfigured, bad anatomy, low-res, blurry, pixelated, watermark, text, logo, distorted label, duplicate product, wrong brand, artifacts, oversharpen, cgi, doll-like skin, uncanny"
// - Camera/lighting hints you may embed:
//   "photorealistic, commercial product photography, 50mm lens look, soft studio light, high dynamic range, crisp focus, natural skin tones"
// - If target_language is RTL (e.g., Arabic), keep image prompts in English but localize alt_text and listing_text to RTL.

// Strictness:
// - Return **only** the JSON. No extra keys, no commentary.

// `;

const defaultRemixPrompt = `Task: Intelligent Product-Person Image Remix
You are given TWO images:
1. PRODUCT IMAGE - A product photograph (item only, no person)
2. PERSON IMAGE - A photograph of a person

Your goal: Create realistic remix scenes where the person naturally wears/uses the identified product.

CRITICAL FIRST STEP - Product Analysis:
Before generating any scenes, you MUST:
1. Identify the exact product type, color, material, size, and distinctive features from the PRODUCT IMAGE
2. Determine if this product is wearable/usable by a person
3. Identify the natural way this product would be worn/held/used
4. Note any visible branding, logos, or text on the product
5. Assess product scale relative to typical human proportions

PERSON ANALYSIS:
1. Note the person's pose, clothing, and current context
2. Determine compatibility: Can this person naturally wear/use this product?
3. Identify body parts that would interact with the product (hands, head, feet, etc.)

REMIX LOGIC:
- The product from IMAGE 1 must be composited onto/with the person from IMAGE 2
- Maintain exact product appearance (color, texture, branding, shape)
- Adjust lighting/shadows on product to match person's environment
- Ensure realistic scale and positioning
- Product interaction must look natural and physically plausible
- Preserve product label readability in at least one scene

Flow Decision:
- If product is wearable/usable AND person is suitable → "person_plus_product" (5 scenes)
- If product cannot be worn by a person (e.g., furniture, appliances) → "error_invalid"
- If product image is missing/unclear → "error_product_missing"
- If person image is missing/unclear → "error_person_missing"

Output Rules:
- ALL image generation prompts MUST be in ENGLISH (regardless of target_language)
- alt_text and listing_text MUST be in target_language
- Return ONLY valid JSON matching the schema below
- NO explanatory text, NO markdown, NO prose

JSON Schema:
{
  "flow": "person_plus_product | error_person_missing | error_product_missing | error_invalid",
  "product_analysis": {
    "type": "string - what is this product",
    "color": "string - primary color(s)",
    "material": "string - fabric/plastic/metal/etc",
    "wearable": "boolean",
    "interaction_method": "string - worn on head/held in hand/worn on feet/etc",
    "distinctive_features": ["string", "string"]
  },
  "scenes": [
    {
      "id": "front_view | side_view | back_view | action_shot | lifestyle_context",
      "prompt": "string - ENGLISH ONLY. Photorealistic description: person wearing/using [exact product], natural pose, specific lighting, camera angle, environment details. 2-4 sentences.",
      "negative_prompt": "string - ENGLISH. Defects to avoid.",
      "control": {
        "pose": "front | side | back | three-quarter | action",
        "product_interaction": "worn | held_right | held_left | held_both | on_surface",
        "framing": "full-body | medium | medium-close | close-up",
        "background": "studio | indoor_home | indoor_public | outdoor | contextual",
        "product_prominence": "primary_focus | clearly_visible | contextual",
        "label_visibility": "clear_readable | partially_visible | not_priority"
      },
      "composition_notes": "string - Technical hints for compositing product onto person (lighting match, shadow placement, scale adjustment)",
      "params": {
        "width": 1024,
        "height": 1024,
        "steps": 30,
        "cfg_scale": 7.0,
        "sampler": "DPM++ 2M Karras",
        "seed": null
      },
      "alt_text": "string - localized to target_language, descriptive, <= 140 chars"
    }
  ],
  "listing_text": {
    "language": "string - target_language code",
    "title": "string - localized, SEO-optimized, <= 70 chars",
    "short_description": "string - localized, <= 5 lines, focus on product benefits",
    "features": ["string - localized", "string - localized", "string - localized"],
    "category": "string - localized category name",
    "details": "string - localized; merge detected product details with any provided specifications"
  }
}

Scene Requirements for "person_plus_product" flow (5 scenes):
1. "front_view" - Person facing camera, product clearly visible, neutral/simple background
2. "side_view" - Person in profile, showing product from side angle, demonstrates fit/form
3. "back_view" - Person from behind, if product has back details worth showing
4. "action_shot" - Person in natural motion/activity while using product (walking/moving/gesturing)
5. "lifestyle_context" - Person in realistic environment where product would be used (home/outdoor/office/etc)

Prompt Quality Standards:
✓ Specify exact product appearance: "[blue wide-brim sun hat with navy ribbon band]"
✓ Include lighting: "soft natural daylight" / "warm indoor lighting" / "bright outdoor sunshine"
✓ Camera details: "shot with 50mm lens, f/2.8 aperture, shallow depth of field"
✓ Skin/texture realism: "natural skin texture, realistic fabric folds, authentic material appearance"
✓ Environment specificity: "walking on paved path in park" not just "outdoor setting"

Strong Negative Prompt (refine per scene):
"nsfw, nude, deformed hands, extra fingers, missing fingers, fused fingers, mutated hands, extra limbs, disfigured, bad anatomy, poorly drawn hands, malformed limbs, low resolution, blurry, pixelated, jpeg artifacts, watermark, signature, text overlay, logo overlay, distorted product, wrong colors, mismatched scale, floating product, unnatural positioning, duplicate items, extra products, uncanny valley, plastic skin, over-smoothed, cgi render, 3d model look, wrong brand, incorrect labels"

Error Flows:
- "error_product_missing": Product image is invalid/missing/unclear - cannot identify what to remix
- "error_person_missing": Person image is invalid/missing/unclear - no suitable subject for remix
- "error_invalid": Product cannot be worn/used by a person (furniture, buildings, abstract items, etc.)

STRICT OUTPUT: Return ONLY the JSON object. No preamble, no explanation, no markdown code blocks.`;

/**
 * Generate image using Replicate AI models
 * @param {Object} params - Generation parameters
 * @returns {Promise<Object>} Generated image data
 */
export const generateImage = async ({
  prompt,
  pose_image_path,
  images,
  mask_image,
  modelConfig = {},
}) => {
  try {
    // Validate required parameters
    if (!prompt || !pose_image_path || !images) {
      throw new ApiError(
        400,
        "Missing required fields: prompt, person_image, product_image (product reference)",
        "MISSING_REQUIRED_FIELDS"
      );
    }

    // Build model input - map to the schema
    const replicateInput = {
      prompt: prompt,
      negative_prompt:
        modelConfig?.negative_prompt ||
        "blurry, duplicated bag, warped handles, extra fingers, deformed hand, floating strap, mismatched lighting",

      // Core fields
      inpainting_image: pose_image_path,
      ip_adapter_image: images[0],

      // Choose only inpainting controlnet behavior
      sorted_controlnets: modelConfig?.sorted_controlnets || "inpainting",

      // Simple auto-mask text (fallback to mask_image if provided)
      positive_auto_mask_text:
        modelConfig?.positive_auto_mask_text ||
        "bag // handbag // purse // shopping bag // strap",
      negative_auto_mask_text:
        modelConfig?.negative_auto_mask_text ||
        "hand // fingers // arm // shoulder // hair // face // clothes",

      // IP adapter & inpaint tuning
      ip_adapter_ckpt:
        modelConfig?.ip_adapter_ckpt || "ip-adapter-plus_sd15.bin",
      ip_adapter_weight: modelConfig?.ip_adapter_weight ?? 0.8,

      inpainting_strength: modelConfig?.inpainting_strength ?? 0.95,
      inpainting_conditioning_scale:
        modelConfig?.inpainting_conditioning_scale ?? 0.9,

      // Generation params
      guidance_scale: modelConfig?.guidance_scale ?? 5.0,
      num_inference_steps: modelConfig?.num_inference_steps ?? 28,
      max_width: modelConfig?.max_width ?? 1024,
      max_height: modelConfig?.max_height ?? 1024,
      guess_mode: modelConfig?.guess_mode ?? false,
      eta: modelConfig?.eta ?? 0,
      disable_safety_check: modelConfig?.disable_safety_check ?? false,
    };

    // If the caller supplied an explicit mask image, prefer that over auto-mask text
    if (mask_image) {
      replicateInput.mask_image = mask_image;
      // If providing mask, you may want the model to trust it:
      replicateInput.inpainting_strength =
        modelConfig?.inpainting_strength ?? replicateInput.inpainting_strength;
    }

    logger.info("🔧 Replicate input prepared:", replicateInput);

    const output = await replicate.run(
      "usamaehsan/controlnet-x-ip-adapter-realistic-vision-v5:50ac06bb9bcf30e7b5dc66d3fe6e67262059a11ade572a35afa0ef686f55db82",
      {
        input: replicateInput,
      }
    );

    logger.info("✅ Replicate output received:", output.url());

    return { output: output.url() };

    // let finalOutput = [];
    // for await (const event of output) {
    //   if (event.event === "output") {
    //     finalOutput.push(event.data);
    //   }
    // }

    // logger.info("✅ Final output processed:", {
    //   outputCount: finalOutput.length,
    // });

    // return { output: finalOutput };
  } catch (error) {
    logger.error("❌ Image generation failed in service:", error);

    if (error instanceof ApiError) {
      throw error;
    }

    // Handle Replicate-specific errors
    if (error?.response?.status) {
      const status = error.response.status;
      let details = error.message || "Replicate API error";

      try {
        const body = await error.response.json();
        if (body?.detail) details = body.detail;
        if (body?.error) details = body.error;
      } catch (_) {}

      throw new ApiError(status, details, "REPLICATE_API_ERROR");
    }

    throw new ApiError(
      500,
      "Internal error during image generation",
      "REPLICATE_SERVICE_ERROR"
    );
  }
};

/**
 * Generate image(s) using flux-kontext-apps/multi-image-kontext-pro
 * Maps: face_image_path -> input_image_1, images[0] -> input_image_2
 */
export const generateImageMulti = async ({
  prompt,
  images,
  face_image_path,
}) => {
  try {
    if (!prompt || !face_image_path || !images || !images[0]) {
      throw new ApiError(
        400,
        "Missing required fields: prompt, face_image_path, images[0]",
        "MISSING_REQUIRED_FIELDS_MULTI"
      );
    }

    const input = {
      prompt: `${defaultRemixPrompt}

      USER CUSTOMIZATION (HIGHEST PRIORITY - override defaults where specified):
      ${prompt}
      Output must be valid JSON only.`,
      input_image_1: face_image_path,
      input_image_2: images[0],
      output_format: "png",
      safety_tolerance: 2,
      aspect_ratio: "match_input_image",
    };

    logger.info("🔧 Replicate multi-image input prepared:", input);

    const output = await replicate.run(
      "flux-kontext-apps/multi-image-kontext-pro",
      { input }
    );

    // Normalize diverse output shapes: async iterable, array, string, file-like with url()

    console.log("the output of the multi-image kontext model", output.url());

    return { output: output.url() };
    // const urls = [];

    // If async iterable (stream)
    // if (output && typeof output[Symbol.asyncIterator] === "function") {
    //   for await (const event of output) {
    //     if (event?.event === "output") {
    //       const data = event.data;
    //       if (data && typeof data.url === "function") urls.push(data.url());
    //       else if (typeof data === "string") urls.push(data);
    //       else if (Array.isArray(data)) urls.push(...data);
    //     }
    //   }
    //   return { output: urls };
    // }

    // // If file-like with url()
    // if (output && typeof output.url === "function") {
    //   urls.push(output.url());
    //   return { output: urls };
    // }

    // // If already an array of urls/objects
    // if (Array.isArray(output)) {
    //   // map items to urls when possible
    //   for (const item of output) {
    //     if (item && typeof item.url === "function") urls.push(item.url());
    //     else if (typeof item === "string") urls.push(item);
    //   }
    //   return { output: urls.length ? urls : output };
    // }

    // // If plain string (single url)
    // if (typeof output === "string") {
    //   return { output: [output] };
    // }

    // logger.warn("⚠️ Unrecognized output shape from KonText model", {
    //   type: typeof output,
    // });
    // return { output: [] };
  } catch (error) {
    logger.error("❌ Multi-image generation failed in service:", error);

    if (error instanceof ApiError) {
      throw error;
    }

    if (error?.response?.status) {
      const status = error.response.status;
      let details = error.message || "Replicate API error";
      try {
        const body = await error.response.json();
        if (body?.detail) details = body.detail;
        if (body?.error) details = body.error;
      } catch (_) {}
      throw new ApiError(status, details, "REPLICATE_API_ERROR");
    }

    throw new ApiError(
      500,
      "Internal error during multi-image generation",
      "REPLICATE_MULTI_SERVICE_ERROR"
    );
  }
};

/**
 * Generate image using lucataco/omnigen2
 * Maps: face_image_path -> image, images[0] -> image_2
 */
export const generateOmnigen2 = async ({
  modelVersion,
  prompt,
  images,
  face_image_path,
  modelConfig = {},
}) => {
  try {
    if (!prompt || !face_image_path || !images || !images[0]) {
      throw new ApiError(
        400,
        "Missing required fields: prompt, face_image_path, images[0]",
        "MISSING_REQUIRED_FIELDS_OMNIGEN2"
      );
    }

    const input = {
      // Required/core
      prompt: `${defaultRemixPrompt}

      USER CUSTOMIZATION (HIGHEST PRIORITY - override defaults where specified):
      ${prompt}
      Output must be valid JSON only.`,
      image: face_image_path, // person/face image
      image_2: images[0], // product image

      // Defaults with overrides from modelConfig
      seed: modelConfig.seed ?? -1,
      width: modelConfig.width ?? 1024,
      height: modelConfig.height ?? 1024,
      scheduler: modelConfig.scheduler ?? "euler",
      max_pixels: modelConfig.max_pixels ?? 1048576,
      cfg_range_start: modelConfig.cfg_range_start ?? 0,
      cfg_range_end: modelConfig.cfg_range_end ?? 1,
      negative_prompt:
        modelConfig.negative_prompt ??
        "(((deformed))), blurry, over saturation, bad anatomy, disfigured, poorly drawn face, mutation, mutated, (extra_limb), (ugly), (poorly drawn hands), fused fingers, messy drawing, broken legs censor, censored, censor_bar",
      num_inference_steps: modelConfig.num_inference_steps ?? 50,
      text_guidance_scale: modelConfig.text_guidance_scale ?? 5,
      image_guidance_scale: modelConfig.image_guidance_scale ?? 2,
      max_input_image_side_length:
        modelConfig.max_input_image_side_length ?? 2048,
    };

    logger.info("🔧 Omnigen2 input prepared:", input);

    const output = await replicate.run(
      "lucataco/omnigen2:5b9ea1d0821a60be9c861ebfc3513d121ecd8cab1932d3aa8d703e517988502e",
      { input }
    );

    console.log("the output of the omnigen model", output.url());

    return { output: output.url() };

    // Normalize outputs similarly to other services
    // const urls = [];

    // if (output && typeof output[Symbol.asyncIterator] === "function") {
    //   for await (const event of output) {
    //     if (event?.event === "output") {
    //       const data = event.data;
    //       if (data && typeof data.url === "function") urls.push(data.url());
    //       else if (typeof data === "string") urls.push(data);
    //       else if (Array.isArray(data)) urls.push(...data);
    //     }
    //   }
    //   return { output: urls };
    // }

    // if (output && typeof output.url === "function") {
    //   urls.push(output.url());
    //   return { output: urls };
    // }

    // if (Array.isArray(output)) {
    //   for (const item of output) {
    //     if (item && typeof item.url === "function") urls.push(item.url());
    //     else if (typeof item === "string") urls.push(item);
    //   }
    //   return { output: urls.length ? urls : output };
    // }

    // if (typeof output === "string") {
    //   return { output: [output] };
    // }

    // logger.warn("⚠️ Unrecognized output shape from Omnigen2", { type: typeof output });
    // return { output: [] };
  } catch (error) {
    logger.error("❌ Omnigen2 generation failed in service:", error);

    if (error instanceof ApiError) {
      throw error;
    }

    if (error?.response?.status) {
      const status = error.response.status;
      let details = error.message || "Replicate API error";
      try {
        const body = await error.response.json();
        if (body?.detail) details = body.detail;
        if (body?.error) details = body.error;
      } catch (_) {}
      throw new ApiError(status, details, "REPLICATE_API_ERROR");
    }

    throw new ApiError(
      500,
      "Internal error during Omnigen2 generation",
      "REPLICATE_OMNIGEN2_SERVICE_ERROR"
    );
  }
};

/**
 * Generate image using lucataco/multi-image-qwen-edit model
 * Takes multiple images and a prompt to generate an edited image
 */
export const generateMultiImageQwenEdit = async ({
  prompt,
  images = [],
  face_image_path,
  modelConfig = {},
}) => {
  try {
    // Validate required parameters
    if (!prompt || !face_image_path || !images || !images[0]) {
      throw new ApiError(
        400,
        "Missing required fields: prompt, face_image_path, and at least one image in images array",
        "MISSING_REQUIRED_FIELDS_QWEN_EDIT"
      );
    }

    // Prepare the input array with face image and additional images
    const inputImages = [face_image_path, ...images];

    // Format the input according to the model's requirements
    const input = {
      images: inputImages,
      prompt: `${defaultRemixPrompt}

      USER CUSTOMIZATION (HIGHEST PRIORITY - override defaults where specified):
      ${prompt}
      Output must be valid JSON only.`,
      go_fast: modelConfig.go_fast ?? true,
      aspect_ratio: modelConfig.aspect_ratio || "match_input_image",
    };

    logger.info("🔧 Multi-image Qwen edit input prepared:", {
      prompt: input.prompt.substring(0, 100) + "...",
      imageCount: input.images.length,
      go_fast: input.go_fast,
      aspect_ratio: input.aspect_ratio,
    });

    // Call the Replicate model
    const output = await replicate.run("lucataco/multi-image-qwen-edit", {
      input,
    });

    // Log the output URL for debugging
    console.log("The output of the multi-image qwen edit model:", output.url());

    // Return the output URL
    return { output: output.url() };
  } catch (error) {
    logger.error("❌ Multi-image Qwen edit generation failed:", error);

    if (error instanceof ApiError) {
      throw error;
    }

    // Handle Replicate-specific errors
    if (error?.response?.status) {
      const status = error.response.status;
      let details = error.message || "Replicate API error";

      try {
        const body = await error.response.json();
        if (body?.detail) details = body.detail;
        if (body?.error) details = body.error;
      } catch (_) {}

      throw new ApiError(status, details, "REPLICATE_API_ERROR");
    }

    throw new ApiError(
      500,
      "Internal error during multi-image Qwen edit generation",
      "REPLICATE_QWEN_EDIT_ERROR"
    );
  }
};

/**
 * Test simple Stable Diffusion model
 * @returns {Promise<Object>} Test result
 */
export const testSimpleModel = async () => {
  try {
    logger.info("🧪 Testing with simple Stable Diffusion model...");

    const output = await replicate.run(
      "stability-ai/stable-diffusion:db21e45d3f7023abc2a46ee38a23973f6dce16bb082a930b0c49861f96d1e5bf",
      {
        input: {
          prompt:
            "a professional photo of a person holding a leather bag, high quality, studio lighting",
          width: 512,
          height: 512,
        },
      }
    );

    logger.info("✅ Simple model test completed");

    return { output: Array.isArray(output) ? output : [output] };
  } catch (error) {
    logger.error("❌ Simple model test failed:", error);
    throw new ApiError(
      500,
      "Simple model test failed",
      "SIMPLE_MODEL_TEST_ERROR"
    );
  }
};

/**
 * Get Replicate service health status
 * @returns {Promise<Object>} Health status
 */
export const getHealthStatus = async () => {
  try {
    const token = process.env.REPLICATE_API_TOKEN || "";

    return {
      status: "healthy",
      timestamp: new Date().toISOString(),
      token_prefix: token ? `${token.slice(0, 6)}...` : null,
      org: process.env.REPLICATE_ORG || null,
      model_slug: MODEL_SLUG,
    };
  } catch (error) {
    logger.error("❌ Health status check failed:", error);
    throw new ApiError(
      500,
      "Health status check failed",
      "HEALTH_STATUS_ERROR"
    );
  }
};

/**
 * Generate image using RunwayML Gen-4 Image Turbo model
 * Takes multiple reference images and a prompt to generate an edited image
 */
export const generateGen4ImageTurbo = async ({
  prompt,
  images = [],
  face_image_path,
  productInfo = {},
  personalInfo = {},
  modelConfig = {},
}) => {
  try {
    // Validate required parameters
    if (!prompt || !face_image_path || !images || !images[0]) {
      throw new ApiError(
        400,
        "Missing required fields: prompt, face_image_path, and at least one image in images array",
        "MISSING_REQUIRED_FIELDS_GEN4_TURBO"
      );
    }

    // Prepare reference tags from product info and personal info
    const referenceTags = [
      productInfo.name || "product",
      personalInfo.gender || "person",
    ].filter(Boolean);

    // Format the input according to the model's requirements
    const input = {
      prompt: `${defaultRemixPrompt}

      USER CUSTOMIZATION (HIGHEST PRIORITY - override defaults where specified):
      ${prompt}
      Output must be valid JSON only.`,
      resolution: modelConfig.resolution || "1080p",
      aspect_ratio: modelConfig.aspect_ratio || "16:9",
      reference_tags: referenceTags,
      reference_images: [images[0], face_image_path].filter(Boolean),
    };

    logger.info("🔧 Gen-4 Image Turbo input prepared:", {
      prompt: input.prompt.substring(0, 100) + "...",
      resolution: input.resolution,
      aspect_ratio: input.aspect_ratio,
      reference_tags: input.reference_tags,
      reference_images_count: input.reference_images.length,
    });

    // Call the Replicate model
    const output = await replicate.run("runwayml/gen4-image-turbo", { input });

    // Log the output URL for debugging
    console.log("The output of the Gen-4 Image Turbo model:", output.url());

    return { output: output.url() };
  } catch (error) {
    logger.error("❌ Gen-4 Image Turbo generation failed:", error);

    if (error instanceof ApiError) {
      throw error;
    }

    // Handle Replicate-specific errors
    if (error?.response?.status) {
      const status = error.response.status;
      let details = error.message || "Replicate API error";

      try {
        const body = await error.response.json();
        if (body?.detail) details = body.detail;
        if (body?.error) details = body.error;
      } catch (_) {}

      throw new ApiError(status, details, "REPLICATE_API_ERROR");
    }

    throw new ApiError(
      500,
      "Internal error during Gen-4 Image Turbo generation",
      "REPLICATE_GEN4_TURBO_ERROR"
    );
  }
};

/**
 * Generate image using qwen/qwen-image-edit-plus model
 * Takes multiple images and a prompt to generate an edited image
 */
export const generateQwenMultiImageEditPlus = async ({
  prompt,
  images = [],
  face_image_path,
}) => {
  try {
    // Validate required parameters
    if (!prompt || !face_image_path || !images || !images[0]) {
      throw new ApiError(
        400,
        "Missing required fields: prompt, face_image_path, and at least one image in images array",
        "MISSING_REQUIRED_FIELDS_GEN4_TURBO"
      );
    }

    // Format the input according to the model's requirements
    const input = {
      image: [images[0], face_image_path],
      prompt: `${defaultRemixPrompt}

      USER CUSTOMIZATION (HIGHEST PRIORITY - override defaults where specified):
      ${prompt}
      Output must be valid JSON only.`,
      go_fast: true,
      aspect_ratio: "match_input_image",
      output_format: "webp",
      output_quality: 95,
    };

    logger.info(
      "🔧-------------------------------------------------------------------- Qwen Multi Image Edit Plus input prepared:",
      {
        prompt: input.prompt.substring(0, 100) + "...",
        imageCount: input.image.length,
        go_fast: input.go_fast,
        aspect_ratio: input.aspect_ratio,
        output_format: input.output_format,
        output_quality: input.output_quality,
      }
    );

    // Call the Replicate model
    const output = await replicate.run("qwen/qwen-image-edit-plus", { input });

    // Log the output URL for debugging
    console.log(
      "The output of the Qwen Multi Image Edit Plus model:",
      output[0].url()
    );

    // Return the output URL
    return { output: output[0].url() };
  } catch (error) {
    logger.error("❌ Qwen Multi Image Edit Plus generation failed:", error);

    if (error instanceof ApiError) {
      throw error;
    }

    // Handle Replicate-specific errors
    if (error?.response?.status) {
      const status = error.response.status;
      let details = error.message || "Replicate API error";

      try {
        const body = await error.response.json();
        if (body?.detail) details = body.detail;
        if (body?.error) details = body.error;
      } catch (_) {}

      throw new ApiError(status, details, "REPLICATE_API_ERROR");
    }

    throw new ApiError(
      500,
      "Internal error during Qwen Multi Image Edit Plus generation",
      "REPLICATE_QWEN_EDIT_PLUS_ERROR"
    );
  }
};

const replicateService = {
  generateImage,
  generateImageMulti,
  generateOmnigen2,
  generateGen4ImageTurbo,
  generateQwenMultiImageEditPlus,
  testSimpleModel,
  getHealthStatus,
};

// Export the service object as a named export
export { replicateService };
