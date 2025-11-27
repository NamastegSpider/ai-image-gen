// AWS S3 config and helpers
import { S3Client, HeadBucketCommand } from "@aws-sdk/client-s3";

// Central AWS config (read once)
export const awsConfig = {
  region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "ap-south-1",
  bucket: process.env.AWS_S3_BUCKET || process.env.AWS_S3_BUCKET_NAME || "mplmladezicoder",
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  // Optional: if you front S3 with CloudFront or custom domain
  publicBaseUrl: process.env.AWS_S3_PUBLIC_BASE_URL || null,
  // If true (default), attempts to set ACL public-read on upload
  usePublicReadACL: (process.env.AWS_S3_USE_PUBLIC_READ ?? "true").toLowerCase() !== "false",
};

export function getS3Client() {
  if (!awsConfig.accessKeyId || !awsConfig.secretAccessKey) {
    throw new Error("Missing AWS credentials. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.");
  }
  return new S3Client({
    region: awsConfig.region,
    credentials: {
      accessKeyId: awsConfig.accessKeyId,
      secretAccessKey: awsConfig.secretAccessKey,
    },
    maxAttempts: 3,
  });
}

export function getPublicUrlForKey(key) {
  if (!key) return null;
  if (awsConfig.publicBaseUrl) {
    const base = awsConfig.publicBaseUrl.replace(/\/$/, "");
    return `${base}/${key}`;
  }
  // us-east-1 can omit region in hostname, but including works for most regions
  const regionPart = awsConfig.region === "us-east-1" ? "" : `.${awsConfig.region}`;
  return `https://${awsConfig.bucket}.s3${regionPart}.amazonaws.com/${key}`;
}

export async function assertBucketAccessible(client = getS3Client()) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: awsConfig.bucket }));
    return true;
  } catch (err) {
    const code = err?.name || err?.Code || "UnknownError";
    const msg = err?.message || String(err);
    throw new Error(`S3 bucket not accessible (${code}): ${msg}`);
  }
}
