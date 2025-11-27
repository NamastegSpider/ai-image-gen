import { logger } from "./logger.js";
import crypto from "crypto";
import { getS3Client, awsConfig, getPublicUrlForKey } from "#config/aws.js";
import {
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

function isS3Url(url) {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    const host = u.hostname;
    // Virtual-hosted–style or custom public base
    const isBucketHost = host.startsWith(`${awsConfig.bucket}.s3`);
    const isCustomBase = awsConfig.publicBaseUrl
      ? url.startsWith(awsConfig.publicBaseUrl.replace(/\/$/, ""))
      : false;
    return isBucketHost || isCustomBase;
  } catch (_) {
    return false;
  }
}

function extractKeyFromUrl(url) {
  try {
    const u = new URL(url);
    // If using custom base
    if (awsConfig.publicBaseUrl && url.startsWith(awsConfig.publicBaseUrl.replace(/\/$/, ""))) {
      const base = awsConfig.publicBaseUrl.replace(/\/$/, "");
      return decodeURIComponent(url.substring(base.length + 1));
    }
    // Expect /<key> after host
    return decodeURIComponent(u.pathname.replace(/^\//, ""));
  } catch (err) {
    logger.warn(`extractKeyFromUrl failed: ${err?.message || err}`);
    return null;
  }
}

function parseDataUrl(input) {
  if (typeof input !== "string") return null;
  // Accept full data URL or shorthand like "image/png;base64,XXXX"
  const str = input.trim();
  const hasPrefix = str.startsWith("data:");
  const candidate = hasPrefix ? str : `data:${str}`;
  const match = candidate.match(/^data:([^;,]+);base64,(.*)$/i);
  if (!match) return null;
  const contentType = match[1];
  const base64 = match[2];
  try {
    const buffer = Buffer.from(base64, "base64");
    return { buffer, contentType };
  } catch (err) {
    throw new Error("Invalid base64 in data URL");
  }
}

function buildKey(filename, { prefix = "clothing-uploads", category = "general" } = {}) {
  const safeName = (filename || "image").replace(/[^a-zA-Z0-9._-]/g, "_");
  const ts = Date.now();
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}/${category}/${ts}_${rand}_${safeName}`;
}

function getExtFrom({ contentType, filename }) {
  if (contentType && contentType.includes("/")) {
    const ext = contentType.split("/")[1].toLowerCase();
    if (ext) return ext === "jpeg" ? "jpg" : ext;
  }
  if (filename && filename.includes(".")) {
    const ext = filename.split(".").pop().toLowerCase();
    return ext;
  }
  return "bin";
}

function keyFromHash(hash, { prefix = "clothing-uploads", category = "general", ext = "bin" } = {}) {
  const safeExt = (ext || "bin").replace(/[^a-z0-9]/gi, "");
  return `${prefix}/${category}/${hash}.${safeExt}`;
}

function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export async function headObjectExists(key, client = getS3Client()) {
  if (!key) return false;
  try {
    await client.send(new HeadObjectCommand({ Bucket: awsConfig.bucket, Key: key }));
    return true;
  } catch (err) {
    const code = err?.name || err?.Code;
    if (code === "NotFound" || code === "NoSuchKey") return false;
    // For other errors (e.g., AccessDenied), log and still return false to avoid breaking flows
    logger.warn(`HeadObject error for ${key}: ${code} ${err?.message || ""}`);
    return false;
  }
}

export async function uploadBufferToS3(buffer, {
  filename = "image.png",
  contentType = "application/octet-stream",
  prefix = "clothing-uploads",
  category = "general",
  metadata = {},
  cacheControl = "public, max-age=31536000",
  key, // optional explicit key to upload to (used for dedupe)
} = {}) {
  if (!Buffer.isBuffer(buffer)) {
    throw new Error("uploadBufferToS3: buffer must be a Node Buffer");
  }
  const client = getS3Client();
  const Key = key || buildKey(filename, { prefix, category });

  const meta = {};
  for (const [k, v] of Object.entries(metadata || {})) {
    if (v === undefined || v === null) continue;
    meta[String(k).toLowerCase()] = String(v);
  }

  const baseParams = {
    Bucket: awsConfig.bucket,
    Key,
    Body: buffer,
    ContentType: contentType,
    CacheControl: cacheControl,
    Metadata: meta,
  };

  // Attempt upload, optionally with ACL if enabled
  const tryWithParams = async (params, note = "") => {
    try {
      await client.send(new PutObjectCommand(params));
      const url = getPublicUrlForKey(Key);
      logger.info(`✅ Uploaded to S3${note ? ` (${note})` : ""}: ${url}`);
      return { url, key: Key, bucket: awsConfig.bucket };
    } catch (err) {
      const code = err?.name || err?.Code || "UploadError";
      // If the bucket has Object Ownership = Bucket owner enforced, ACLs are disabled
      const aclNotSupported =
        code === "AccessControlListNotSupported" ||
        /ACLs? are not supported/i.test(err?.message || "") ||
        /InvalidRequest/.test(code) && /ACL/.test(err?.message || "");
      if (aclNotSupported && params.ACL) {
        logger.warn("⚠️ Bucket does not support ACLs. Retrying upload without ACL...");
        const { ACL, ...withoutAcl } = params;
        return tryWithParams(withoutAcl, "no-ACL retry");
      }
      logger.error(`❌ S3 upload failed (${code}): ${err?.message || err}`);
      throw new Error(`S3 upload failed (${code}): ${err?.message || err}`);
    }
  };

  // Respect env flag; default is currently true in awsConfig
  const params = { ...baseParams };
  if (awsConfig.usePublicReadACL) params.ACL = "public-read";

  return tryWithParams(params, awsConfig.usePublicReadACL ? "with-ACL" : "");
}

export async function uploadDataUrlToS3(dataUrl, options = {}) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) throw new Error("Invalid data URL format. Expect data:<mime>;base64,<data>");
  const { buffer, contentType } = parsed;
  // Infer filename extension from mime
  const ext = contentType.split("/")[1] || "bin";
  const filename = options.filename || `image.${ext}`;
  return uploadBufferToS3(buffer, { ...options, filename, contentType });
}

export async function deleteFromS3(key) {
  if (!key) throw new Error("deleteFromS3: key is required");
  const client = getS3Client();
  try {
    await client.send(new DeleteObjectCommand({ Bucket: awsConfig.bucket, Key: key }));
    logger.info(`🗑️ Deleted from S3: ${key}`);
    return true;
  } catch (err) {
    const code = err?.name || err?.Code || "DeleteError";
    logger.error(`❌ S3 delete failed (${code}): ${err?.message || err}`);
    throw new Error(`S3 delete failed (${code}): ${err?.message || err}`);
  }
}


export async function uploadUrlToS3(url, {
  filename = "image.png",
  prefix = "ai-studio",
  category = "outputs",
  contentType,
} = {}) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch URL: ${url}, status ${res.status}`);

    const buffer = Buffer.from(await res.arrayBuffer());
    const ct = contentType || res.headers.get("content-type") || "application/octet-stream";

    const { url: uploadedUrl } = await uploadBufferToS3(buffer, {
      filename,
      prefix,
      category,
      contentType: ct,
    });

    return uploadedUrl;
  } catch (err) {
    console.error("❌ uploadUrlToS3 failed:", err);
    throw err;
  }
}

/**
 * Ensure an input is available on S3 and return its URL.
 * - If input is an S3 URL and object exists -> return the URL
 * - If input is a data URL (data:<mime>;base64,...) -> upload and return URL
 * - If input is a Buffer -> upload and return URL
 * - If input is raw base64 string -> upload and return URL (requires contentType in options)
 */
export async function ensureImage(input, options = {}) {
  // 1) If S3 URL and exists
  if (typeof input === "string" && isS3Url(input)) {
    const key = extractKeyFromUrl(input);
    if (key && (await headObjectExists(key))) {
      return { url: input, key };
    }
    logger.warn("S3 URL provided but object not found; will attempt to process as new upload.");
  }

  // 2) Data URL
  if (typeof input === "string" && input.includes(";base64,")) {
    const parsed = parseDataUrl(input);
    if (!parsed) throw new Error("Invalid data URL format. Expect data:<mime>;base64,<data>");
    const { buffer, contentType } = parsed;
    const ext = getExtFrom({ contentType, filename: options.filename });
    const hash = sha256Hex(buffer);
    const key = keyFromHash(hash, { prefix: options.prefix, category: options.category, ext });
    if (await headObjectExists(key)) {
      return { url: getPublicUrlForKey(key), key };
    }
    const filename = options.filename || `image.${ext}`;
    return uploadBufferToS3(buffer, { ...options, filename, contentType, key });
  }

  // 3) Buffer
  if (Buffer.isBuffer(input)) {
    const contentType = options.contentType || "application/octet-stream";
    const ext = getExtFrom({ contentType, filename: options.filename });
    const hash = sha256Hex(input);
    const key = keyFromHash(hash, { prefix: options.prefix, category: options.category, ext });
    if (await headObjectExists(key)) {
      return { url: getPublicUrlForKey(key), key };
    }
    const filename = options.filename || `image.${ext}`;
    return uploadBufferToS3(input, { ...options, filename, contentType, key });
  }

  // 4) Raw base64
  if (typeof input === "string") {
    // treat as raw base64; require contentType
    const { contentType, filename = "image.bin" } = options;
    if (!contentType) throw new Error("ensureImage: contentType required for base64 string input");
    try {
      const buffer = Buffer.from(input, "base64");
      const ext = getExtFrom({ contentType, filename });
      const hash = sha256Hex(buffer);
      const key = keyFromHash(hash, { prefix: options.prefix, category: options.category, ext });
      if (await headObjectExists(key)) {
        return { url: getPublicUrlForKey(key), key };
      }
      return uploadBufferToS3(buffer, { ...options, filename, contentType, key });
    } catch (err) {
      throw new Error("ensureImage: invalid base64 string");
    }
  }

  throw new Error("ensureImage: unsupported input type");
}

export default {
  isS3Url,
  ensureImage,
  uploadBufferToS3,
  uploadDataUrlToS3,
  headObjectExists,
  deleteFromS3,
  uploadUrlToS3
};
