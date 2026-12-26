import { parseSelectFromSchema } from "@packages/core/database";
import { buildPagination, buildSortObject } from "@packages/core/db-query";
import type { Asset, AssetUsage, GetAssetsQuery, UpdateAssetInput } from "../common/asset.dto";
import { AssetUtils } from "../common/asset.utils";
import { AssetSchema } from "../zod/asset.zod";
import { AssetModel } from "./asset.model";
import type { AssetDoc, IAssetInput } from "./asset.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class AssetRepository {
  static create(ctx: Ctx, data: IAssetInput): Promise<AssetDoc> {
    return new AssetModel(data).save({ session: ctx.session });
  }

  static async getById(ctx: Ctx, id: string): Promise<AssetDoc | null> {
    return AssetModel.findById(id, null, { session: ctx.session });
  }

  static async getAll(ctx: Ctx, query: GetAssetsQuery) {
    const { category, community, sortKey, sortDir } = query;

    const { skip, page, limit } = buildPagination(query.page, query.limit);
    const sort = buildSortObject(sortKey, sortDir);

    const queryObject: Record<string, unknown> = {};

    if (category) queryObject.category = category;
    if (community) queryObject.community = community;

    const countQuery = AssetModel.countDocuments(queryObject, { session: ctx.session });
    const dataQuery = AssetModel.find<Asset>(queryObject, null, { session: ctx.session })
      .select(parseSelectFromSchema(AssetSchema))
      .skip(skip)
      .limit(limit)
      .sort(sort);

    const [data, count] = await Promise.all([dataQuery, countQuery]);
    return { data, count, page, limit };
  }

  static async update(ctx: Ctx, id: string, data: UpdateAssetInput): Promise<AssetDoc | null> {
    return AssetModel.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true, session: ctx.session });
  }

  static async delete(ctx: Ctx, id: string): Promise<AssetDoc | null> {
    return AssetModel.findOneAndDelete({ _id: id, usages: { $size: 0 } }, { session: ctx.session });
  }

  static async addUsage(ctx: Ctx, id: string, usage: AssetUsage): Promise<AssetDoc | null> {
    return AssetModel.findOneAndUpdate(
      { _id: id, usages: { $not: { $elemMatch: usage } } },
      { $push: { usages: usage } },
      { new: true, runValidators: true, session: ctx.session }
    );
  }

  static async editUsage(ctx: Ctx, id: string, usage: AssetUsage, updated: AssetUsage): Promise<AssetDoc | null> {
    return AssetModel.findOneAndUpdate(
      {
        _id: id,
        usages: { $elemMatch: usage },
        ...(AssetUtils.sameUsage(usage, updated) ? {} : { $nor: [{ usages: { $elemMatch: updated } }] }),
      },
      { $set: { "usages.$[usage]": updated } },
      {
        new: true,
        runValidators: true,
        session: ctx.session,
        arrayFilters: [
          { "usage.entityName": usage.entityName, "usage.entityId": usage.entityId, "usage.useCase": usage.useCase },
        ],
      }
    );
  }

  static async removeUsage(ctx: Ctx, id: string, usage: AssetUsage): Promise<AssetDoc | null> {
    return AssetModel.findOneAndUpdate(
      { _id: id, usages: { $elemMatch: usage } },
      { $pull: { usages: usage } },
      { new: true, session: ctx.session }
    );
  }

  static async recordUpload(ctx: Ctx, { usages, ...data }: IAssetInput): Promise<AssetDoc | null> {
    return AssetModel.findOneAndUpdate(
      { provider: data.provider, filePath: data.filePath, resourceType: data.resourceType },
      {
        $set: data,
        $addToSet: { usages: { $each: usages.map(({ entityName, entityId, useCase }) => ({ entityName, entityId, useCase })) } },
      },
      { upsert: true, new: true, runValidators: true, session: ctx.session }
    );
  }

  static async removeUploadUsage(ctx: Ctx, filePath: string, usage: AssetUsage): Promise<AssetDoc | null> {
    return AssetModel.findOneAndUpdate(
      { provider: "cloudinary", filePath, usages: { $elemMatch: usage } },
      { $pull: { usages: usage } },
      { new: true, session: ctx.session }
    );
  }
}
