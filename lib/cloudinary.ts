import { v2 as cloudinary } from "cloudinary";

function ensureCloudinaryConfigured() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are not configured.");
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
}

/**
 * Uploads an annotated screenshot data URL to Cloudinary and returns its secure URL and public ID.
 */
export async function uploadScreenshot(dataUrl: string): Promise<{
  url: string;
  publicId: string;
}> {
  ensureCloudinaryConfigured();

  const result = await cloudinary.uploader.upload(dataUrl, {
    folder: "managetwp/screenshots",
    resource_type: "image",
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}
