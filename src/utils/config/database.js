import { createClient } from "@supabase/supabase-js";
import { logger } from "../utils/logger.js";

let supabaseClient = null;

/**
 * Connect to Supabase database
 * @returns {Promise<Object>} Supabase client instance
 */
export const connectDatabase = async () => {
  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      logger.warn(
        "⚠️ Supabase configuration not found, skipping database connection"
      );
      return null;
    }

    supabaseClient = createClient(supabaseUrl, supabaseKey);

    // Test the connection
    const { data, error } = await supabaseClient
      .from("_test_connection")
      .select("*")
      .limit(1);

    if (error && error.code !== "PGRST116") {
      // PGRST116 is "relation does not exist" which is expected
      throw error;
    }

    logger.info("✅ Supabase database connected successfully");
    return supabaseClient;
  } catch (error) {
    logger.error("❌ Failed to connect to Supabase database:", error);
    throw error;
  }
};

/**
 * Get Supabase client instance
 * @returns {Object|null} Supabase client instance
 */
export const getSupabaseClient = () => {
  return supabaseClient;
};

/**
 * Disconnect from database
 */
export const disconnectDatabase = async () => {
  try {
    if (supabaseClient) {
      // Supabase client doesn't have a disconnect method, but we can clear the reference
      supabaseClient = null;
      logger.info("✅ Database connection closed");
    }
  } catch (error) {
    logger.error("❌ Error closing database connection:", error);
  }
};
