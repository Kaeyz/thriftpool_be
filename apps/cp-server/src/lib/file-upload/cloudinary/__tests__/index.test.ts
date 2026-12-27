import { beforeEach, describe, expect, it, vi } from "vitest";

const { destroy, uploadStream } = vi.hoisted(() => ({ destroy: vi.fn(), uploadStream: vi.fn() }));
vi.mock("cloudinary", () => ({ v2: { config: vi.fn(), uploader: { destroy, upload_stream: uploadStream } } }));
vi.mock("@/config/keys", () => ({ getKeys: () => ({ cloudinaryKeys: {}, appEnv: "test" }) }));

import { CloudinaryService } from "../index";

it("maps the Cloudinary resource type to the upload result", async () => {
  const meta = {
    asset_id: "asset",
    public_id: "file",
    resource_type: "raw",
    secure_url: "https://example.com/file",
    bytes: 10,
    version: 1,
  };
  uploadStream.mockImplementationOnce((_options, callback: (error: null, result: typeof meta) => void) => ({
    end: () => callback(null, meta),
  }));

  await expect(
    CloudinaryService.upload({
      entityName: "transaction",
      useCase: "proof",
      entityId: "transaction-id",
      name: "proof",
      file: { buffer: Buffer.from("file"), originalname: "proof.pdf" } as Express.Multer.File,
    })
  ).resolves.toMatchObject({ status: "success", data: { resourceType: "raw", metaData: meta } });
});

describe("Cloudinary image deletion", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(["ok", "not found"])("accepts a deletion result of %s", async (result) => {
    destroy.mockResolvedValueOnce({ result });
    await expect(CloudinaryService.deleteImage("photo-id")).resolves.toBeUndefined();
    expect(destroy).toHaveBeenCalledWith("photo-id", { resource_type: "image", invalidate: true });
  });

  it("surfaces an unsuccessful deletion", async () => {
    destroy.mockResolvedValueOnce({ result: "error" });
    await expect(CloudinaryService.deleteImage("photo-id")).rejects.toMatchObject({ message: "Failed to delete profile photo" });
  });
});
