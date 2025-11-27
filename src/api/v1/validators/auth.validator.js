import { body } from "express-validator";

export const validateRegister = [
  body("email").isEmail().withMessage("Valid email required"),
  body("password").isLength({ min: 6 }).withMessage("Password min 6 chars"),
];

export const validateLogin = [
  body("email").isEmail().withMessage("Valid email required"),
  body("password").notEmpty().withMessage("Password required"),
];

export const validateResendVerification = [
  body("email").isEmail().withMessage("Valid email required"),
];

export const validateVerifyEmail = [
  body("token_hash").notEmpty().withMessage("Verification token required"),
];

export const validateForgotPassword = [
  body("email").isEmail().withMessage("Valid email required"),
];

export const validateResetPassword = [
  body("token_hash").notEmpty().withMessage("Token required"),
  body("new_password").isLength({ min: 6 }).withMessage("Password min 6 chars"),
];
