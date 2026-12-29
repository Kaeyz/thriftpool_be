import { AppError, StatusCodes } from "@packages/core/res-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IMediaUpload } from "../types";
import { handleUpload } from "../upload-handler";
import type { Ctx } from "@/lib/ctx/ctx.types";
import { AssetService } from "@/modules/assets";

const mocks = vi.hoisted(() => ({
  validateEntityName: vi.fn(),
  validate: vi.fn(),
  resolve: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("../upload-config", () => ({
  validateEntityName: mocks.validateEntityName,
  fileUploadConfigs: {
    user: {
      useCases: [
        {
          useCaseName: "profile",
          config: { allowedMimeTypes: ["image/png"], maxSizeMB: 1 },
          validate: mocks.validate,
          resolve: mocks.resolve,
        },
      ],
    },
    transaction: {
      useCases: [{ useCaseName: "proof", validate: mocks.validate, resolve: mocks.resolve }],
    },
  },
}));
vi.mock("../cloudinary", () => ({ CloudinaryService: { upload: mocks.upload } }));
vi.mock("@/modules/assets", () => ({ AssetService: { recordUpload: vi.fn() } }));

const ctx: Ctx = { requestSource: "web-app" };
const assetId = "507f1f77bcf86cd799439011";
const media = { fileId: "id", fileName: "name", url: "https://example.com/file" };
const meta = { asset_id: "asset", public_id: media.fileId, secure_url: media.url, resource_type: "image", bytes: 10, version: 1 };
const input: IMediaUpload = {
  file: { mimetype: "image/png", size: 10 } as Express.Multer.File,
  name: "profile",
  entityName: "user",
  entityId: "user-id",
  useCase: "profile",
};

describe("handleUpload", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.validateEntityName.mockReturnValue(true);
    mocks.validate.mockResolvedValue({ status: true, message: "Valid" });
    mocks.upload.mockResolvedValue({
      status: "success",
      data: { ...media, bytes: meta.bytes, resourceType: "image", metaData: meta },
    });
    vi.mocked(AssetService.recordUpload).mockResolvedValue({ data: { id: assetId } as never, message: "Recorded" });
    mocks.resolve.mockResolvedValue({ id: "user-id" });
  });

  it("reports invalid entity and use-case requests as AppErrors", async () => {
    mocks.validateEntityName.mockReturnValueOnce(false);
    await expect(handleUpload(ctx, input)).rejects.toMatchObject(new AppError(StatusCodes.BAD_REQUEST, "Unknown entity: user"));
    await expect(handleUpload(ctx, { ...input, entityName: "missing" })).rejects.toMatchObject(
      new AppError(StatusCodes.BAD_REQUEST, "Upload Config for missing not found")
    );
    await expect(handleUpload(ctx, { ...input, useCase: "missing" })).rejects.toMatchObject(
      new AppError(StatusCodes.BAD_REQUEST, "Unknown use case: missing")
    );
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("reports file and use-case validation failures without uploading", async () => {
    await expect(handleUpload(ctx, { ...input, file: { ...input.file, mimetype: "application/pdf" } })).rejects.toMatchObject(
      new AppError(StatusCodes.BAD_REQUEST, "Invalid file type: application/pdf")
    );
    await expect(handleUpload(ctx, { ...input, file: { ...input.file, size: 1024 * 1024 + 1 } })).rejects.toMatchObject(
      new AppError(StatusCodes.BAD_REQUEST, "File too large. Max allowed is 1MB")
    );
    mocks.validate.mockResolvedValueOnce({ status: false, message: "Invalid user" });
    await expect(handleUpload(ctx, input)).rejects.toMatchObject(new AppError(StatusCodes.BAD_REQUEST, "Invalid user"));
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("reports upload failures and preserves explicit authorization errors", async () => {
    mocks.upload.mockResolvedValueOnce({ status: "failed", data: { message: "Upload failed" } });
    await expect(handleUpload(ctx, input)).rejects.toMatchObject(
      new AppError(StatusCodes.BAD_REQUEST, "Unable to upload: Upload failed")
    );
    mocks.validate.mockRejectedValueOnce(new AppError(StatusCodes.UNAUTHORIZED, "Not authorized"));
    await expect(handleUpload(ctx, input)).rejects.toMatchObject(new AppError(StatusCodes.UNAUTHORIZED, "Not authorized"));
  });

  it("records the upload before passing the stored asset reference to its resolver", async () => {
    await expect(handleUpload(ctx, input)).resolves.toEqual({ data: { id: "user-id" } });
    expect(mocks.validate).toHaveBeenCalledWith(ctx, "user-id", input.file);
    expect(mocks.resolve).toHaveBeenCalledWith(ctx, "user-id", assetId);
    expect(AssetService.recordUpload).toHaveBeenCalledBefore(mocks.resolve);
    expect(AssetService.recordUpload).toHaveBeenCalledWith(ctx, {
      category: "community",
      community: undefined,
      provider: "cloudinary",
      resourceType: "image",
      filePath: media.fileId,
      fileName: media.fileName,
      url: media.url,
      fileSize: meta.bytes,
      mimeType: "image/png",
      meta,
      usages: [{ entityName: "user", entityId: "user-id", useCase: "profile" }],
    });
  });

  it("records a web-app transaction proof as a community asset", async () => {
    const proofCtx = { ...ctx, community: { id: "community-id" } } as Ctx;
    await handleUpload(proofCtx, {
      ...input,
      entityName: "transaction",
      entityId: "transaction-id",
      useCase: "proof",
    });
    expect(AssetService.recordUpload).toHaveBeenCalledWith(
      proofCtx,
      expect.objectContaining({
        category: "community",
        community: "community-id",
        usages: [{ entityName: "transaction", entityId: "transaction-id", useCase: "proof" }],
      })
    );
  });

  it("uses the context community for profile uploads when present", async () => {
    const uploadCtx = { ...ctx, community: { id: "community-id" } } as Ctx;
    await handleUpload(uploadCtx, input);
    expect(AssetService.recordUpload).toHaveBeenCalledWith(uploadCtx, expect.objectContaining({ community: "community-id" }));
  });

  it("does not call the resolver if asset registration fails", async () => {
    const error = new Error("Database unavailable");
    vi.mocked(AssetService.recordUpload).mockRejectedValueOnce(error);
    await expect(handleUpload(ctx, input)).rejects.toBe(error);
    expect(mocks.resolve).not.toHaveBeenCalled();
  });
});
