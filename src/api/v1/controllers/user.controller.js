import supabaseAdmin from "#config/supabaseAdmin.js";
import { ensureImage, uploadUrlToS3 } from "#utils/s3Upload.js";

/**
 * @desc    Get a user's profile by user_id
 * @route   POST /api/v1/user/profile
 * @access  Public (validated userId in body)
 */
export const getProfile = async (req, res) => {
  try {
    const { userId } = req.body || {};

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // Fetch base profile
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select(
        "user_id, username, email, avatar_url, created_at, updated_at, current_subscription_id"
      )
      .eq("user_id", userId)
      .single();

    if (error) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
        error: error.message,
      });
    }

    // If user has a current subscription, resolve its plan and build a safe response
    let subscriptionInfo = null;
    if (profile?.current_subscription_id) {
      const { data: subscription, error: subErr } = await supabaseAdmin
        .from("subscriptions")
        .select("plan_id, status, started_at, expires_at")
        .eq("id", profile.current_subscription_id)
        .single();

      if (!subErr && subscription?.plan_id) {
        const { data: plan, error: planErr } = await supabaseAdmin
          .from("plans")
          .select("id, name, plan_tier, price_cents, currency")
          .eq("id", subscription.plan_id)
          .single();

        if (!planErr && plan) {
          subscriptionInfo = {
            status: subscription.status,
            started_at: subscription.started_at,
            expires_at: subscription.expires_at,
            plan: {
              id: plan.id,
              name: plan.name,
              plan_tier: plan.plan_tier,
              price_cents: plan.price_cents,
              currency: plan.currency,
            },
          };
        } else {
          subscriptionInfo = {
            status: subscription.status,
            started_at: subscription.started_at,
            expires_at: subscription.expires_at,
            plan: null,
          };
        }
      }
    }

    // Build safe profile response without exposing current_subscription_id
    const safeProfile = {
      user_id: profile.user_id,
      username: profile.username,
      email: profile.email,
      avatar_url: profile.avatar_url,
      created_at: profile.created_at,
      updated_at: profile.updated_at,
      subscription: subscriptionInfo,
    };

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      data: safeProfile,
    });
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching profile",
    });
  }
};

/**
 * @desc    Get current usage summary for a user from view user_current_usage
 * @route   POST /api/v1/user/usage
 * @access  Public (validated userId in body)
 */
export const getMyUsage = async (req, res) => {
  try {
    const { userId } = req.body || {};

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    const { data, error } = await supabaseAdmin
      .from("user_current_usage")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Failed to fetch usage",
        error: error.message,
      });
    }

    // If no record exists yet, return a sane empty structure
    const usage = data
      ? {
          plan_name: data.plan_name,
          plan_tier: data.plan_tier,
          subscription_status: data.subscription_status,
          subscription_expires: data.subscription_expires,
          analyze_jobs_used: data.analyze_jobs_used,
          variation_jobs_used: data.variation_jobs_used,
          remix_jobs_used: data.remix_jobs_used,
          analyze_limit: data.analyze_limit,
          variation_limit: data.variation_limit,
          remix_limit: data.remix_limit,
        }
      : {
          plan_name: null,
          plan_tier: null,
          subscription_status: null,
          subscription_expires: null,
          analyze_jobs_used: 0,
          variation_jobs_used: 0,
          remix_jobs_used: 0,
          analyze_limit: 0,
          variation_limit: 0,
          remix_limit: 0,
        };

    return res.status(200).json({
      success: true,
      message: "Usage fetched successfully",
      data: usage,
    });
  } catch (error) {
    console.error("Get my usage error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching usage",
    });
  }
};

/**
 * @desc    Update a user's profile fields (username, avatar_url)
 * @route   PATCH /api/v1/user/profile
 * @access  Public (validated userId in body)
 */
export const updateProfile = async (req, res) => {
  try {
    const { userId, username } = req.body || {};
    // Accept multiple avatar inputs: avatar_url (string), avatar (string: data URL/base64/http URL)
    // Backwards compatible: if client passes avatar_url as previous value or data url, handle both
    const avatarInput = req.body?.avatar ?? req.body?.avatar_url;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // Resolve avatar if provided
    let resolvedAvatarUrl = undefined;
    if (typeof avatarInput === "string" && avatarInput.trim() !== "") {
      const trimmed = avatarInput.trim();
      try {
        if (trimmed.startsWith("data:")) {
          const result = await ensureImage(trimmed, {
            prefix: "clothing-uploads",
            category: "avatars",
          });
          resolvedAvatarUrl = result?.url;
        } else if (/^https?:\/\//i.test(trimmed)) {
          // If it's already an S3 URL, ensureImage will validate and return as-is via first branch
          try {
            const result = await ensureImage(trimmed, {
              prefix: "clothing-uploads",
              category: "avatars",
            });
            resolvedAvatarUrl = result?.url;
          } catch (_) {
            // Not an S3 URL; fetch and upload to S3, then use that URL
            const uploadedUrl = await uploadUrlToS3(trimmed, {
              filename: "avatar.png",
              prefix: "clothing-uploads",
              category: "avatars",
            });
            resolvedAvatarUrl = uploadedUrl;
          }
        } else if (trimmed.includes(";base64,")) {
          const result = await ensureImage(trimmed, {
            prefix: "clothing-uploads",
            category: "avatars",
          });
          resolvedAvatarUrl = result?.url;
        } else {
          // Treat as raw base64 without data: prefix; assume image/png
          const result = await ensureImage(trimmed, {
            prefix: "clothing-uploads",
            category: "avatars",
            contentType: "image/png",
            filename: "avatar.png",
          });
          resolvedAvatarUrl = result?.url;
        }
      } catch (e) {
        return res.status(400).json({
          success: false,
          message: "Invalid avatar input provided",
          error: e?.message || String(e),
        });
      }
    }

    const updatePayload = {};
    if (typeof username === "string" && username.trim() !== "")
      updatePayload.username = username.trim();
    if (
      typeof resolvedAvatarUrl === "string" &&
      resolvedAvatarUrl.trim() !== ""
    )
      updatePayload.avatar_url = resolvedAvatarUrl.trim();

    // If nothing to update, return the current profile as-is (no-op)
    if (Object.keys(updatePayload).length === 0) {
      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from("profiles")
        .select(
          "user_id, username, email, avatar_url, created_at, updated_at, current_subscription_id"
        )
        .eq("user_id", userId)
        .single();
      if (fetchErr || !existing) {
        return res
          .status(404)
          .json({ success: false, message: "Profile not found" });
      }
      const safeProfile = {
        user_id: existing.user_id,
        username: existing.username,
        email: existing.email,
        avatar_url: existing.avatar_url,
        created_at: existing.created_at,
        updated_at: existing.updated_at,
      };
      return res.status(200).json({
        success: true,
        message: "No changes detected",
        data: safeProfile,
      });
    }

    updatePayload.updated_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update(updatePayload)
      .eq("user_id", userId)
      .select(
        "user_id, username, email, avatar_url, created_at, updated_at, current_subscription_id"
      )
      .single();

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Failed to update profile",
        error: error.message,
      });
    }

    const safeProfile = {
      user_id: data.user_id,
      username: data.username,
      email: data.email,
      avatar_url: data.avatar_url,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: safeProfile,
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating profile",
    });
  }
};
