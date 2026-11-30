import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { v2 as cloudinary } from "cloudinary";
import { config as configDotenv } from "dotenv";
configDotenv();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const UPLOAD_TIMEOUT_MS = 90000;
const UPLOAD_FOLDER = "uploads";

function getConfig() {
  const {
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: apiSecret,
  } = process.env;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are missing.");
  }

  return { cloudName, apiKey, apiSecret };
}

function signUpload({ apiSecret }) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1")
    .update(
      `folder=${UPLOAD_FOLDER}&timestamp=${timestamp}${apiSecret}`,
    )
    .digest("hex");

  return { timestamp, folder: UPLOAD_FOLDER, signature };
}

/**
 * Values the browser needs to upload directly to Cloudinary. The API secret
 * stays on the server; the browser only receives this short-lived signature.
 */
export function createUploadSignature() {
  const config = getConfig();
  const { timestamp, folder, signature } = signUpload(config);

  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    folder,
    signature,
  };
}

/**
 * Upload a local file to Cloudinary with a signed request.
 *
 * Kept for the existing /api/media/upload endpoint. The Cloudinary Node SDK's
 * streaming upload resets the TLS connection for ordinary photo-sized files
 * on current Node releases, so this uses a plain FormData POST instead.
 */
export async function uploadImage(filePath, { filename, mimeType } = {}) {
  const config = getConfig();
  const { timestamp, folder, signature } = signUpload(config);

  const file = await readFile(filePath);
  const formData = new FormData();
  formData.append(
    "file",
    new Blob([file], { type: mimeType || "application/octet-stream" }),
    filename || "upload",
  );
  formData.append("api_key", config.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      body?.error?.message || `Cloudinary upload failed (${response.status}).`,
    );
  }

  return body;
}

export default cloudinary;
