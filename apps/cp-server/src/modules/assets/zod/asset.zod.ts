import { LimitInputSchema, PageInputSchema, SortDirectionSchema } from "@packages/core/zod-schemas";
import * as z from "zod";
import { CloudinaryUploadMetaSchema } from "@/lib/file-upload/cloudinary/cloudinary.zod";
import { MediaFileSchema } from "@/lib/file-upload/file-zod-schemas";

export const AssetCategorySchema = z.enum(["admin", "community"]);
export const AssetProviderSchema = z.enum(["cloudinary"]);
export const AssetResourceTypeSchema = z.enum(["image", "video", "raw"]);

export const AssetUsageSchema = z.object({
  entityName: z.string().min(1),
  entityId: z.string().min(1),
  useCase: z.string().min(1),
});

export const AssetSchema = MediaFileSchema.omit({ fileId: true }).extend({
  id: z.string(),
  category: AssetCategorySchema,
  community: z.string().min(1).optional(),
  provider: AssetProviderSchema,
  resourceType: AssetResourceTypeSchema,
  filePath: z.string().min(1),
  fileSize: z.number().int().nonnegative(),
  mimeType: z.string().min(1),
  meta: CloudinaryUploadMetaSchema,
  usages: z.array(AssetUsageSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const AssetReferenceSchema = AssetSchema.pick({ id: true, provider: true, fileName: true, filePath: true, url: true });

export const CreateAssetInputSchema = AssetSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  usages: AssetSchema.shape.usages
    .refine((usages) => {
      const keys = usages.map(({ entityName, entityId, useCase }) => JSON.stringify([entityName, entityId, useCase]));
      return new Set(keys).size === usages.length;
    }, "Asset usages must be unique")
    .optional(),
});

export const UpdateAssetInputSchema = CreateAssetInputSchema.omit({ usages: true }).partial().strict();

export const GetAssetsQuerySchema = z.object({
  category: AssetCategorySchema.optional(),
  community: z.string().min(1).optional(),
  page: PageInputSchema,
  limit: LimitInputSchema,
  sortKey: z.enum(["createdAt", "fileName", "fileSize"]).optional(),
  sortDir: SortDirectionSchema.optional(),
});
