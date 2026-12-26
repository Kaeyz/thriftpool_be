import { AppError, StatusCodes } from "@packages/core/res-config";
import type { MediaFile } from "@packages/core/types";
import type { UploadApiErrorResponse, UploadApiOptions, UploadApiResponse } from "cloudinary";
import { v2 as cloudinary } from "cloudinary";
import type { IMediaUpload } from "../types";
import { CloudinaryUploadMetaSchema } from "./cloudinary.zod";
import { getKeys } from "@/config/keys";
import type { AssetResourceType } from "@/modules/assets";

const keys = getKeys();
cloudinary.config(keys.cloudinaryKeys);

const uploadBuffer = (buffer: Buffer, options: UploadApiOptions): Promise<UploadApiResponse> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error || !result) return reject(error ?? new Error("Cloudinary returned no upload result"));
      resolve(result);
    });
    stream.end(buffer);
  });
};

type Res =
  | {
      status: "success";
      data: MediaFile & {
        bytes: number;
        resourceType: AssetResourceType;
        metaData: ReturnType<typeof CloudinaryUploadMetaSchema.parse>;
      };
    }
  | { status: "failed"; data: Pick<UploadApiErrorResponse, "message"> };
export class CloudinaryService {
  static async deleteImage(fileId: string): Promise<void> {
    const result = await cloudinary.uploader.destroy(fileId, { resource_type: "image", invalidate: true });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Failed to delete profile photo");
    }
  }

  static async upload(fileData: IMediaUpload): Promise<Res> {
    const env = getKeys().appEnv.toLowerCase() === "prod" ? "prod" : "staging";

    const collection = `${fileData.entityName}/${fileData.useCase}`;
    const folder = `thriftpool/${env}/${collection}`;

    const uploadOptions: UploadApiOptions = {
      folder,
      public_id: fileData.entityId,
      resource_type: "auto",
    };

    let uploadRes: UploadApiResponse;
    try {
      uploadRes = await uploadBuffer(fileData.file.buffer, uploadOptions);
    } catch (err) {
      if (typeof err !== "object" || err === null || !("message" in err) || typeof err.message !== "string") throw err;
      return {
        status: "failed",
        data: { message: err.message },
      };
    }

    const metaData = CloudinaryUploadMetaSchema.parse(uploadRes);
    return {
      status: "success",
      data: {
        fileId: metaData.public_id,
        fileName: fileData.file.originalname,
        url: metaData.secure_url,
        bytes: metaData.bytes,
        resourceType: metaData.resource_type,
        metaData,
      },
    };
  }
}
