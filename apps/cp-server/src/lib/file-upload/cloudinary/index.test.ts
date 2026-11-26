import { beforeEach, describe, expect, it, vi } from "vitest";

const destroy = vi.hoisted(() => vi.fn());
vi.mock("cloudinary", () => ({ v2: { config: vi.fn(), uploader: { destroy } } }));
vi.mock("@/config/keys", () => ({ getKeys: () => ({ cloudinaryKeys: {} }) }));

import { CloudinaryService } from "./index";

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
