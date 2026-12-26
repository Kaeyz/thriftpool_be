import type { Document, Types } from "mongoose";
import type { AssetCategory, AssetMeta, AssetProvider, AssetResourceType, AssetUsage } from "../common/asset.dto";

export type IAsset = {
  category: AssetCategory;
  community?: string;
  provider: AssetProvider;
  resourceType: AssetResourceType;
  filePath: string;
  fileName: string;
  url: string;
  fileSize: number;
  mimeType: string;
  meta: AssetMeta;
  usages: AssetUsage[];
  createdAt: Date;
  updatedAt: Date;
};

export type IAssetInput = Omit<IAsset, "createdAt" | "updatedAt">;

export type AssetDoc = IAsset & Document<Types.ObjectId>;
