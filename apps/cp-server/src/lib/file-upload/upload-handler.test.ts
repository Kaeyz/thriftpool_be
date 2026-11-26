import { AppError, StatusCodes } from "@packages/core/res-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IMediaUpload } from "./types";
import { handleUpload } from "./upload-handler";
import type { Ctx } from "@/lib/ctx/ctx.types";

const mocks = vi.hoisted(() => ({
  validateEntityName: vi.fn(),
  validate: vi.fn(),
  resolve: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("./upload-config", () => ({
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
  },
}));
vi.mock("./cloudinary", () => ({ CloudinaryService: { upload: mocks.upload } }));

const ctx: Ctx = { requestSource: "web-app" };
const input: IMediaUpload = {
  file: { mimetype: "image/png", size: 10 } as Express.Multer.File,
  name: "profile",
  entityName: "user",
  entityId: "user-id",
  useCase: "profile",
};

describe("handleUpload errors", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.validateEntityName.mockReturnValue(true);
    mocks.validate.mockResolvedValue({ status: true, message: "Valid" });
    mocks.upload.mockResolvedValue({ status: "success", data: { fileId: "id", fileName: "name", url: "url" } });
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

  it("returns resolved data and does not hide unexpected errors", async () => {
    await expect(handleUpload(ctx, input)).resolves.toEqual({ data: { id: "user-id" } });
    const error = new Error("Database unavailable");
    mocks.resolve.mockRejectedValueOnce(error);
    await expect(handleUpload(ctx, input)).rejects.toBe(error);
  });
});
