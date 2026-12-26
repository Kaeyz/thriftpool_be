import type * as z from "zod";
import type {
  AssetCategorySchema,
  AssetProviderSchema,
  AssetResourceTypeSchema,
  AssetSchema,
  AssetUsageSchema,
  CreateAssetInputSchema,
  GetAssetsQuerySchema,
  UpdateAssetInputSchema,
} from "../zod/asset.zod";

export type Asset = z.infer<typeof AssetSchema>;
export type AssetCategory = z.infer<typeof AssetCategorySchema>;
export type AssetProvider = z.infer<typeof AssetProviderSchema>;
export type AssetResourceType = z.infer<typeof AssetResourceTypeSchema>;
export type AssetMeta = z.infer<typeof AssetSchema.shape.meta>;
export type AssetUsage = z.infer<typeof AssetUsageSchema>;
export type CreateAssetInput = z.infer<typeof CreateAssetInputSchema>;
export type GetAssetsQuery = z.infer<typeof GetAssetsQuerySchema>;
export type UpdateAssetInput = z.infer<typeof UpdateAssetInputSchema>;
