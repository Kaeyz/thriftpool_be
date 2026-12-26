import type { AssetDoc } from "../db/asset.types";
import { AssetSchema } from "../zod/asset.zod";
import type { Asset, AssetUsage } from "./asset.dto";

export class AssetUtils {
  static sanitize(asset: AssetDoc): Asset {
    return AssetSchema.parse({
      ...asset.toJSON(),
      createdAt: asset.createdAt.toISOString(),
      updatedAt: asset.updatedAt.toISOString(),
    });
  }

  static hasUsage(asset: AssetDoc, usage: AssetUsage): boolean {
    return asset.usages.some((item) => this.sameUsage(item, usage));
  }

  static sameUsage(first: AssetUsage, second: AssetUsage): boolean {
    return first.entityName === second.entityName && first.entityId === second.entityId && first.useCase === second.useCase;
  }
}
