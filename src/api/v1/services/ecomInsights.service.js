import fetch from "node-fetch";
import supabaseAdmin from "../../../config/supabaseAdmin.js";
import { v4 as uuidv4 } from "uuid";
import { ensureImage } from "#utils/s3Upload.js";
import { db } from "./db.service.js";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export const processImages = async (url, userId, languageCode) => {
  //   const enhancedPrompt = `You are an expert e-commerce product analyst and copywriter specializing in clothing and fashion items. Analyze this product image to extract comprehensive product details and generate SEO-optimized product listings.

  // CRITICAL ANALYSIS REQUIREMENTS:
  // 1. PRODUCT IDENTIFICATION: Determine the exact product type (e.g., "Men's Cotton T-Shirt", "Women's Denim Jacket", "Unisex Hoodie")
  // 2. MATERIAL COMPOSITION: Extract fabric/material details (e.g., "100% Cotton", "Polyester Blend", "Denim")
  // 3. SIZE INFORMATION: Identify available sizes or size range (e.g., "S, M, L, XL", "One Size", "32-42")
  // 4. COLOR DESCRIPTION: Extract color details (e.g., "Navy Blue", "Black", "Multi-color")
  // 5. PRICE INDICATION: Look for any price information or value indicators
  // 6. BRAND IDENTIFICATION: Identify brand names or logos
  // 7. CARE INSTRUCTIONS: Extract any care/washing instructions
  // 8. PRODUCT FEATURES: Identify special features (e.g., "Pocket", "Zipper", "Hood", "Long Sleeve")

  // FALLBACK VALUES FOR MISSING INFORMATION:
  // If any product detail cannot be identified from the image, use appropriate generic values based on product category:
  // - For Shoes/Footwear: Brand (Nike, Adidas, Puma, Reebok), Material (Synthetic Leather, Canvas, Mesh), Size (6-12 US), Price ($49.99-$129.99)
  // - For Shirts/T-Shirts: Brand (H&M, Zara, Uniqlo, Gap), Material (100% Cotton, Cotton Blend), Size (S, M, L, XL, XXL), Price ($19.99-$39.99)
  // - For Dresses/Sarees: Brand (FabIndia, W, Biba, Global Desi), Material (Cotton, Silk, Chiffon), Size (XS, S, M, L, XL), Price ($29.99-$89.99)
  // - For Jeans/Pants: Brand (Levi's, Wrangler, Lee, Pepe Jeans), Material (Denim, Cotton Twill), Size (28-38 Waist), Price ($39.99-$79.99)
  // - For Jackets/Coats: Brand (Jack & Jones, Roadster, Flying Machine), Material (Polyester, Cotton Blend, Wool), Size (S, M, L, XL), Price ($59.99-$149.99)

  // GENERATE COMPREHENSIVE PRODUCT LISTING:
  // Based on the extracted information, create a complete e-commerce product listing with:

  // 1. SEO-Optimized Product Title (75-80 characters with relevant keywords)
  // 2. SEO-Optimized Short Description (minimum 50 words, maximum 80 words - focus on key selling points, comfort, style, and target audience)
  // 3. Key Features (minimum 5 bullet points highlighting unique selling propositions)
  // 4. Suggested Category for online marketplaces
  // 5. Detailed Product Description (minimum 180 words - comprehensive SEO-optimized description covering style, comfort, versatility, occasions, care, and brand story)

  // DESCRIPTION WRITING GUIDELINES:
  // - Short Description: Focus on immediate appeal, target audience, key benefits, and primary use cases
  // - Detailed Description: Include comprehensive product story, styling suggestions, occasion recommendations, quality assurance, brand heritage, and customer benefits
  // - Use persuasive e-commerce language that drives conversions
  // - Include relevant keywords for SEO optimization
  // - Emphasize quality, comfort, style, and value proposition

  // Respond in this exact JSON format:
  // {
  //   "productDetails": {
  //     "name": "extracted product name",
  //     "type": "product type (e.g., T-Shirt, Jacket, Hoodie)",
  //     "brand": "extracted brand or appropriate generic brand",
  //     "material": "extracted material or appropriate generic material",
  //     "sizes": "available sizes or appropriate generic size range",
  //     "colors": "color description",
  //     "price": "price if found or appropriate generic price range",
  //     "careInstructions": "care instructions if found or generic care instructions"
  //   },
  //   "seoTitle": "SEO-optimized product title (75-80 characters with keywords)",
  //   "shortDescription": "SEO-optimized short description (minimum 50 words, maximum 80 words)",
  //   "keyFeatures": [
  //     "Feature 1",
  //     "Feature 2",
  //     "Feature 3",
  //     "Feature 4",
  //     "Feature 5"
  //   ],
  //   "suggestedCategory": "suggested marketplace category",
  //   "detailedDescription": "comprehensive SEO-optimized product description (minimum 180 words)",
  //   "extractedText": "raw text found in image (for reference)"
  // }

  // If the image doesn't contain a recognizable product, return:
  // {
  //   "productDetails": {},
  //   "seoTitle": "",
  //   "shortDescription": "",
  //   "keyFeatures": [],
  //   "suggestedCategory": "",
  //   "detailedDescription": "",
  //   "extractedText": "No recognizable product found in this image"
  // }

  // --remeber I want the Response in ${languageCode} language`;

  const enhancedPrompt = `You are an expert e-commerce product analyst and copywriter specializing in comprehensive product analysis across all categories. Analyze this product image to extract comprehensive product details and generate SEO-optimized product listings for any type of product.

CRITICAL ANALYSIS REQUIREMENTS:
1. PRODUCT IDENTIFICATION: Determine the exact product type and category (e.g., "Men's Cotton T-Shirt", "Smartphone Case", "Face Wash", "Kitchen Blender", "Gaming Headset")
2. MATERIAL COMPOSITION/KEY INGREDIENTS: Extract material details, active ingredients, or key components based on product type
3. SIZE/QUANTITY/SPECIFICATIONS: Identify available sizes, quantities, dimensions, or technical specifications
4. COLOR/VARIANT DESCRIPTION: Extract color, flavor, scent, or variant details
5. PRICE INDICATION: Look for any price information or value indicators
6. BRAND IDENTIFICATION: Identify brand names, logos, or manufacturer information
7. USAGE/CARE INSTRUCTIONS: Extract usage directions, care instructions, or operating guidelines
8. PRODUCT FEATURES: Identify special features, benefits, or unique selling points

CATEGORY-SPECIFIC ANALYSIS GUIDELINES:

**CLOTHING & FASHION:**
- Focus on: Fabric composition, sizes, care instructions, style details, fit type
- Extract: Brand, material blend, size range, color, special features (pockets, zippers, etc.)

**BEAUTY & COSMETICS:**
- Focus on: Active ingredients, skin type, product benefits, application method, volume/weight
- Extract: Brand, key ingredients, target concerns, usage instructions, product claims

**ELECTRONICS & TECH:**
- Focus on: Technical specifications, compatibility, features, dimensions, power requirements
- Extract: Brand, model, key features, compatibility, warranty information

**HOME & KITCHEN:**
- Focus on: Materials, capacity, dimensions, care instructions, intended use
- Extract: Brand, capacity/size, materials, safety certifications, cleaning instructions

**HEALTH & SUPPLEMENTS:**
- Focus on: Active ingredients, dosage, health claims, certifications, target demographics
- Extract: Brand, ingredients, serving size, health benefits, safety warnings

**FOOD & BEVERAGES:**
- Focus on: Ingredients, nutritional info, allergens, storage instructions, serving size
- Extract: Brand, main ingredients, nutritional highlights, certifications (organic, etc.)

**SPORTS & FITNESS:**
- Focus on: Materials, size/weight specifications, intended use, performance features
- Extract: Brand, materials, dimensions, performance claims, care instructions

**TOYS & GAMES:**
- Focus on: Age recommendations, safety certifications, materials, educational benefits
- Extract: Brand, age range, safety standards, materials, play value

UNIVERSAL FALLBACK VALUES FOR MISSING INFORMATION:
If any product detail cannot be identified from the image, use appropriate generic values based on product category:

**Clothing/Fashion:** Brand (H&M, Zara, Uniqlo, Gap), Material (Cotton, Polyester, Blend), Size (XS-XXL), Price ($19.99-$89.99)
**Beauty/Cosmetics:** Brand (L'Oréal, Neutrogena, CeraVe, The Ordinary), Volume (50ml-250ml), Price ($9.99-$49.99)
**Electronics:** Brand (Samsung, Sony, Apple, Philips), Warranty (1-2 years), Price ($29.99-$299.99)
**Home/Kitchen:** Brand (IKEA, OXO, Cuisinart, KitchenAid), Material (Stainless Steel, Plastic, Glass), Price ($19.99-$149.99)
**Health/Supplements:** Brand (Nature Made, Centrum, Garden of Life), Serving (30-90 capsules), Price ($14.99-$39.99)
**Food/Beverages:** Brand (Organic Valley, Whole Foods, Trader Joe's), Size (100g-500g), Price ($2.99-$19.99)

GENERATE COMPREHENSIVE PRODUCT LISTING:
Based on the extracted information, create a complete e-commerce product listing with:

1. SEO-Optimized Product Title (75-80 characters with relevant keywords and category-specific terms)
2. SEO-Optimized Short Description (minimum 50 words, maximum 80 words - focus on key selling points, benefits, quality, and target audience)
3. Key Features (minimum 5 bullet points highlighting unique selling propositions, benefits, or specifications)
4. Suggested Category for online marketplaces (use standard e-commerce categories)
5. Detailed Product Description (minimum 180 words - comprehensive SEO-optimized description covering benefits, quality, usage, versatility, target audience, and value proposition)

DESCRIPTION WRITING GUIDELINES:
- **Short Description:** Focus on immediate appeal, primary benefits, target audience, and key differentiators
- **Detailed Description:** Include comprehensive product story, usage scenarios, quality assurance, benefits, target demographics, and value proposition
- Use persuasive e-commerce language that drives conversions across all product categories
- Include relevant keywords for SEO optimization specific to the product category
- Emphasize quality, effectiveness, value, and customer satisfaction
- Adapt tone and language to match the product category (technical for electronics, wellness-focused for health products, etc.)

CATEGORY-SPECIFIC SEO KEYWORDS TO INCLUDE:
- **Clothing:** fit, comfort, style, fashion, quality, durable, trendy, versatile
- **Beauty:** skin, care, natural, effective, gentle, nourishing, anti-aging, hydrating
- **Electronics:** performance, quality, reliable, innovative, user-friendly, advanced, efficient
- **Home:** functional, durable, stylish, practical, space-saving, easy-clean, versatile
- **Health:** natural, effective, safe, pure, potent, clinically-tested, wellness, support

Respond in this exact JSON format:
{
  "productDetails": {
    "name": "extracted product name",
    "type": "product type and category",
    "brand": "extracted brand or appropriate generic brand",
    "material_ingredients": "extracted materials/ingredients or appropriate generic",
    "size_quantity_specs": "available sizes/quantities/specs or appropriate generic",
    "colors_variants": "color/variant description",
    "price": "price if found or appropriate generic price range",
    "instructions": "usage/care instructions if found or generic instructions",
    "category": "primary product category"
  },
  "seoTitle": "SEO-optimized product title (75-80 characters with category-relevant keywords)",
  "shortDescription": "SEO-optimized short description (minimum 50 words, maximum 80 words)",
  "keyFeatures": [
    "Feature/Benefit 1",
    "Feature/Benefit 2", 
    "Feature/Benefit 3",
    "Feature/Benefit 4",
    "Feature/Benefit 5"
  ],
  "suggestedCategory": "suggested marketplace category",
  "detailedDescription": "comprehensive SEO-optimized product description (minimum 180 words)",
  "extractedText": "raw text found in image (for reference)"
}

If the image doesn't contain a recognizable product, return:
{
  "productDetails": {},
  "seoTitle": "",
  "shortDescription": "",
  "keyFeatures": [],
  "suggestedCategory": "",
  "detailedDescription": "",
  "extractedText": "No recognizable product found in this image"
} 
  
--remember I want the Response in ${languageCode} language`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: enhancedPrompt },
            {
              type: "image_url",
              image_url: {
                url: url,
                detail: "high",
              },
            },
          ],
        },
      ],
      max_tokens: 3000,
      temperature: 0.1,
    }),
  });
  const data = await response.json();
  // console.log("data", data);
  const rawContent = data.choices?.[0]?.message?.content ?? "";
  let parsedResponse = {};

  try {
    // Strip markdown fences like ```json ... ``` before parsing
    let jsonContent = String(rawContent).trim();
    if (jsonContent.startsWith("```") && jsonContent.includes("```")) {
      jsonContent = jsonContent
        .replace(/^```json\n?/, "")
        .replace(/^```\n?/, "")
        .replace(/\n?```$/, "");
    }
    parsedResponse = JSON.parse(jsonContent);
  } catch {
    parsedResponse = { error: "Parsing failed", rawContent };
  }

  // console.log(parsedResponse);

  // IDs for tracking across tables
  // const assetId = uuidv4();
  let assetId = null;
  const jobId = uuidv4();

  // Derive mime and bytes from data URL
  let mime = "application/octet-stream";
  let bytes = null;
  try {
    const m = /^data:([^;]+);base64,/.exec(url || "");
    if (m) mime = m[1];
    const base64 = (url || "").split(",")[1] || "";
    if (base64) bytes = Buffer.from(base64, "base64").length;
  } catch {}

  const s3Url = await ensureImage(
    url,
    `ai-studio/${userId || "anon"}/.dataurl`
  );
  if (!s3Url) {
    console.warn("S3 upload failed (continuing):", s3Url.error);
  }

  // console.log("s3Url", s3Url.url);
  // Attempt DB writes but do NOT fail the user response if they error
  // Insert into assets (aligning with your schema)
  try {
    // const { error: assetInsertError } = await supabaseAdmin
    //   .from("assets")
    //   .insert({
    //     id: assetId,
    //     user_id: userId || null,
    //     kind: "source",
    //     mime_type: mime,
    //     storage_path:
    //       s3Url.url || `ai-studio/${userId || "anon"}/${assetId}.dataurl`,
    //     bytes,
    //     meta: { source: "ecom_extract" },
    //     created_at: new Date().toISOString(),
    //     updated_at: new Date().toISOString(),
    //   });

    assetId = await db.getOrCreateAsset({
      user_id: userId,
      kind: "source",
      storage_path: s3Url.url,
      mime_type: "image/png",
    });
    if (!assetId) throw new Error("asset insertion failed");
  } catch (err) {
    console.warn("assets insert failed (continuing):", err?.message || err);
  }

  // console.log("jobId, assetId", jobId, assetId);
  // console.log("assetID is :", assetId);
  // Create a job row referencing this asset
  try {
    const now = new Date().toISOString();
    const { error: jobInsertError } = await supabaseAdmin.from("jobs").insert({
      id: jobId,
      user_id: userId || null,
      type: "analyze", // must match job_type enum
      status: "succeeded",
      primary_asset_id: assetId,
      params: { action: "ecom_extract", mime },
      provider: "openai",
      provider_run_id: data?.id || null,
      queued_at: now,
      started_at: now,
      completed_at: now,
    });
    if (jobInsertError) throw jobInsertError;
  } catch (err) {
    console.warn("jobs insert failed (continuing):", err?.message || err);
  }

  // Insert into ecom_insights (align with provided columns)
  try {
    const product = parsedResponse?.productDetails || {};
    const { error: insightsInsertError } = await supabaseAdmin
      .from("ecom_insights")
      .insert({
        id: uuidv4(),
        user_id: userId || null,
        job_id: jobId,
        asset_id: assetId,
        title: parsedResponse?.seoTitle || product?.name || null,
        category: parsedResponse?.suggestedCategory || null,
        brand: product?.brand || null,
        color: product?.colors || null,
        material: product?.material || null,
        size: product?.sizes || null,
        attributes: {
          keyFeatures: Array.isArray(parsedResponse?.keyFeatures)
            ? parsedResponse.keyFeatures
            : [],
        },
        price_suggestion_cents: null,
        confidence: null,
        raw: parsedResponse || {},
        created_at: new Date().toISOString(),
      });
    if (insightsInsertError) throw insightsInsertError;
  } catch (err) {
    console.warn(
      "ecom_insights insert failed (continuing):",
      err?.message || err
    );
  }

  // Insert into usage_ledger (align with provided columns)
  try {
    const tokensIn = data?.usage?.prompt_tokens || 0;
    const tokensOut = data?.usage?.completion_tokens || 0;
    const meta = { action: "ecom_extract" };
    const { error: usageInsertError } = await supabaseAdmin
      .from("usage_ledger")
      .insert({
        user_id: userId || null,
        job_id: jobId,
        units: 1,
        tokens_in: tokensIn,
        tokens_out: tokensOut,
        duration_ms: null,
        cost_cents: null,
        meta,
        created_at: new Date().toISOString(),
      });
    if (usageInsertError) throw usageInsertError;
  } catch (err) {
    console.warn(
      "usage_ledger insert failed (continuing):",
      err?.message || err
    );
  }

  return data;
};
