import { AppError, StatusCodes } from "@packages/core/res-config";
import type { Ctx } from "../ctx/ctx.types";
import { CloudinaryService } from "./cloudinary";
import type { IMediaUpload } from "./types";
import { fileUploadConfigs, validateEntityName } from "./upload-config";
import { validateUpload } from "./upload-validator";

export async function handleUpload(ctx: Ctx, fileData: IMediaUpload) {
  const { file, entityName, useCase, entityId } = fileData;

  if (!validateEntityName(ctx, entityName)) throw new AppError(StatusCodes.BAD_REQUEST, `Unknown entity: ${entityName}`);

  const entityConfig = fileUploadConfigs[entityName];
  if (!entityConfig) throw new AppError(StatusCodes.BAD_REQUEST, `Upload Config for ${entityName} not found`);

  const useCaseConfig = entityConfig.useCases.find((u) => u.useCaseName === useCase);
  if (!useCaseConfig) throw new AppError(StatusCodes.BAD_REQUEST, `Unknown use case: ${useCase}`);
  validateUpload(file, useCaseConfig.config);

  if (useCaseConfig.validate) {
    const { message, status } = await useCaseConfig.validate(ctx, entityId);
    if (!status) throw new AppError(StatusCodes.BAD_REQUEST, message);
  }

  const uploadRes = await CloudinaryService.upload(fileData);
  if (uploadRes.status === "failed") throw new AppError(StatusCodes.BAD_REQUEST, `Unable to upload: ${uploadRes.data.message}`);

  const data = await useCaseConfig.resolve(ctx, entityId, uploadRes.data);
  return { data };
}
