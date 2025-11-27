// services/db.service.js
import supabaseAdmin from "#config/supabaseAdmin.js";

export const db = {
  async insertAssets(assets) {
    try {
      const { data, error } = await supabaseAdmin
        .from("assets")
        .insert(assets)
        .select("id");

      if (error) throw error;
      return data.map((a) => a.id);
    } catch (err) {
      console.error("❌ Failed to insert assets:", err);
      return []; // return empty but don’t break
    }
  },

  async insertJob(job) {
    try {
      const { data, error } = await supabaseAdmin
        .from("jobs")
        .insert(job)
        .select("id")
        .single();

      if (error) throw error;
      return data.id;
    } catch (err) {
      console.error("❌ Failed to insert job:", err);
      return null;
    }
  },

  async insertRemixOutput(remixOutput) {
    try {
      const { error } = await supabaseAdmin
        .from("remix_outputs")
        .insert(remixOutput);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error("❌ Failed to insert remix_output:", err);
      return false;
    }
  },

  async insertVariationOutput(variationOutput) {
    try {
      const { data, error } = await supabaseAdmin
        .from("variations_output")
        .insert(variationOutput)
        .select("id")
        .single();

      if (error) throw error;
      return data.id;
    } catch (err) {
      console.error("❌ Failed to insert variations_output:", err);
      return null;
    }
  },

  async insertUsage(usage) {
    try {
      const { error } = await supabaseAdmin
        .from("usage_ledger")
        .insert(usage);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error("❌ Failed to insert usage:", err);
      return false;
    }
  },

  // Fetch an existing asset by storage_path or create it. Returns the asset id or null on failure
  async getOrCreateAsset(asset) {
    try {
      // 1) Try to find existing by unique storage_path
      const { data: existing, error: selectErr } = await supabaseAdmin
        .from("assets")
        .select("id")
        .eq("storage_path", asset.storage_path)
        .maybeSingle();

      if (selectErr) throw selectErr;
      if (existing?.id) return existing.id;

      // 2) Not found, insert
      const { data, error } = await supabaseAdmin
        .from("assets")
        .insert(asset)
        .select("id")
        .single();

      if (error) {
        // If duplicate due to race, re-select
        if (error.code === "23505") {
          const { data: again, error: reSelErr } = await supabaseAdmin
            .from("assets")
            .select("id")
            .eq("storage_path", asset.storage_path)
            .maybeSingle();
          if (reSelErr) throw reSelErr;
          return again?.id ?? null;
        }
        throw error;
      }

      return data.id;
    } catch (err) {
      console.error("❌ getOrCreateAsset failed:", err);
      return null;
    }
  },
};
