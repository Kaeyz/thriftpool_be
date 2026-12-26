import { addVirtualId } from "@packages/core/database";
import { Schema, model, models } from "mongoose";
import type { Model } from "mongoose";
import type { AssetUsage } from "../common/asset.dto";
import { AssetCategorySchema, AssetProviderSchema, AssetResourceTypeSchema } from "../zod/asset.zod";
import type { IAsset } from "./asset.types";
import { ASSETS } from "@/lib/definitions";

const usageSchema = new Schema<AssetUsage>(
  {
    entityName: { type: String, required: true },
    entityId: { type: String, required: true },
    useCase: { type: String, required: true },
  },
  { _id: false }
);

const assetSchema = new Schema<IAsset>(
  {
    category: { type: String, enum: AssetCategorySchema.options, required: true },
    community: String,
    provider: { type: String, enum: AssetProviderSchema.options, required: true },
    resourceType: { type: String, enum: AssetResourceTypeSchema.options, required: true },
    filePath: { type: String, required: true },
    fileName: { type: String, required: true },
    url: { type: String, required: true },
    fileSize: { type: Number, required: true, min: 0, validate: Number.isInteger },
    mimeType: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, required: true },
    usages: { type: [usageSchema], required: true, default: [] },
  },
  { timestamps: true, versionKey: false }
);

addVirtualId(assetSchema);
assetSchema.index({ provider: 1, filePath: 1, resourceType: 1 }, { unique: true });

export const AssetModel: Model<IAsset> = models[ASSETS] || model<IAsset>(ASSETS, assetSchema);
