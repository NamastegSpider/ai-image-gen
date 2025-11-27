import { db } from "./db.service.js";
import { v4 as uuidv4 } from "uuid";
import { uploadUrlToS3 } from "#utils/s3Upload.js";

export async function persistRemixJob({
  userId,
  prompt,
  images,
  face_image_path,
  replicateUrl,
  provider,
  providerRunId,
}) {
  // 1) Upload generated asset to S3 (blocking, must succeed)
  let generatedS3Url;
  try {
    generatedS3Url = await uploadUrlToS3(
      replicateUrl,
      `ai-studio/${userId}/outputs/${uuidv4()}.png`
    );
  } catch (err) {
    console.error("❌ Upload to S3 failed:", err);
    throw new Error("Failed to upload generated asset to S3"); // hard fail
  }

  // 2) Build asset rows
  const assetInserts = [];
  // if (images?.[0]) {
  //   assetInserts.push({
  //     id: uuidv4(),
  //     user_id: userId,
  //     kind: "source",
  //     storage_path: images[0],
  //     mime_type: "image/png",
  //   });
  // }
  if (images?.[0]) {
    const assetId = await db.getOrCreateAsset({
      user_id: userId,
      kind: "source",
      storage_path: images[0],
      mime_type: "image/png",
    });
    if (assetId) assetInserts.push(assetId);
  }


  if (face_image_path) {
    const assetId = await db.getOrCreateAsset({
      user_id: userId,
      kind: "source",
      storage_path: face_image_path,
      mime_type: "image/png",
    });
    if (assetId) assetInserts.push(assetId);
  }

  const generatedAssetId = await db.getOrCreateAsset({
    id: uuidv4(),
    user_id: userId,
    kind: "generated",
    storage_path: generatedS3Url,
    mime_type: "image/png",
  });

  if (!generatedAssetId) {
    console.error("❌ Failed to create generated asset");
    throw new Error("Failed to create generated asset");
  }

  const [primaryAssetId, secondaryAssetId] = assetInserts;

  // 4) Create job
  const jobId = uuidv4();
  await db.insertJob({
    id: jobId,
    user_id: userId,
    type: "remix",
    status: "succeeded",
    primary_asset_id: primaryAssetId,
    secondary_asset_id: secondaryAssetId,
    params: { prompt },
    provider,
    provider_run_id: providerRunId,
    completed_at: new Date(),
  });

  // 5) Create job_output
  await db.insertRemixOutput({
    user_id: userId,
    job_id: jobId,
    type: "image",
    asset_id: generatedAssetId,
  });

  // 6) Record usage
  await db.insertUsage({
    user_id: userId,
    job_id: jobId,
    units: 1,
    meta: { prompt },
  });

  // Always return success to controller (even if DB partially failed)
  return { jobId, generatedAssetId, generatedS3Url };
}

export async function persistVariationJob({
  userId,
  inputFilePath,
  outputUrls,
  model,
  provider,
  providerRunId,
}) {
  let jobId = uuidv4();
  let inputAssetId = uuidv4();

  try {
    // 1) Ensure input image asset exists (get-or-create by storage_path)
    const resolvedAssetId = await db.getOrCreateAsset({
      id: inputAssetId,
      user_id: userId,
      kind: "source",
      storage_path: inputFilePath,
      mime_type: "image/png",
    });
    inputAssetId = resolvedAssetId || null;

    // 2) Insert Job (only include primary_asset_id if available)
    const jobPayload = {
      id: jobId,
      user_id: userId,
      type: "variation",
      status: "succeeded",
      params: { model },
      provider,
      provider_run_id: providerRunId,
      completed_at: new Date(),
    };
    if (inputAssetId) jobPayload.primary_asset_id = inputAssetId;

    const insertedJobId = await db.insertJob(jobPayload);

    // 3) Upload generated outputs to S3 (blocking, must succeed to record outputs)
    let generatedS3Urls = [];
    try {
      for (let url of outputUrls) {
        generatedS3Urls.push(
          await uploadUrlToS3(
            url,
            `image-variation/${userId}/outputs/${uuidv4()}.png`
          )
        );
      }
    } catch (err) {
      console.error("❌ Upload to S3 failed:", err);
      throw new Error("Failed to upload generated asset to S3"); // hard fail
    }

    // 4) Only record usage and variation outputs if job creation succeeded
    if (insertedJobId) {
      await db.insertUsage({
        user_id: userId,
        job_id: insertedJobId,
        units: 1,
        meta: { model },
      });

      await db.insertVariationOutput({
        job_id: insertedJobId,
        user_id: userId,
        output1: generatedS3Urls[0],
        output2: generatedS3Urls[1],
        output3: generatedS3Urls[2] || null,
        output4: generatedS3Urls[3] || null,
        output5: generatedS3Urls[4] || null,
        meta: { model },
      });
    } else {
      console.warn("⚠️ Skipping usage and variations_output due to failed job insert");
    }
  } catch (err) {
    console.error("⚠️ Partial DB persistence failure for variation job:", err);
    // Do NOT throw — user should still get result
  }

  return { jobId, inputAssetId, outputUrls };
}
