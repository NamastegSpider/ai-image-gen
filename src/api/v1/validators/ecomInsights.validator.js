import { body } from "express-validator";

export const extractTextValidator = [
  body("images")
    .isArray({ min: 1, max: 10 })
    .withMessage("Images must be an array of 1 to 10 items"),
  body("images.*")
    .isString()
    .withMessage("Each image must be a base64 string"),
];


