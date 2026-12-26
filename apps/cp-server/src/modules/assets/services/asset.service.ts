import { AppError, StatusCodes } from "@packages/core/res-config";
import type { AssetUsage, CreateAssetInput, GetAssetsQuery, UpdateAssetInput } from "../common/asset.dto";
import * as resp from "../common/asset.res";
import { AssetUtils } from "../common/asset.utils";
import { AssetRepository } from "../db/asset.repo";
import type { IAssetInput } from "../db/asset.types";
import type { Ctx } from "@/lib/ctx/ctx.types";

export class AssetService {
  static async createAsset(ctx: Ctx, input: CreateAssetInput) {
    const asset = await AssetRepository.create(ctx, { ...input, usages: input.usages ?? [] });
    return { data: AssetUtils.sanitize(asset), message: resp.ASSET_CREATED };
  }

  static async updateAsset(ctx: Ctx, id: string, input: UpdateAssetInput) {
    const asset = await AssetRepository.update(ctx, id, input);
    if (!asset) throw new AppError(StatusCodes.NOT_FOUND, resp.ASSET_NOT_FOUND);
    return { data: AssetUtils.sanitize(asset), message: resp.ASSET_UPDATED };
  }

  static async deleteAsset(ctx: Ctx, id: string) {
    const asset = await this.#getAsset(ctx, id);
    if (asset.usages.length) throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_IN_USE);
    const deleted = await AssetRepository.delete(ctx, id);
    if (!deleted) throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_NOT_DELETED);
    return { data: null, message: resp.ASSET_DELETED };
  }

  static async getAssets(ctx: Ctx, query: GetAssetsQuery) {
    return { data: await AssetRepository.getAll(ctx, query), message: resp.ASSETS_RETRIEVED };
  }

  static async addUsage(ctx: Ctx, id: string, usage: AssetUsage) {
    const existing = await this.#getAsset(ctx, id);
    if (AssetUtils.hasUsage(existing, usage)) throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_USAGE_EXISTS);
    const asset = await AssetRepository.addUsage(ctx, id, usage);
    if (!asset) throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_NOT_UPDATED);
    return { data: AssetUtils.sanitize(asset), message: resp.ASSET_USAGE_ADDED };
  }

  static async editUsage(ctx: Ctx, id: string, usage: AssetUsage, updated: AssetUsage) {
    const existing = await this.#getAsset(ctx, id);
    if (!AssetUtils.hasUsage(existing, usage)) throw new AppError(StatusCodes.NOT_FOUND, resp.ASSET_USAGE_NOT_FOUND);
    if (!AssetUtils.sameUsage(usage, updated) && AssetUtils.hasUsage(existing, updated)) {
      throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_USAGE_EXISTS);
    }
    const asset = await AssetRepository.editUsage(ctx, id, usage, updated);
    if (!asset) throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_NOT_UPDATED);
    return { data: AssetUtils.sanitize(asset), message: resp.ASSET_USAGE_UPDATED };
  }

  static async removeUsage(ctx: Ctx, id: string, usage: AssetUsage) {
    const existing = await this.#getAsset(ctx, id);
    if (!AssetUtils.hasUsage(existing, usage)) throw new AppError(StatusCodes.NOT_FOUND, resp.ASSET_USAGE_NOT_FOUND);
    const asset = await AssetRepository.removeUsage(ctx, id, usage);
    if (!asset) throw new AppError(StatusCodes.BAD_REQUEST, resp.ASSET_NOT_UPDATED);
    return { data: AssetUtils.sanitize(asset), message: resp.ASSET_USAGE_REMOVED };
  }

  static async recordUpload(ctx: Ctx, input: IAssetInput) {
    const asset = await AssetRepository.recordUpload(ctx, input);
    if (!asset) throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, resp.ASSET_NOT_RECORDED);
    return { data: AssetUtils.sanitize(asset), message: resp.ASSET_UPLOAD_RECORDED };
  }

  static async removeUploadUsage(ctx: Ctx, filePath: string, usage: AssetUsage) {
    const asset = await AssetRepository.removeUploadUsage(ctx, filePath, usage);
    return {
      data: asset ? AssetUtils.sanitize(asset) : null,
      message: asset ? resp.ASSET_USAGE_REMOVED : resp.ASSET_USAGE_NOT_FOUND,
    };
  }

  static async #getAsset(ctx: Ctx, id: string) {
    const asset = await AssetRepository.getById(ctx, id);
    if (!asset) throw new AppError(StatusCodes.NOT_FOUND, resp.ASSET_NOT_FOUND);
    return asset;
  }
}
