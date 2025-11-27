import supabaseAdmin from "../../../config/supabaseAdmin.js";

/**
 * generateCompleteHistory
 * Fetch all jobs for a user within [from, to] (by jobs.created_at range),
 * include input assets (primary/secondary) and outputs from:
 *   - ecom_insights (for analyze)
 *   - variations_output (for variation)
 *   - remix_outputs (for remix)
 * Returns an array of job grouped entries sorted by job.created_at desc.
 *
 * @param {string} userId
 * @param {string} to - ISO date string (YYYY-MM-DD or full ISO)
 * @param {string} from - ISO date string (YYYY-MM-DD or full ISO)
 */
export async function generateCompleteHistory(userId, to, from) {
  // Basic input validation
  if (!userId || typeof userId !== "string") {
    throw new Error("generateCompleteHistory: userId is required");
  }

  // Normalize date range to full ISO timestamps if only date provided
  const toTs = normalizeEndOfDay(to);
  const fromTs = normalizeStartOfDay(from);

  // 1) Get all jobs for user in date range
  const { data: jobs, error: jobsErr } = await supabaseAdmin
    .from("jobs")
    .select(
      "id, user_id, type, status, primary_asset_id, secondary_asset_id, params, provider, provider_run_id, queued_at, started_at, completed_at, created_at"
    )
    .eq("user_id", userId)
    .gte("created_at", fromTs)
    .lte("created_at", toTs)
    .order("created_at", { ascending: false });

  if (jobsErr) throw jobsErr;
  if (!jobs || jobs.length === 0) return [];

  const jobIds = jobs.map((j) => j.id);

  // 2) Collect input asset IDs
  const assetIds = new Set();
  for (const j of jobs) {
    if (j.primary_asset_id) assetIds.add(j.primary_asset_id);
    if (j.secondary_asset_id) assetIds.add(j.secondary_asset_id);
  }

  // 3) Fetch input assets
  let assetsMap = new Map();
  if (assetIds.size > 0) {
    const { data: assets, error: assetsErr } = await supabaseAdmin
      .from("assets")
      .select(
        "id, user_id, kind, parent_asset_id, storage_path, mime_type, width, height, bytes, sha256, meta, created_at"
      )
      .in("id", Array.from(assetIds));
    if (assetsErr) throw assetsErr;
    assetsMap = new Map(assets.map((a) => [a.id, a]));
  }

  // 4) Fetch outputs from each table scoped by job_ids
  const [insightsRes, variationsRes, remixRes] = await Promise.all([
    supabaseAdmin
      .from("ecom_insights")
      .select(
        "id, user_id, job_id, asset_id, title, category, brand, color, material, size, attributes, price_suggestion_cents, confidence, raw, created_at"
      )
      .in("job_id", jobIds)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("variations_output")
      .select(
        "id, job_id, user_id, output1, output2, output3, output4, output5, meta, created_at, updated_at"
      )
      .in("job_id", jobIds)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("remix_outputs")
      .select(
        "id, user_id, job_id, type, asset_id, text_output, json_output, created_at"
      )
      .in("job_id", jobIds)
      .order("created_at", { ascending: false }),
  ]);

  if (insightsRes.error) throw insightsRes.error;
  if (variationsRes.error) throw variationsRes.error;
  if (remixRes.error) throw remixRes.error;

  const insightsByJob = groupByJobId(insightsRes.data || []);
  const variationsByJob = groupByJobId(variationsRes.data || []);
  const remixByJob = groupByJobId(remixRes.data || []);

  // 5) Build unified response per job
  const results = jobs.map((job) => {
    const inputs = buildInputs(job, assetsMap);
    const outputs = buildOutputs(
      job,
      insightsByJob,
      variationsByJob,
      remixByJob
    );

    return {
      job_id: job.id,
      user_id: job.user_id,
      type: job.type, // analyze | variation | remix
      status: job.status,
      provider: job.provider,
      provider_run_id: job.provider_run_id,
      params: job.params,
      timestamps: {
        queued_at: job.queued_at,
        started_at: job.started_at,
        completed_at: job.completed_at,
        created_at: job.created_at,
      },
      inputs,
      outputs,
    };
  });

  return results;
}

export async function generateRemixHistory(userId, to, from) {
  // Validate
  if (!userId || typeof userId !== "string") {
    throw new Error("generateRemixHistory: userId is required");
  }

  // Dates
  const toTs = normalizeEndOfDay(to);
  const fromTs = normalizeStartOfDay(from);

  // Jobs for this type
  const { data: jobs, error: jobsErr } = await supabaseAdmin
    .from("jobs")
    .select(
      "id, user_id, type, status, primary_asset_id, secondary_asset_id, params, provider, provider_run_id, queued_at, started_at, completed_at, created_at"
    )
    .eq("user_id", userId)
    .eq("type", "remix")
    .gte("created_at", fromTs)
    .lte("created_at", toTs)
    .order("created_at", { ascending: false });
  if (jobsErr) throw jobsErr;
  if (!jobs || jobs.length === 0) return [];

  const jobIds = jobs.map((j) => j.id);

  // Outputs (remix only) - fetch first to know output asset_ids
  const { data: remixRows, error: remixErr } = await supabaseAdmin
    .from("remix_outputs")
    .select(
      "id, user_id, job_id, type, asset_id, text_output, json_output, created_at"
    )
    .in("job_id", jobIds)
    .order("created_at", { ascending: false });
  if (remixErr) throw remixErr;

  // Inputs and output asset ids
  const assetIds = new Set();
  for (const j of jobs) {
    if (j.primary_asset_id) assetIds.add(j.primary_asset_id);
    if (j.secondary_asset_id) assetIds.add(j.secondary_asset_id);
  }
  for (const r of remixRows || []) {
    if (r.asset_id) assetIds.add(r.asset_id);
  }

  // Fetch all referenced assets (inputs + outputs)
  let assetsMap = new Map();
  if (assetIds.size > 0) {
    const { data: assets, error: assetsErr } = await supabaseAdmin
      .from("assets")
      .select(
        "id, user_id, kind, parent_asset_id, storage_path, mime_type, width, height, bytes, sha256, meta, created_at"
      )
      .in("id", Array.from(assetIds));
    if (assetsErr) throw assetsErr;
    assetsMap = new Map(assets.map((a) => [a.id, a]));
  }

  const remixByJob = groupByJobId(remixRows || []);

  // Build
  return jobs.map((job) => {
    const inputs = buildInputs(job, assetsMap);
    const rawRemix = remixByJob.get(job.id) || [];
    // Attach asset_storage_path to each remix output (if available)
    const outputs = {
      remix: rawRemix.map((r) => ({
        ...r,
        asset_storage_path: r.asset_id
          ? assetsMap.get(r.asset_id)?.storage_path || null
          : null,
      })),
    };
    return {
      job_id: job.id,
      user_id: job.user_id,
      type: job.type,
      status: job.status,
      provider: job.provider,
      provider_run_id: job.provider_run_id,
      params: job.params,
      timestamps: {
        queued_at: job.queued_at,
        started_at: job.started_at,
        completed_at: job.completed_at,
        created_at: job.created_at,
      },
      inputs,
      outputs,
    };
  });
}

export async function generateVariationHistory(userId, to, from) {
  // Validate
  if (!userId || typeof userId !== "string") {
    throw new Error("generateVariationHistory: userId is required");
  }

  // Dates
  const toTs = normalizeEndOfDay(to);
  const fromTs = normalizeStartOfDay(from);

  // Jobs for this type
  const { data: jobs, error: jobsErr } = await supabaseAdmin
    .from("jobs")
    .select(
      "id, user_id, type, status, primary_asset_id, secondary_asset_id, params, provider, provider_run_id, queued_at, started_at, completed_at, created_at"
    )
    .eq("user_id", userId)
    .eq("type", "variation")
    .gte("created_at", fromTs)
    .lte("created_at", toTs)
    .order("created_at", { ascending: false });
  if (jobsErr) throw jobsErr;
  if (!jobs || jobs.length === 0) return [];

  const jobIds = jobs.map((j) => j.id);

  // Inputs
  const assetIds = new Set();
  for (const j of jobs) {
    if (j.primary_asset_id) assetIds.add(j.primary_asset_id);
    if (j.secondary_asset_id) assetIds.add(j.secondary_asset_id);
  }
  let assetsMap = new Map();
  if (assetIds.size > 0) {
    const { data: assets, error: assetsErr } = await supabaseAdmin
      .from("assets")
      .select(
        "id, user_id, kind, parent_asset_id, storage_path, mime_type, width, height, bytes, sha256, meta, created_at"
      )
      .in("id", Array.from(assetIds));
    if (assetsErr) throw assetsErr;
    assetsMap = new Map(assets.map((a) => [a.id, a]));
  }

  // Outputs (variation only)
  const { data: variationRows, error: variationErr } = await supabaseAdmin
    .from("variations_output")
    .select(
      "id, job_id, user_id, output1, output2, output3, output4, output5, meta, created_at, updated_at"
    )
    .in("job_id", jobIds)
    .order("created_at", { ascending: false });
  if (variationErr) throw variationErr;
  const variationsByJob = groupByJobId(variationRows || []);

  // Build
  return jobs.map((job) => {
    const inputs = buildInputs(job, assetsMap);
    const outputs = { variation: variationsByJob.get(job.id) || [] };
    return {
      job_id: job.id,
      user_id: job.user_id,
      type: job.type,
      status: job.status,
      provider: job.provider,
      provider_run_id: job.provider_run_id,
      params: job.params,
      timestamps: {
        queued_at: job.queued_at,
        started_at: job.started_at,
        completed_at: job.completed_at,
        created_at: job.created_at,
      },
      inputs,
      outputs,
    };
  });
}

export async function generateAnalyzeHistory(userId, to, from) {
  // Validate
  if (!userId || typeof userId !== "string") {
    throw new Error("generateAnalyzeHistory: userId is required");
  }

  // Dates
  const toTs = normalizeEndOfDay(to);
  const fromTs = normalizeStartOfDay(from);

  // Jobs for this type
  const { data: jobs, error: jobsErr } = await supabaseAdmin
    .from("jobs")
    .select(
      "id, user_id, type, status, primary_asset_id, secondary_asset_id, params, provider, provider_run_id, queued_at, started_at, completed_at, created_at"
    )
    .eq("user_id", userId)
    .eq("type", "analyze")
    .gte("created_at", fromTs)
    .lte("created_at", toTs)
    .order("created_at", { ascending: false });
  if (jobsErr) throw jobsErr;
  if (!jobs || jobs.length === 0) return [];

  const jobIds = jobs.map((j) => j.id);

  // Inputs
  const assetIds = new Set();
  for (const j of jobs) {
    if (j.primary_asset_id) assetIds.add(j.primary_asset_id);
    if (j.secondary_asset_id) assetIds.add(j.secondary_asset_id);
  }
  let assetsMap = new Map();
  if (assetIds.size > 0) {
    const { data: assets, error: assetsErr } = await supabaseAdmin
      .from("assets")
      .select(
        "id, user_id, kind, parent_asset_id, storage_path, mime_type, width, height, bytes, sha256, meta, created_at"
      )
      .in("id", Array.from(assetIds));
    if (assetsErr) throw assetsErr;
    assetsMap = new Map(assets.map((a) => [a.id, a]));
  }

  // Outputs (analyze only)
  const { data: insightsRows, error: insightsErr } = await supabaseAdmin
    .from("ecom_insights")
    .select(
      "id, user_id, job_id, asset_id, title, category, brand, color, material, size, attributes, price_suggestion_cents, confidence, raw, created_at"
    )
    .in("job_id", jobIds)
    .order("created_at", { ascending: false });
  if (insightsErr) throw insightsErr;
  const insightsByJob = groupByJobId(insightsRows || []);

  // Build
  return jobs.map((job) => {
    const inputs = buildInputs(job, assetsMap);
    const outputs = { analyze: insightsByJob.get(job.id) || [] };
    return {
      job_id: job.id,
      user_id: job.user_id,
      type: job.type,
      status: job.status,
      provider: job.provider,
      provider_run_id: job.provider_run_id,
      params: job.params,
      timestamps: {
        queued_at: job.queued_at,
        started_at: job.started_at,
        completed_at: job.completed_at,
        created_at: job.created_at,
      },
      inputs,
      outputs,
    };
  });
}

// ---- Helpers ----
function normalizeStartOfDay(value) {
  if (!value) return new Date(0).toISOString();
  // if value is YYYY-MM-DD, return start of that day in ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`).toISOString();
  }
  // else trust it as ISO
  try {
    return new Date(value).toISOString();
  } catch {
    return new Date(0).toISOString();
  }
}

function normalizeEndOfDay(value) {
  if (!value) return new Date().toISOString();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T23:59:59.999Z`).toISOString();
  }
  try {
    return new Date(value).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function groupByJobId(rows) {
  const map = new Map();
  for (const r of rows) {
    const arr = map.get(r.job_id) || [];
    arr.push(r);
    map.set(r.job_id, arr);
  }
  return map;
}

function buildInputs(job, assetsMap) {
  const primary = job.primary_asset_id
    ? assetsMap.get(job.primary_asset_id)
    : null;
  const secondary = job.secondary_asset_id
    ? assetsMap.get(job.secondary_asset_id)
    : null;
  return {
    primary_asset: primary || null,
    secondary_asset: secondary || null,
  };
}

function buildOutputs(job, insightsByJob, variationsByJob, remixByJob) {
  switch (String(job.type).toLowerCase()) {
    case "analyze": {
      return { analyze: insightsByJob.get(job.id) || [] };
    }
    case "variation": {
      return { variation: variationsByJob.get(job.id) || [] };
    }
    case "remix": {
      return { remix: remixByJob.get(job.id) || [] };
    }
    default: {
      // Unknown type – return whatever is present
      return {
        analyze: insightsByJob.get(job.id) || [],
        variation: variationsByJob.get(job.id) || [],
        remix: remixByJob.get(job.id) || [],
      };
    }
  }
}
