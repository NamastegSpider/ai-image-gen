import supabaseAdmin from "#config/supabaseAdmin.js";

class UsageLimitService {
  /**
   * Check if user can perform a specific job type
   * @param {string} userId - User UUID
   * @param {string} jobType - Job type: 'analyze', 'variation', or 'remix'
   * @returns {Promise<Object>} Eligibility result with usage details
   */
  async checkJobEligibility(userId, jobType) {
    const startTime = Date.now();
    console.log(
      `[UsageLimit] Checking eligibility for user: ${userId}, jobType: ${jobType}`
    );

    try {
      // Validate input
      if (!userId || !jobType) {
        throw new Error("userId and jobType are required");
      }

      const validJobTypes = ["analyze", "variation", "remix"];
      if (!validJobTypes.includes(jobType)) {
        throw new Error(
          `Invalid job type. Must be one of: ${validJobTypes.join(", ")}`
        );
      }

      // Call the database function to check eligibility
      const { data, error } = await supabaseAdmin.rpc("can_user_perform_job", {
        p_user_id: userId,
        p_job_type: jobType,
      });

      if (error) {
        console.error(`[UsageLimit] Database error:`, error);
        throw new Error(`Failed to check job eligibility: ${error.message}`);
      }

      if (!data || data.length === 0) {
        console.error(
          `[UsageLimit] No data returned from can_user_perform_job`
        );
        throw new Error("No eligibility data returned");
      }

      const result = data[0];
      const duration = Date.now() - startTime;

      console.log(
        `[UsageLimit] Eligibility check completed in ${duration}ms:`,
        {
          userId,
          jobType,
          canPerform: result.can_perform,
          currentUsage: result.current_usage,
          limit: result.usage_limit,
          remaining: result.remaining,
          message: result.message,
        }
      );

      return {
        success: true,
        canPerform: result.can_perform,
        currentUsage: result.current_usage,
        limitValue: result.usage_limit,
        remaining: result.remaining,
        isUnlimited: result.usage_limit === -1,
        message: result.message, // Use the message from the database function
        checkDuration: duration,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(
        `[UsageLimit] Error checking eligibility (${duration}ms):`,
        error.message
      );

      return {
        success: false,
        canPerform: false,
        error: error.message,
        checkDuration: duration,
      };
    }
  }

  /**
   * Get current usage summary for a user (for dashboard display)
   * @param {string} userId - User UUID
   * @returns {Promise<Object>} Current usage across all job types
   */
  async getCurrentUsage(userId) {
    const startTime = Date.now();
    console.log(`[UsageLimit] Getting current usage for user: ${userId}`);

    try {
      const { data, error } = await supabaseAdmin
        .from("user_current_usage")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (error && error.code !== "PGRST116") {
        // PGRST116 = no rows returned
        console.error(`[UsageLimit] Error getting current usage:`, error);
        throw new Error(`Failed to get current usage: ${error.message}`);
      }

      const duration = Date.now() - startTime;

      if (!data) {
        console.log(
          `[UsageLimit] No usage record found for user ${userId} (${duration}ms)`
        );
        return {
          success: true,
          hasUsageRecord: false,
          message:
            "No active usage record found. Will be created on first job.",
          queryDuration: duration,
        };
      }

      console.log(`[UsageLimit] Current usage retrieved in ${duration}ms:`, {
        userId,
        planName: data.plan_name,
        analyzeUsage: `${data.analyze_jobs_used}/${data.analyze_limit}`,
        variationUsage: `${data.variation_jobs_used}/${data.variation_limit}`,
        remixUsage: `${data.remix_jobs_used}/${data.remix_limit}`,
      });

      return {
        success: true,
        hasUsageRecord: true,
        userId: data.user_id,
        periodStart: data.period_start,
        periodEnd: data.period_end,

        // Usage counters
        analyzeJobsUsed: data.analyze_jobs_used,
        variationJobsUsed: data.variation_jobs_used,
        remixJobsUsed: data.remix_jobs_used,

        // Limits (-1 means unlimited)
        analyzeLimit: data.analyze_limit,
        variationLimit: data.variation_limit,
        remixLimit: data.remix_limit,

        // Plan info
        planName: data.plan_name,
        planTier: data.plan_tier,
        subscriptionStatus: data.subscription_status,
        subscriptionExpires: data.subscription_expires,

        // Calculated fields
        analyzeRemaining:
          data.analyze_limit === -1
            ? -1
            : Math.max(0, data.analyze_limit - data.analyze_jobs_used),
        variationRemaining:
          data.variation_limit === -1
            ? -1
            : Math.max(0, data.variation_limit - data.variation_jobs_used),
        remixRemaining:
          data.remix_limit === -1
            ? -1
            : Math.max(0, data.remix_limit - data.remix_jobs_used),

        queryDuration: duration,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(
        `[UsageLimit] Error getting current usage (${duration}ms):`,
        error.message
      );

      return {
        success: false,
        error: error.message,
        queryDuration: duration,
      };
    }
  }

  /**
   * Manually increment usage counter (if needed outside of trigger)
   * NOTE: Normally not needed as the DB trigger handles this automatically
   * @param {string} userId - User UUID
   * @param {string} jobType - Job type: 'analyze', 'variation', or 'remix'
   * @returns {Promise<Object>} Increment result
   */
  async incrementUsage(userId, jobType) {
    const startTime = Date.now();
    console.log(
      `[UsageLimit] Manually incrementing usage for user: ${userId}, jobType: ${jobType}`
    );

    try {
      const { data, error } = await supabaseAdmin.rpc(
        "increment_usage_counter",
        {
          p_user_id: userId,
          p_job_type: jobType,
        }
      );

      if (error) {
        console.error(`[UsageLimit] Error incrementing usage:`, error);
        throw new Error(`Failed to increment usage: ${error.message}`);
      }

      const duration = Date.now() - startTime;
      const success = data === true;

      console.log(
        `[UsageLimit] Usage increment ${
          success ? "successful" : "failed"
        } in ${duration}ms`
      );

      return {
        success,
        message: success
          ? "Usage incremented successfully"
          : "Usage increment failed (likely limit exceeded)",
        incrementDuration: duration,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(
        `[UsageLimit] Error incrementing usage (${duration}ms):`,
        error.message
      );

      return {
        success: false,
        error: error.message,
        incrementDuration: duration,
      };
    }
  }

  /**
   * Enhanced job creation with automatic eligibility checking
   * @param {string} userId - User UUID
   * @param {string} jobType - Job type: 'analyze', 'variation', or 'remix'
   * @param {Object} jobData - Additional job data to insert
   * @returns {Promise<Object>} Job creation result
   */
  async createJobWithLimitCheck(userId, jobType, jobData = {}) {
    const startTime = Date.now();
    console.log(
      `[UsageLimit] Creating job with limit check - user: ${userId}, type: ${jobType}`
    );

    try {
      // Step 1: Check eligibility first
      const eligibilityCheck = await this.checkJobEligibility(userId, jobType);

      if (!eligibilityCheck.success) {
        return {
          success: false,
          step: "eligibility_check",
          error: eligibilityCheck.error,
          totalDuration: Date.now() - startTime,
        };
      }

      if (!eligibilityCheck.canPerform) {
        return {
          success: false,
          step: "limit_exceeded",
          message: eligibilityCheck.message,
          currentUsage: eligibilityCheck.currentUsage,
          limitValue: eligibilityCheck.limitValue,
          totalDuration: Date.now() - startTime,
        };
      }

      console.log(`[UsageLimit] Eligibility confirmed, creating job...`);

      // Step 2: Create the job (trigger will automatically increment usage)
      const { data: job, error: jobError } = await supabaseAdmin
        .from("jobs")
        .insert({
          user_id: userId,
          type: jobType,
          status: "queued",
          ...jobData,
        })
        .select()
        .single();

      if (jobError) {
        console.error(`[UsageLimit] Error creating job:`, jobError);
        throw new Error(`Failed to create job: ${jobError.message}`);
      }

      const duration = Date.now() - startTime;

      console.log(`[UsageLimit] Job created successfully in ${duration}ms:`, {
        jobId: job.id,
        userId,
        jobType,
        status: job.status,
      });

      return {
        success: true,
        job,
        eligibilityCheck,
        message: "Job created successfully and usage tracked automatically",
        totalDuration: duration,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(
        `[UsageLimit] Error in createJobWithLimitCheck (${duration}ms):`,
        error.message
      );

      return {
        success: false,
        step: "job_creation",
        error: error.message,
        totalDuration: duration,
      };
    }
  }

  /**
   * Get usage analytics for monitoring
   * @param {string} userId - User UUID (optional, for specific user)
   * @returns {Promise<Object>} Usage analytics
   */
  async getUsageAnalytics(userId = null) {
    console.log(
      `[UsageLimit] Getting usage analytics${
        userId ? ` for user: ${userId}` : " (all users)"
      }`
    );

    try {
      let query = supabaseAdmin.from("user_current_usage").select("*");

      if (userId) {
        query = query.eq("user_id", userId);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(`Failed to get usage analytics: ${error.message}`);
      }

      const analytics = {
        totalUsers: data.length,
        byPlanTier: {},
        highUsageUsers: data.filter((user) => {
          const analyzeUsage =
            user.analyze_limit > 0
              ? user.analyze_jobs_used / user.analyze_limit
              : 0;
          const variationUsage =
            user.variation_limit > 0
              ? user.variation_jobs_used / user.variation_limit
              : 0;
          const remixUsage =
            user.remix_limit > 0 ? user.remix_jobs_used / user.remix_limit : 0;

          return analyzeUsage > 0.8 || variationUsage > 0.8 || remixUsage > 0.8;
        }),
      };

      // Group by plan tier
      data.forEach((user) => {
        if (!analytics.byPlanTier[user.plan_tier]) {
          analytics.byPlanTier[user.plan_tier] = {
            count: 0,
            totalAnalyzeUsage: 0,
            totalVariationUsage: 0,
            totalRemixUsage: 0,
          };
        }

        analytics.byPlanTier[user.plan_tier].count++;
        analytics.byPlanTier[user.plan_tier].totalAnalyzeUsage +=
          user.analyze_jobs_used;
        analytics.byPlanTier[user.plan_tier].totalVariationUsage +=
          user.variation_jobs_used;
        analytics.byPlanTier[user.plan_tier].totalRemixUsage +=
          user.remix_jobs_used;
      });

      return {
        success: true,
        analytics,
        rawData: userId ? data[0] : data,
      };
    } catch (error) {
      console.error(
        `[UsageLimit] Error getting usage analytics:`,
        error.message
      );
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

// Export singleton instance
export default new UsageLimitService();
