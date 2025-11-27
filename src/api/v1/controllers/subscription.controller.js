// src/controllers/subscription.controller.js
import supabaseAdmin from "#config/supabaseAdmin.js";

/**
 * @desc    Get all subscription plans (public endpoint)
 * @route   GET /api/v1/subscription/plans
 * @access  Public
 */
export const getPlans = async (req, res) => {
  try {
    const { data: plans, error } = await supabaseAdmin
      .from("plans")
      .select("*")
      .order("price_cents", { ascending: true });

    if (error) {
      console.error("Error fetching plans:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch plans",
        error: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plans fetched successfully",
      data: plans,
      count: plans?.length || 0,
    });
  } catch (error) {
    console.error("Get plans error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching plans",
    });
  }
};

/**
 * @desc    Get current user's subscription details
 * @route   POST /api/v1/subscription/my-subscription
 * @access  Public (with userId validation)
 */
export const getMySubscription = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // Fetch user profile with subscription details
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select(
        `
        user_id,
        username,
        email,
        current_subscription_id,
        created_at,
        subscriptions!current_subscription_id (
          id,
          plan_id,
          status,
          started_at,
          expires_at,
          plans (
            id,
            name,
            plan_tier,
            price_cents,
            currency,
            description,
            duration,
            features,
            limits
          )
        )
      `
      )
      .eq("user_id", userId)
      .single();

    if (error) {
      console.error("Error fetching user subscription:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch subscription data",
        error: error.message,
      });
    }

    // Transform the data to make it more frontend-friendly
    const subscriptionData = {
      user_id: profile.user_id,
      username: profile.username,
      email: profile.email,
      current_subscription_id: profile.current_subscription_id,
      created_at: profile.created_at,
      subscription: profile.subscriptions
        ? {
            id: profile.subscriptions.id,
            plan_id: profile.subscriptions.plan_id,
            status: profile.subscriptions.status,
            started_at: profile.subscriptions.started_at,
            expires_at: profile.subscriptions.expires_at,
            plan: profile.subscriptions.plans
              ? {
                  id: profile.subscriptions.plans.id,
                  name: profile.subscriptions.plans.name,
                  plan_tier: profile.subscriptions.plans.plan_tier,
                  price_cents: profile.subscriptions.plans.price_cents,
                  currency: profile.subscriptions.plans.currency,
                  description: profile.subscriptions.plans.description,
                  duration: profile.subscriptions.plans.duration,
                  features: profile.subscriptions.plans.features,
                  limits: profile.subscriptions.plans.limits,
                }
              : null,
          }
        : null,
    };

    return res.status(200).json({
      success: true,
      message: "Subscription data fetched successfully",
      data: subscriptionData,
    });
  } catch (error) {
    console.error("Get my subscription error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching subscription data",
    });
  }
};

/**
 * @desc    Submit contact sales form
 * @route   POST /api/v1/subscription/contact-sales
 * @access  Public
 */
export const submitContactSales = async (req, res) => {
  try {
    const { name, email, company, phone, message, interests } = req.body;

    // Basic validation
    if (!name || !email || !message || !interests || interests.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
      });
    }

    // Insert into Supabase
    const { data, error } = await supabaseAdmin
      .from("leads")
      .insert([
        {
          name,
          email,
          company: company || null,
          phone: phone || null,
          message,
          interest: interests,
        },
      ])
      .select();

    if (error) {
      console.error("Error saving contact form:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to submit form",
        error: error.message,
      });
    }

    // Here you could also send email notifications to your sales team
    // await sendSalesNotification({ name, email, message });

    return res.status(201).json({
      success: true,
      message:
        "Thank you for contacting us! Our team will get back to you soon.",
      data: data[0],
    });
  } catch (error) {
    console.error("Contact form submission error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while processing your request",
    });
  }
};

const subscriptionController = {
  getPlans,
  getMySubscription,
  submitContactSales,
};

export default subscriptionController;
