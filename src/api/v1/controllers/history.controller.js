import { HistoryRepository } from "../repositories/modelRepository.js";

// CSV generator tailored for our history schema
function toCsv(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";

  // Fixed headers for clarity across types
  const headers = [
    "job_id",
    "user_id",
    "type",
    "status",
    "provider",
    "provider_run_id",
    "params.model",
    "timestamps.queued_at",
    "timestamps.started_at",
    "timestamps.completed_at",
    "timestamps.created_at",
    "inputs.primary_asset.id",
    "inputs.primary_asset.storage_path",
    "inputs.primary_asset.mime_type",
    "inputs.primary_asset.width",
    "inputs.primary_asset.height",
    "inputs.primary_asset.bytes",
    // Variation outputs (up to 5)
    "outputs.variation.output1",
    "outputs.variation.output2",
    "outputs.variation.output3",
    "outputs.variation.output4",
    "outputs.variation.output5",
  ];

  const lines = [headers.join(",")];

  for (const row of rows) {
    const paramsModel = row?.params?.model ?? "";
    const ts = row?.timestamps || {};
    const p = row?.inputs?.primary_asset || {};

    // Merge all variation rows for this job and take the first non-empty for each output slot
    const variationRows = Array.isArray(row?.outputs?.variation)
      ? row.outputs.variation
      : [];
    const mergedVariation = { output1: "", output2: "", output3: "", output4: "", output5: "" };
    for (const v of variationRows) {
      for (const key of ["output1", "output2", "output3", "output4", "output5"]) {
        if (!mergedVariation[key] && v && v[key]) {
          mergedVariation[key] = v[key];
        }
      }
    }

    const values = [
      row?.job_id ?? "",
      row?.user_id ?? "",
      row?.type ?? "",
      row?.status ?? "",
      row?.provider ?? "",
      row?.provider_run_id ?? "",
      paramsModel,
      ts?.queued_at ?? "",
      ts?.started_at ?? "",
      ts?.completed_at ?? "",
      ts?.created_at ?? "",
      p?.id ?? "",
      p?.storage_path ?? "",
      p?.mime_type ?? "",
      p?.width ?? "",
      p?.height ?? "",
      p?.bytes ?? "",
      mergedVariation.output1 ?? "",
      mergedVariation.output2 ?? "",
      mergedVariation.output3 ?? "",
      mergedVariation.output4 ?? "",
      mergedVariation.output5 ?? "",
    ].map(csvEscape);

    lines.push(values.join(","));
  }

  return lines.join("\n");
}

function flatten(obj, prefix = "", out = {}) {
  if (obj === null || obj === undefined) {
    out[prefix || "value"] = obj;
    return out;
  }
  if (typeof obj !== "object") {
    out[prefix || "value"] = obj;
    return out;
  }
  if (Array.isArray(obj)) {
    out[prefix || "value"] = JSON.stringify(obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
  }
  return out;
}

function csvEscape(value) {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const unifiedHistoryController = async (req, res) => {
  try {
    const { userId, type, exportToCsv } = req.validated || req.query || {};
    let { to, from } = req.query || {};

    const historyService = HistoryRepository[type];
    if (!historyService) {
      return res.status(400).json({ success: false, error: "Invalid history type" });
    }

    if (!to || !from) {
      const today = new Date();
      const lastMonth = new Date();
      lastMonth.setMonth(today.getMonth() - 1);
      from = lastMonth.toISOString().split("T")[0];
      to = today.toISOString().split("T")[0];
    }

    const history = await historyService(userId, to, from);

    if (exportToCsv) {
      const csv = toCsv(history);
      // Add BOM for Excel compatibility and set headers for download
      res.set({
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="history_${type || "all"}_${Date.now()}.csv"`,
      });
      return res.status(200).send(`\uFEFF${csv}`);
    }

    return res.json({ success: true, data: history });
  } catch (error) {
    console.error("❌ unifiedHistoryController error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};
