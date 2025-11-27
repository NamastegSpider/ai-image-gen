import * as authService from "../services/auth.service.js";

export const register = async (req, res, next) => {
  try {
    const { email, password, name, ...meta } = req.body;

    const result = await authService.register(email, password, name, meta);
    return res.status(201).json({
      success: true,
      data: result,
      message:
        "Registration successful! Please check your email to verify your account.",
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    return res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const refreshToken = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    const result = await authService.refreshToken(refresh_token);
    return res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    await authService.logout(req.user, req.token);
    return res.json({ success: true, message: "Logged out" });
  } catch (err) {
    next(err);
  }
};

export const session = async (req, res, next) => {
  try {
    const user = await authService.getSession(req.headers.authorization);
    return res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

export const signInWithGoogle = async (req, res, next) => {
  try {
    const { redirect_uri } = req.query;

    if (!redirect_uri) {
      return res.status(400).json({
        success: false,
        error: "Redirect URI is required",
      });
    }

    const url = await authService.signInWithGoogle(redirect_uri);
    return res.json({ success: true, data: { url } });
  } catch (err) {
    console.error("Google OAuth controller error:", err);
    next(err);
  }
};

// Add these two new controller methods
export const resendVerification = async (req, res, next) => {
  try {
    const { email, options } = req.body;
    const result = await authService.resendVerification(email, options);
    return res.json({ success: true, message: result });
  } catch (err) {
    next(err);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const { token, token_hash } = req.body;
    const verificationToken = token || token_hash;
    if (!verificationToken) {
      return res
        .status(400)
        .json({ success: false, error: "Verification token required" });
    }
    const result = await authService.verifyEmail(verificationToken);
    return res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.resetPassword(email);
    return res.json({ success: true, message: result });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token_hash, new_password } = req.body;
    if (!token_hash || !new_password) {
      return res.status(400).json({
        success: false,
        error: "Token and new password required",
      });
    }
    const result = await authService.updatePassword(token_hash, new_password);
    return res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// New OAuth callback controller
export const oauthCallback = async (req, res, next) => {
  try {
    const { code, error, error_description } = req.query;

    // Handle OAuth errors
    if (error) {
      console.error("OAuth error:", { error, error_description });
      return res.status(400).json({
        success: false,
        error: error_description || "OAuth authentication failed",
      });
    }

    if (!code) {
      return res.status(400).json({
        success: false,
        error: "Authorization code is required",
      });
    }

    // Exchange code for session
    const result = await authService.handleOAuthCallback(code);

    return res.json({
      success: true,
      data: {
        user: result.user,
        session: result.session,
      },
    });
  } catch (err) {
    console.error("OAuth callback error:", err);
    next(err);
  }
};
