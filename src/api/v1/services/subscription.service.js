// src/services/subscription.service.js
import supabaseAdmin from "#config/supabaseAdmin.js";

/**
 * Creates a new subscription after successful payment
 */
export async function createSubscriptionFromOrder({
  userId,
  orderId,
  planId,
  durationMonths = 1,
}) {
  try {
    // Calculate expiration date
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + durationMonths);

    const { data, error } = await supabaseAdmin
      .from("subscriptions")
      .insert([
        {
          user_id: userId,
          plan_id: planId,
          order_id: orderId,
          status: "active",
          started_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        },
      ])
      .select("*")
      .single();

    if (error) {
      throw new Error(`Failed to create subscription: ${error.message}`);
    }

    console.log(`✅ Created subscription ${data.id} for user ${userId}`);
    return data;
  } catch (error) {
    console.error("❌ Error creating subscription:", error);
    throw error;
  }
}

/**
 * Fetches plan details by plan identifier
 */
export async function getPlanByIdentifier(planIdentifier) {
  try {
    // Check if it's a UUID format
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    let query;
    if (uuidRegex.test(planIdentifier)) {
      query = supabaseAdmin
        .from("plans")
        .select("*")
        .eq("name", planIdentifier);
      console.log("if executed uuid regex");
    } else {
      // First try by plan_tier (like "starter", "pro", "enterprise")
      query = supabaseAdmin
        .from("plans")
        .select("*")
        .eq("plan_tier", planIdentifier.toLowerCase());
      console.log("else executed plan_tier");
    }

    console.log("query selected ", query);
    const { data, error } = await query.single();

    if (!data || error) {
      // Fallback: try by name (like "All-in-One Bundle")
      console.log("Fallback: searching by name");
      const fallbackQuery = supabaseAdmin
        .from("plans")
        .select("*")
        .eq("name", planIdentifier);
      const { data: fallbackData, error: fallbackError } =
        await fallbackQuery.single();

      if (fallbackError || !fallbackData) {
        throw new Error(`Plan not found: ${planIdentifier}`);
      }

      return fallbackData;
    }

    return data;
  } catch (error) {
    console.error("❌ Error fetching plan:", error);
    throw error;
  }
}

/**
 * Handles subscription creation with comprehensive error handling and rollback
 */
export async function processSubscriptionCreation({ userId, orderId, items }) {
  try {
    console.log(`🔄 Processing subscription creation for order ${orderId}`);

    console.log("got the items", items);

    // Parse items from order
    let parsedItems;
    if (typeof items === "string") {
      try {
        parsedItems = JSON.parse(items);
      } catch (err) {
        throw new Error("Failed to parse items string: " + err.message);
      }
    } else if (Array.isArray(items)) {
      parsedItems = items;
    } else if (typeof items === "object") {
      parsedItems = [items]; // wrap single object
    } else {
      throw new Error("Unsupported items format: " + typeof items);
    }

    console.log("parsed items", parsedItems);

    if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
      throw new Error("No valid items found in order");
    }

    const subscriptions = [];

    // Process each item (in case of multiple plans in one order)
    for (const item of parsedItems) {
      const { planId, planName, period = "month" } = item;

      if (!planId && !planName) {
        console.warn("⚠️ Skipping item without plan identifier:", item);
        continue;
      }

      // Get plan details
      console.log("planName selected ", planName);
      const plan = await getPlanByIdentifier(planName);

      console.log("plan selected ", plan);

      // Calculate duration in months
      let durationMonths = 1;
      if (period === "year" || period === "yearly") {
        durationMonths = 12;
      } else if (period === "quarter" || period === "quarterly") {
        durationMonths = 3;
      }

      // Create subscription
      const subscription = await createSubscriptionFromOrder({
        userId,
        orderId,
        planId: plan.id,
        durationMonths,
      });

      subscriptions.push(subscription);
    }

    if (subscriptions.length === 0) {
      throw new Error("No subscriptions were created");
    }

    console.log(
      `✅ Successfully created ${subscriptions.length} subscription(s)`
    );
    return subscriptions;
  } catch (error) {
    console.error("❌ Failed to process subscription creation:", error);

    // In case of error, you might want to mark the order as needing manual review
    try {
      await supabaseAdmin
        .from("orders")
        .update({
          status: "requires_manual_review",
          error_details: error.message,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);
    } catch (updateError) {
      console.error("❌ Failed to update order status:", updateError);
    }

    throw error;
  }
}
