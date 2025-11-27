import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import {
  validateRegister,
  validateLogin,
  validateResendVerification,
  validateVerifyEmail,
  validateForgotPassword,
  validateResetPassword,
} from "../validators/auth.validator.js";
import { verifyToken } from "../../../middlewares/auth.middleware.js";

const router = Router();

// Auth Routes
router.post("/register", validateRegister, authController.register);
router.post("/login", validateLogin, authController.login);
// router.post("/refresh", authController.refreshToken);
router.post("/logout", verifyToken, authController.logout);
router.get("/session", verifyToken, authController.session);
// router.get("/oauth/google", authController.signInWithGoogle);

// Add these two new routes
router.post(
  "/resend-verification",
  validateResendVerification,
  authController.resendVerification
);
router.post(
  "/auth/verify-email",
  validateVerifyEmail,
  authController.verifyEmail
);

// Password reset routes
router.post(
  "/forgot-password",
  validateForgotPassword,
  authController.forgotPassword
);
router.post(
  "/reset-password",
  validateResetPassword,
  authController.resetPassword
);

// // OAuth callback route
// router.get("/oauth/callback", authController.oauthCallback);

export default router;
