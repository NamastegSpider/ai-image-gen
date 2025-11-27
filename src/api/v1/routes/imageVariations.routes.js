import { Router } from "express";

import { generateVariations, generateFluxVariations, generateFluxReduxVariations, getUnifiedImageVariations } from "#controllers/imageVariations.controller.js";
import { generateVariationsValidator, generateFluxReduxValidator, unifiedImageVariationsValidator} from "#validators/imageVariations.validator.js"
import multer from "multer";

const router = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });


router.post("/run" , upload.single("image"), unifiedImageVariationsValidator , getUnifiedImageVariations);

// New: proxy OpenAI Images Variations via backend
router.post(
  "/",
  upload.single("image"),
  generateVariationsValidator,
  generateVariations
);

// New: Replicate Flux (black-forest-labs/flux-kontext-pro) variations
router.post(
  "/flux",
  upload.single("image"),
  // validator optional; payload is just the file
  generateFluxVariations
);

// New: Replicate Flux Redux Dev (black-forest-labs/flux-redux-dev)
router.post(
  "/flux-redux",
  upload.single("image"),
  generateFluxReduxValidator,
  generateFluxReduxVariations
);

export default router;