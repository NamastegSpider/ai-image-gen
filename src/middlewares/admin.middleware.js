import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // Service key for server-side
);

export async function verifyTokenAndReturnUser(req) {
  try {
    const authHeader = req.headers["authorization"];

    if (!authHeader) {
      throw { code: 'missing_token', message: 'No token provided' };
    }

    // Check if authHeader starts with "Bearer "
    if (!authHeader.startsWith("Bearer ")) {
      throw { code: 'invalid_header', message: 'Invalid authorization header format' };
    }

    const token = authHeader.split(" ")[1];

    if (!token || token === "undefined" || token === "null") {
      throw { code: 'invalid_token', message: 'No valid token provided' };
    }

    // Validate token with Supabase
    const { data, error } = await supabase.auth.getUser(token);

    if (error) {
      // Check for JWT specific errors
      if (error.status === 403 && error.code === 'bad_jwt') {
        throw { code: 'bad_jwt', message: 'Invalid or expired token' };
      }
      throw { code: 'token_validation_failed', message: 'Token validation failed' };
    }

    if (!data?.user) {
      throw { code: 'invalid_user', message: 'No user associated with this token' };
    }

    return {
      user: data.user,
      token: token,
    };
  } catch (error) {
    // If it's already a structured error, rethrow it
    if (error.code) {
      throw error;
    }
    // Wrap any unexpected errors
    throw { code: 'auth_error', message: error.message };
  }
}

// Error response helper
const sendErrorResponse = (res, status, code, message) => {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message
    }
  });
};

export const adminAuth = async (req, res, next) => {
  try {
    // First verify the JWT token
    const decoded = await verifyTokenAndReturnUser(req);

    if (!decoded?.user) {
      return sendErrorResponse(res, 401, 'invalid_token', 'Invalid or missing user in token');
    }

    // Check if user exists in admins table with ADMIN role
    const { data: admin, error } = await supabase
      .from("admins")
      .select("id, role, email")
      .eq("user_id", decoded.user.id)
      .eq("role", "ADMIN")
      .eq("email", decoded.user.email)
      .single();

    if (error || !admin) {
      return sendErrorResponse(res, 403, 'admin_required', 'Admin privileges required');
    }

    // Attach admin info to request object for use in route handlers
    req.admin = {
      id: admin.id,
      role: admin.role,
    };

    next();
  } catch (error) {
    console.error("Admin auth error:", error);
    
    // Handle specific error codes
    if (error.code === 'bad_jwt') {
      return sendErrorResponse(res, 401, 'invalid_token', 'Invalid or expired token');
    }
    
    if (error.code === 'missing_token' || error.code === 'invalid_header' || error.code === 'invalid_token') {
      return sendErrorResponse(res, 401, error.code, error.message);
    }
    
    // Default error response
    sendErrorResponse(res, 500, 'internal_error', 'Internal server error during authentication');
  }
};

export default adminAuth;
