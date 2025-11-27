import * as ecomInsightsService from "#services/ecomInsights.service.js";
import usageLimitService from "#services/usageLimit.service.js";
import { ApiResponse } from "#utils/apiResponse.js";

export const extractText = async (req, res) => {
  try {
    const { url, userId, languageCode } = req.body;

    const eligibility = await usageLimitService.checkJobEligibility(
      userId,
      "analyze"
    );
    if (!eligibility.canPerform) {
      return res.status(403).json({
        success: false,
        error: eligibility.error,
        message:
          "Either You have exceeded your free plan usage limits or Your Subscription is expired",
      });
    }

    console.log(
      "*************************************************eligibility",
      eligibility
    );

    const results = await ecomInsightsService.processImages(
      url,
      userId,
      languageCode
    );

    try {
      const incrementUsage = await usageLimitService.incrementUsage(
        userId,
        "analyze"
      );
      console.log("incrementUsage", incrementUsage);
    } catch (error) {
      console.error("❌ Failed to increment usage counter:", error);
    }

    return res.status(200).json({ success: true, results });
  } catch (error) {
    console.error("❌ ExtractText error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};
