import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // service role for backend
);

const CLIENT_URL = process.env.CLIENT_URL;
if (!CLIENT_URL) throw new Error("Missing CLIENT_URL env variable");
export async function register(email, password, name, meta = {}) {
  console.log("Name we got ", name);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: name, // ✅ this will be available in trigger
        ...meta, // your other metadata
      },
      emailRedirectTo: `${CLIENT_URL}/auth/callback`,
    },
  });
  if (error) throw error;
  return data;
}

// export async function login(email, password) {
//   const { data, error } = await supabase.auth.signInWithPassword({
//     email,
//     password,
//   });
//   if (error) throw error;
//   return data;
// }
export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;

  // Check if email is verified
  if (!data.user.email_confirmed_at) {
    throw new Error("Please verify your email address before logging in");
  }

  return data;
}

export async function refreshToken(refresh_token) {
  const { data, error } = await supabase.auth.refreshSession({ refresh_token });
  if (error) throw error;
  return data;
}

export async function logout(user) {
  // Invalidate session in Supabase
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  return true;
}

// export async function getSession(authHeader) {
//   if (!authHeader) throw new Error("Missing token");
//   const token = authHeader.split(" ")[1];
//   const { data, error } = await supabase.auth.getUser(token);
//   if (error) throw error;
//   return data.user;
// }

export async function getSession(authHeader) {
  if (!authHeader) throw new Error("Missing token");
  const token = authHeader.split(" ")[1];
  const { data, error } = await supabase.auth.getUser(token);
  if (error) throw error;

  // Check if email is verified
  if (!data.user.email_confirmed_at) {
    throw new Error("Email not verified");
  }

  return data.user;
}

export async function signInWithGoogle(redirectUri) {
  // Validate redirect URI
  if (!redirectUri) {
    throw new Error("Redirect URI is required");
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectUri,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    console.error("Google OAuth error:", error);
    throw error;
  }

  return data.url;
}

// New function to handle OAuth callback and exchange code for session
export async function handleOAuthCallback(code) {
  if (!code) {
    throw new Error("Authorization code is required");
  }

  try {
    // Exchange the authorization code for a session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error("OAuth callback error:", error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error("Failed to exchange code for session:", error);
    throw error;
  }
}

export async function resendVerification(email, options = {}) {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email,
    options: {
      emailRedirectTo: `${CLIENT_URL}/auth/callback`,
    },
  });
  if (error) throw error;
  return "Verification email sent successfully";
}

export async function verifyEmail(token) {
  try {
    // Method 1: Try token_hash approach (most common)
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: token,
      type: "email", // Changed from "signup" to "email"
    });

    if (error) {
      console.error("verifyOtp with token_hash failed:", error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error("Email verification failed:", error);
    throw error;
  }
}

export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${CLIENT_URL}/reset-password`,
  });
  if (error) throw error;
  return "Password reset email sent successfully";
}

export async function updatePassword(token_hash, new_password) {
  // First verify the token to get session
  const { data: verifyData, error: verifyError } =
    await supabase.auth.verifyOtp({
      token_hash,
      type: "recovery",
    });

  if (verifyError) throw verifyError;

  // Then update password using the session
  const { data, error } = await supabase.auth.updateUser({
    password: new_password,
  });

  if (error) throw error;
  return data;
}
