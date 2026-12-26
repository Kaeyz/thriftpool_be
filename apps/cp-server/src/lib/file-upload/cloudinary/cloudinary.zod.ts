import * as z from "zod";

export const CloudinaryUploadMetaSchema = z.object({
  asset_id: z.string().min(1),
  public_id: z.string().min(1),
  resource_type: z.enum(["image", "video", "raw"]),
  secure_url: z.url(),
  bytes: z.number().int().nonnegative(),
  version: z.number().int().nonnegative(),
  format: z.string().optional(),
});
