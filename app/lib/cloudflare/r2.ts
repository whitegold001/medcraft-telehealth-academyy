
import {
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  const endpoint =
    process.env.R2_ENDPOINT ||
    (accountId
      ? `https://${accountId}.r2.cloudflarestorage.com`
      : "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !endpoint) {
    throw new Error(
      "Cloudflare R2 environment configuration is incomplete."
    );
  }

  return {
    bucket,
    endpoint,
    accessKeyId,
    secretAccessKey,
  };
}

let client: S3Client | null = null;

function getR2Client() {
  const config = getR2Config();

  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  return client;
}

/**
 * Generate a temporary signed URL for accessing an R2 object.
 */
export async function getR2ObjectUrl(
  key: string,
  expiresIn = 3600,
  downloadFilename?: string
): Promise<string> {
  const config = getR2Config();

  if (!key || !key.startsWith("videos/")) {
    throw new Error("Invalid R2 object key.");
  }

  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ...(downloadFilename
      ? {
          ResponseContentDisposition:
            `attachment; filename="${downloadFilename.replace(/["\\]/g, "_")}"`,
        }
      : {}),
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: Math.min(Math.max(expiresIn, 60), 604800),
  });
}

export async function createMultipart(
  key: string,
  contentType: string
): Promise<string> {
  const config = getR2Config();

  const result = await getR2Client().send(
    new CreateMultipartUploadCommand({
      Bucket: config.bucket,
      Key: key,
      ContentType: contentType,
    })
  );

  if (!result.UploadId) {
    throw new Error("Cloudflare R2 did not return an upload ID.");
  }

  return result.UploadId;
}

export async function signUploadPart(
  key: string,
  uploadId: string,
  partNumber: number
): Promise<string> {
  const config = getR2Config();

  if (
    !Number.isInteger(partNumber) ||
    partNumber < 1 ||
    partNumber > 10000
  ) {
    throw new Error("Invalid multipart upload part number.");
  }

  const command = new UploadPartCommand({
    Bucket: config.bucket,
    Key: key,
    UploadId: uploadId,
    PartNumber: partNumber,
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: 3600,
  });
}

type MultipartPart = {
  PartNumber?: number;
  ETag?: string;
  partNumber?: number;
  etag?: string;
};

export async function completeMultipart(
  key: string,
  uploadId: string,
  parts: MultipartPart[]
): Promise<void> {
  const config = getR2Config();

  const normalizedParts = parts
    .map((part) => ({
      PartNumber: Number(part.PartNumber ?? part.partNumber),
      ETag: String(part.ETag ?? part.etag ?? "").trim(),
    }))
    .sort((a, b) => a.PartNumber - b.PartNumber);

  if (
    normalizedParts.length === 0 ||
    normalizedParts.some(
      (part) =>
        !Number.isInteger(part.PartNumber) ||
        part.PartNumber < 1 ||
        part.PartNumber > 10000 ||
        !part.ETag
    )
  ) {
    throw new Error("Invalid multipart upload parts.");
  }

  await getR2Client().send(
    new CompleteMultipartUploadCommand({
      Bucket: config.bucket,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: normalizedParts,
      },
    })
  );
}

export async function abortMultipart(
  key: string,
  uploadId: string
): Promise<void> {
  const config = getR2Config();

  await getR2Client().send(
    new AbortMultipartUploadCommand({
      Bucket: config.bucket,
      Key: key,
      UploadId: uploadId,
    })
  );
}
