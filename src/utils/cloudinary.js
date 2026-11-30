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

/**
 * Upload a local file to Cloudinary with a signed request.
 *
 * The Cloudinary Node SDK's streaming upload resets the TLS connection for
 * ordinary photo-sized files on current Node releases. A plain FormData POST
 * uses the built-in fetch stack and is reliable for the same files.
 */
export async function uploadImage(filePath, { filename, mimeType } = {}) {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error("Cloudinary environment variables are missing.");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "uploads";
  const signature = createHash("sha1")
    .update(
      `folder=${folder}&timestamp=${timestamp}${CLOUDINARY_API_SECRET}`,
    )
    .digest("hex");

  const file = await readFile(filePath);
  const formData = new FormData();
  formData.append(
    "file",
    new Blob([file], { type: mimeType || "application/octet-stream" }),
    filename || "upload",
  );
  formData.append("api_key", CLOUDINARY_API_KEY);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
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
