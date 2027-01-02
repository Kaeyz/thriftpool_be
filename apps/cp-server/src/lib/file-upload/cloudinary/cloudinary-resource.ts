import { v2 as cloudinary } from "cloudinary";
import { CloudinaryUploadMetaSchema } from "./cloudinary.zod";
import type { AssetResourceType } from "@/modules/assets";

type Credentials = { cloud_name: string; api_key: string; api_secret: string };

export async function fetchCloudinaryResource(publicId: string, resourceType: AssetResourceType, credentials: Credentials) {
  const result: unknown = await cloudinary.api.resource(publicId, {
    ...credentials,
    resource_type: resourceType,
    type: "upload",
    timeout: 10_000,
  });
  const meta = CloudinaryUploadMetaSchema.parse(result);
  if (meta.public_id !== publicId || meta.resource_type !== resourceType) {
    throw new Error("Cloudinary returned metadata for a different resource");
  }
  return meta;
}

export async function copyCloudinaryResource(
  sourceUrl: string,
  publicId: string,
  resourceType: AssetResourceType,
  credentials: Credentials
) {
  const previousConfig = { ...cloudinary.config() };
  try {
    cloudinary.config(credentials);
    const result: unknown = await cloudinary.uploader.upload(sourceUrl, {
      public_id: publicId,
      resource_type: resourceType,
      type: "upload",
      overwrite: true,
    });
    const meta = CloudinaryUploadMetaSchema.parse(result);
    if (meta.public_id !== publicId || meta.resource_type !== resourceType) {
      throw new Error("Cloudinary returned metadata for a different copied resource");
    }
    return meta;
  } finally {
    cloudinary.config(true);
    cloudinary.config(previousConfig);
  }
}
