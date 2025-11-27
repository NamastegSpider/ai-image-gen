import express from "express";
import { extractText } from "#controllers/ecomInsights.controller.js";
import { extractTextValidator } from "#validators/ecomInsights.validator.js"

const router = express.Router();

router.post("/extract-text", extractTextValidator, extractText);


export default router;
