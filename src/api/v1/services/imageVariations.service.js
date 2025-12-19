import fetch from "node-fetch";
import sharp from "sharp";
import Replicate from "replicate";
import { ensureImage } from "#utils/s3Upload.js";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// CLIENT-ALIGNED PRODUCT VARIATION PROMPTS
// Based on client's person+product integration requirements

const clientAlignedVariationPrompts = [
  "Generate a photorealistic image of THIS PERSON holding THIS PRODUCT naturally in their hands, front-facing pose, on a clean white or neutral studio background. The person should be clearly visible from waist up, with the product held at chest level or naturally positioned. The product should appear clearly, be proportional to hand size, and maintain accurate colors and details. Professional studio lighting with soft shadows.",
  "Generate a photorealistic image of THIS PERSON holding THIS PRODUCT naturally in their hand, side view profile (left or right side), on a neutral background. Show the person from waist up in profile position, with the product clearly visible and properly sized. The product should be held naturally, not blocking the person's face. Clean lighting that shows both person and product clearly.",
  "Generate a realistic image of THIS PERSON using THIS PRODUCT naturally in a home environment - for example, trying it on, examining it, or interacting with it in a natural way while sitting on a couch, standing by a window, or at a table. The person should look natural and relaxed, with the product being clearly shown in use. Warm, natural indoor lighting with a cozy home background.",
  "Generate a realistic image of THIS PERSON using THIS PRODUCT naturally in a professional, public, or outdoor setting - for example, at a cafe, office, street, park, or public place. The person and product must be clearly shown in natural context, with the person appearing comfortable and authentic. The setting should be appropriate for the product type. Natural outdoor or commercial indoor lighting.",
  "Generate a photorealistic image of THIS PERSON showcasing THIS PRODUCT in an attractive, model-like pose that highlights the product's best features. The person should be positioned to best display the product (wearing it, holding it up, or demonstrating its use) against a clean, professional background. The focus should be on both the person looking confident and the product looking appealing. Professional portrait lighting.",
];

// PRODUCT ONLY PROMPTS (when no person image uploaded)
const productOnlyPrompts = [
  "Generate a photorealistic image of a realistic person (matching the target demographic for THIS PRODUCT) naturally holding and examining THIS PRODUCT in an appropriate home or indoor setting. The product should be visibly used and clearly shown in the scene. The person should look natural and relatable, with the product being the focus. Warm, natural indoor lighting.",
  "Generate a photorealistic image of a realistic person (matching the target demographic for THIS PRODUCT) naturally using(could be wearing) THIS PRODUCT in an appropriate public or commercial setting (e.g. store, cafe, office, street). The person and product must be clearly shown in natural context. Focus on showing the product's real-world usage and appeal.",
  "Generate a premium studio photograph of THIS PRODUCT on a clean white background with professional lighting. Show the product clearly with accurate colors, sharp details, and proper proportions. The image should be e-commerce ready with soft shadows and even lighting that highlights the product's features and quality.",
  "Generate an aesthetically pleasing flat lay composition featuring THIS PRODUCT as the main item, styled with complementary lifestyle accessories and props on a beautiful textured background. The composition should be Instagram-worthy and showcase the product's style and appeal. Perfect overhead lighting.",
  "Generate a high-quality close-up detail shot of THIS PRODUCT focusing on key features, texture, craftsmanship, or unique design elements. Use dramatic lighting to emphasize the product's quality and premium features. The image should convince viewers of the product's value through visual detail.",
];

const mixedPrompts = [
  "Generate a photorealistic image of THIS PERSON Posing with THIS PRODUCT Naturally, side view profile (left or right side), on a neutral background. Show the person from waist up in profile position, with the product clearly visible and properly sized. The product should be held naturally, not blocking the person's face. Clean lighting that shows both person and product clearly.",
  "Generate a realistic image of THIS PERSON Posing with THIS PRODUCT Naturally in a professional, public, or outdoor setting - for example, at a cafe, office, street, park, or public place. The person and product must be clearly shown in natural context, with the person appearing comfortable and authentic. The setting should be appropriate for the product type. Natural outdoor or commercial indoor lighting.",
  "Generate a photorealistic image of a realistic person (matching the target demographic for THIS PRODUCT) Posing with THIS PRODUCT in an appropriate home or indoor setting. The product should be visibly used and clearly shown in the scene. The person should look natural and relatable, with the product being the focus. Warm, natural indoor lighting.",
  "Generate a high-quality close-up detail shot of THIS PRODUCT focusing on key features, texture, craftsmanship, or unique design elements. Use dramatic lighting to emphasize the product's quality and premium features. The image should convince viewers of the product's value through visual detail.",
  "Generate a premium studio photograph of THIS PRODUCT on a clean white background with professional lighting. Show the product clearly with accurate colors, sharp details, and proper proportions while alter the POSE from the ORIGINAL IMAGE. The image should be e-commerce ready with soft shadows and even lighting that highlights the product's features and quality.",
];

const mixedPrompts2 = [
  "Generate a clean product photography shot of THIS PRODUCT being used or worn by a person on a white background, showing the full item clearly with natural shadows. Professional e-commerce style photography with even lighting and sharp details. Ensure the image quality is high even id the provided image is low quality.",

  "Generate an image showing THIS PRODUCT being worn by a person, photographed from behind/back view only. Focus on how the product fits from the rear perspective. Clean neutral background, cropped to show the product area clearly. Ensure the image quality is high even id the provided image is low quality.",

  "Generate an image of a person naturally wearing THIS PRODUCT (only if it's a wearable item like clothing, shoes, or accessories). Show a front-facing view with natural, relaxed posture. Frame the shot to emphasize the product's fit and details while keeping the full person visible and uncropped. Use a clean, minimal background that doesn't distract from the product. The person should appear in a casual, natural stance appropriate for displaying the product type. Ensure the image quality is high even id the provided image is low quality.",

  "Generate an image showing THIS PRODUCT being worn by a person in a sitting position - on a couch, chair, or relaxed pose. Focus on how the product looks when worn in a comfortable, casual position. Natural indoor setting. Ensure the image quality is high even id the provided image is low quality.",

  "Create a portrait-style product photo showing a person wearing THIS PRODUCT. Use a close framing from the upper chest/shoulders up that naturally showcases both the product and the person wearing it. The person should have a relaxed, natural expression. Use shallow depth of field with the background softly out of focus. Lighting should be soft and flattering, emphasizing the product's appearance when worn in a real-world context. Ensure the image quality is high even id the provided image is low quality.",
];

const styleGuidelines = `
Additional styling guidance (secondary to user requirements):
- Ensure the image quality is high even id the provided image is low quality.
- Ensure product visibility and natural integration
- Prefer relaxed, authentic poses over stiff staging
- Use soft, professional lighting
- Keep backgrounds clean or subtly blurred
- Default to portrait-style framing (chest/shoulders up) for accessories and upper garments if framing not specified
- Make sure not to Repeat the same PRODUCT in the image more than once`;

// NEW: Proxy image variations to OpenAI from server
export const generateImageVariations = async (file, options = {}) => {
  const {
    n,
    size = "1024x1024",
    response_format = "url",
    user = "clothing_app_user",
  } = options;

  // Preprocess to meet OpenAI DALL·E 2 variations requirements:
  // PNG, square (256/512/1024), and < 4MB
  const preprocessImageForDalle = async (inputBuffer, targetSize) => {
    const side = Number(String(targetSize).split("x")[0]) || 1024;

    // First attempt: convert to PNG, resize to side x side, max compression
    const toPng = async (s) =>
      sharp(inputBuffer)
        .resize({ width: s, height: s, fit: "cover" })
        .png({ compressionLevel: 9, palette: true, effort: 10 })
        .toBuffer();

    let pngBuf = await toPng(side);
    // If > 4MB, try progressively smaller sizes
    if (pngBuf.byteLength >= 4 * 1024 * 1024) {
      const candidates = [512, 256];
      for (const cand of candidates) {
        pngBuf = await toPng(cand);
        if (pngBuf.byteLength < 4 * 1024 * 1024) {
          return { buffer: pngBuf, usedSize: `${cand}x${cand}` };
        }
      }
    }
    // Return even if still slightly larger — OpenAI will reject; we surface clear error
    return { buffer: pngBuf, usedSize: `${side}x${side}` };
  };

  const { buffer: pngBuffer, usedSize } = await preprocessImageForDalle(
    file.buffer,
    size
  );
  if (pngBuffer.byteLength >= 4 * 1024 * 1024) {
    const mb = (pngBuffer.byteLength / 1024 / 1024).toFixed(2);
    const err = new Error(
      `Uploaded image must be a PNG and less than 4 MB. After processing it's ${mb} MB.`
    );
    err.statusCode = 400;
    throw err;
  }

  // Build multipart form data compatible with OpenAI Images Variations
  // Node 18 has Blob and FormData globally via undici; node-fetch also supports body as FormData
  const form = new FormData();
  // Use processed PNG buffer
  const blob = new Blob([pngBuffer], { type: "image/png" });
  const filename =
    (file.originalname?.replace(/\.[^.]+$/, "") || "image") + ".png";
  form.append("image", blob, filename);
  if (Number.isFinite(Number(n)))
    form.append("n", String(Math.min(Number(n), 5))); // cap at 5 like frontend CONFIG
  if (size) form.append("size", usedSize); // ensure size matches the processed side
  if (response_format) form.append("response_format", response_format);
  if (user) form.append("user", user);

  // Retry with backoff for transient OpenAI errors
  const callOpenAI = async () => {
    const resp = await fetch("https://api.openai.com/v1/images/variations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: form,
    });

    if (!resp.ok) {
      let errMsg = `OpenAI API error: ${resp.status} ${resp.statusText}`;
      try {
        const e = await resp.json();
        errMsg = e?.error?.message || errMsg;
      } catch {}
      const error = new Error(errMsg);
      error.statusCode = resp.status;
      throw error;
    }
    return resp.json();
  };

  const maxAttempts = 3;
  let attempt = 0;
  let data;
  // simple linear backoff
  while (true) {
    try {
      data = await callOpenAI();
      break;
    } catch (e) {
      attempt++;
      if (attempt >= maxAttempts || (e.statusCode && e.statusCode < 500)) {
        throw e;
      }
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }

  if (!data?.data || !Array.isArray(data.data)) {
    throw new Error("Invalid response format from OpenAI API");
  }

  const variations = data.data.map((v, idx) => ({
    id: `variation_${Date.now()}_${idx}`,
    url: v.url,
    index: idx + 1,
    size: usedSize,
    generatedAt: new Date().toISOString(),
  }));

  return {
    variations,
    metadata: {
      variationsCount: variations.length,
      size: usedSize,
      model: "dall-e-2",
      apiType: "variations",
    },
  };
};

export const generateFluxVariations = async (imageUrl, options = {}) => {
  const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

  // 2) Use three test prompts (to be updated later)
  const prompts = mixedPrompts2;

  const baseInput = {
    aspect_ratio: "match_input_image",
    output_format: "jpg",
    safety_tolerance: 2,
    prompt_upsampling: false,
  };

  const results = [];
  for (let i = 0; i < prompts.length; i++) {
    const prompt = prompts[i];
    let finalPrompt = prompt;
    if (options.optionalInputs && options.optionalInputs.length > 0) {
      const userPrompt = options.optionalInputs[i];
      if (
        userPrompt !== "" &&
        userPrompt !== null &&
        userPrompt !== undefined
      ) {
        finalPrompt = `${userPrompt}\n${styleGuidelines}`;
      }
    }
    console.log("finalPrompt for the variation ", i + 1, " is ", finalPrompt);
    const input = {
      prompt: finalPrompt,
      input_image: imageUrl,
      ...baseInput,
    };

    // Call Replicate model
    const out = await replicate.run("black-forest-labs/flux-kontext-pro", {
      input,
    });

    // Normalize output to URL string
    let url = null;
    if (typeof out === "string") {
      url = out;
    } else if (out && typeof out.url === "function") {
      url = out.url();
    } else if (out && typeof out.url === "string") {
      url = out.url;
    } else if (Array.isArray(out) && out.length) {
      // Some models return array of URLs
      const first = out[0];
      if (typeof first === "string") url = first;
      else if (first && typeof first.url === "function") url = first.url();
      else if (first && typeof first.url === "string") url = first.url;
    }

    if (!url) {
      const e = new Error("Replicate returned an unexpected output format");
      e.statusCode = 502;
      throw e;
    }

    results.push({
      id: `flux_variation_${Date.now()}_${i}`,
      url,
      index: i + 1,
      size: "match_input_image",
      generatedAt: new Date().toISOString(),
      prompt,
    });
  }

  return {
    variations: results,
    metadata: {
      variationsCount: results.length,
      model: "black-forest-labs/flux-kontext-pro",
      apiType: "replicate",
      inputImage: imageUrl,
      prompts,
    },
  };
};

export const generateFluxReduxVariations = async (imageUrl, options = {}) => {
  const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

  if (!process.env.REPLICATE_API_TOKEN) {
    const err = new Error("REPLICATE_API_TOKEN is not set");
    err.statusCode = 500;
    throw err;
  }

  // Build input with sensible defaults
  const input = {
    guidance: (() => {
      const v = Number(options.guidance);
      return Number.isFinite(v) ? Math.max(0, Math.min(10, v)) : 3;
    })(),
    megapixels: (() => {
      const allowed = new Set(["1", "0.25"]);
      return typeof options.megapixels === "string" &&
        allowed.has(options.megapixels)
        ? options.megapixels
        : "1";
    })(),
    num_outputs: 4,
    redux_image: imageUrl,
    aspect_ratio: (() => {
      const allowed = new Set([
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
      ]);
      return typeof options.aspect_ratio === "string" &&
        allowed.has(options.aspect_ratio)
        ? options.aspect_ratio
        : "1:1";
    })(),
    output_format: (() => {
      const allowed = new Set(["webp", "jpg", "png"]);
      return typeof options.output_format === "string" &&
        allowed.has(options.output_format)
        ? options.output_format
        : "webp";
    })(),
    output_quality: (() => {
      const v = Number(options.output_quality);
      return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 80;
    })(),
    num_inference_steps: (() => {
      const v = Number(options.num_inference_steps);
      return Number.isFinite(v) ? Math.max(1, Math.min(50, v)) : 28;
    })(),
  };

  const out = await replicate.run("black-forest-labs/flux-redux-dev", {
    input,
  });

  // Normalize outputs into an array of URLs
  const urls = [];
  const pushUrl = (u) => {
    if (!u) return;
    if (typeof u === "string") urls.push(u);
    else if (u && typeof u.url === "function") urls.push(u.url());
    else if (u && typeof u.url === "string") urls.push(u.url);
  };

  if (Array.isArray(out)) {
    for (const item of out) pushUrl(item);
  } else {
    pushUrl(out);
  }

  if (!urls.length) {
    const e = new Error(
      "Replicate returned an unexpected output format for flux-redux-dev"
    );
    e.statusCode = 502;
    throw e;
  }

  const variations = urls.map((url, idx) => ({
    id: `flux_redux_variation_${Date.now()}_${idx}`,
    url,
    index: idx + 1,
    size: input.aspect_ratio,
    generatedAt: new Date().toISOString(),
  }));

  return {
    variations,
    metadata: {
      variationsCount: variations.length,
      model: "black-forest-labs/flux-redux-dev",
      apiType: "replicate",
      inputImage: imageUrl,
      params: input,
    },
  };
};

/**
 * Generate image variations using Qwen Image Edit model
 */
export const generateQwenImageEdit = async (imageUrl, options = {}) => {
  const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

  // Define different editing prompts for variations
  const prompts = mixedPrompts2;
  const results = [];

  if (options) {
    console.log("options are ", options);
  }

  for (let i = 0; i < prompts.length; i++) {
    const prompt = prompts[i];
    let finalPrompt = prompt;
    if (options.optionalInputs && options.optionalInputs.length > 0) {
      const userPrompt = options.optionalInputs[i];
      if (
        userPrompt !== "" &&
        userPrompt !== null &&
        userPrompt !== undefined
      ) {
        finalPrompt = `${userPrompt}\n${styleGuidelines}`;
      }
    }

    console.log("finalPrompt for the variation ", i + 1, " is ", finalPrompt);

    const input = {
      image: imageUrl,
      prompt: finalPrompt,
      go_fast: true,
      output_format: "webp",
      output_quality: 80,
    };

    try {
      const output = await replicate.run("qwen/qwen-image-edit", { input });

      // Extract the URL from the output
      let url;
      if (Array.isArray(output) && output.length > 0) {
        const item = output[0];
        url = typeof item.url === "function" ? item.url() : item.url || item;
      } else if (output && output.url) {
        url = typeof output.url === "function" ? output.url() : output.url;
      } else if (typeof output === "string") {
        url = output;
      }

      if (!url) {
        throw new Error("Failed to get URL from Qwen Image Edit output");
      }

      results.push({
        id: `qwen_edit_${Date.now()}_${i}`,
        url,
        index: i + 1,
        size: "match_input_image",
        generatedAt: new Date().toISOString(),
        prompt,
      });
    } catch (error) {
      console.error(`❌ Qwen Image Edit variation ${i + 1} failed:`, error);
      // Continue with next variation even if one fails
      continue;
    }
  }

  if (results.length === 0) {
    const error = new Error("All Qwen Image Edit variations failed");
    error.statusCode = 500;
    throw error;
  }

  return {
    variations: results,
    metadata: {
      variationsCount: results.length,
      model: "qwen/qwen-image-edit",
      apiType: "replicate",
      inputImage: imageUrl,
      prompts: prompts.slice(0, results.length), // Only include successful prompts
    },
  };
};

/**
 * Generate image variations using Google Gemini 3 Pro Image Preview model
 */
export const generateGemini3ProImagePreview = async (imageUrl, options = {}) => {
  const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

  // Define different editing prompts for variations
  const prompts = mixedPrompts2;
  const results = [];

  if (options) {
    console.log("options are ", options);
  }

  for (let i = 0; i < prompts.length; i++) {
    const prompt = prompts[i];
    let finalPrompt = prompt;
    if (options.optionalInputs && options.optionalInputs.length > 0) {
      const userPrompt = options.optionalInputs[i];
      if (
        userPrompt !== "" &&
        userPrompt !== null &&
        userPrompt !== undefined
      ) {
        finalPrompt = `${userPrompt}\n${styleGuidelines}`;
      }
    }

    console.log("finalPrompt for the variation ", i + 1, " is ", finalPrompt);

    // Build input with model-specific parameters
    const input = {
      image: imageUrl,
      prompt: finalPrompt,
      // Add any additional parameters from options if needed
      ...(options.modelConfig || {}),
    };

    try {
      const output = await replicate.run("google/gemini-3-pro-image-preview", { input });

      // Extract the URL from the output
      let url;
      if (Array.isArray(output) && output.length > 0) {
        const item = output[0];
        url = typeof item.url === "function" ? item.url() : item.url || item;
      } else if (output && output.url) {
        url = typeof output.url === "function" ? output.url() : output.url;
      } else if (typeof output === "string") {
        url = output;
      }

      if (!url) {
        throw new Error("Failed to get URL from Gemini 3 Pro Image Preview output");
      }

      results.push({
        id: `gemini_3_pro_${Date.now()}_${i}`,
        url,
        index: i + 1,
        size: "match_input_image",
        generatedAt: new Date().toISOString(),
        prompt,
      });
    } catch (error) {
      console.error(`❌ Gemini 3 Pro Image Preview variation ${i + 1} failed:`, error);
      // Continue with next variation even if one fails
      continue;
    }
  }

  if (results.length === 0) {
    const error = new Error("All Gemini 3 Pro Image Preview variations failed");
    error.statusCode = 500;
    throw error;
  }

  return {
    variations: results,
    metadata: {
      variationsCount: results.length,
      model: "google/gemini-3-pro-image-preview",
      apiType: "replicate",
      inputImage: imageUrl,
      prompts: prompts.slice(0, results.length), // Only include successful prompts
    },
  };
};

/**
 * Generate image variations using google/nano-banana (Replicate)
 */
export const generateNanoBanana = async (imageUrl, options = {}) => {
  const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

  const prompts = mixedPrompts2;
  const results = [];

  for (let i = 0; i < prompts.length; i++) {
    const prompt = prompts[i];
    let finalPrompt = prompt;

    if (options.optionalInputs && options.optionalInputs.length > 0) {
      const userPrompt = options.optionalInputs[i];
      if (userPrompt !== "" && userPrompt !== null && userPrompt !== undefined) {
        finalPrompt = `${userPrompt}\n${styleGuidelines}`;
      }
    }

    const input = {
      image: imageUrl,
      prompt: finalPrompt,
      ...(options.modelConfig || {}),
    };

    try {
      const output = await replicate.run("google/nano-banana", { input });

      // Extract the URL from the output (match other variation functions)
      let url;
      if (Array.isArray(output) && output.length > 0) {
        const item = output[0];
        url = typeof item.url === "function" ? item.url() : item.url || item;
      } else if (output && output.url) {
        url = typeof output.url === "function" ? output.url() : output.url;
      } else if (typeof output === "string") {
        url = output;
      }

      if (!url) {
        throw new Error("Failed to get URL from nano-banana output");
      }

      results.push({
        id: `nano_banana_${Date.now()}_${i}`,
        url,
        index: i + 1,
        size: "match_input_image",
        generatedAt: new Date().toISOString(),
        prompt,
      });
    } catch (error) {
      console.error(`❌ nano-banana variation ${i + 1} failed:`, error);
      continue;
    }
  }

  if (results.length === 0) {
    const error = new Error("All nano-banana variations failed");
    error.statusCode = 500;
    throw error;
  }

  return {
    variations: results,
    metadata: {
      variationsCount: results.length,
      model: "google/nano-banana",
      apiType: "replicate",
      inputImage: imageUrl,
      prompts: prompts.slice(0, results.length),
    },
  };
};