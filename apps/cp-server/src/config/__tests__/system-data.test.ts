import { afterEach, describe, expect, it, vi } from "vitest";
import { setupSystemData } from "../system-data";
import { AdminRoleService } from "@/modules/roles";
import { AdminAccountService } from "@/modules/users";
import { PlatformWalletService } from "@/modules/wallets";

vi.mock("@/modules/roles", () => ({
  AdminRoleService: { getDefaultAdminRole: vi.fn() },
}));
vi.mock("@/modules/users", () => ({
  AdminAccountService: { createSuperAdmin: vi.fn() },
}));
vi.mock("@/modules/wallets", () => ({
  PlatformWalletService: { initializePlatformWallets: vi.fn() },
}));

describe("setupSystemData", () => {
  afterEach(() => vi.restoreAllMocks());

  it("initializes the admin role before the super admin with a system context", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await setupSystemData();

    expect(AdminRoleService.getDefaultAdminRole).toHaveBeenCalledWith({ requestSource: "system" });
    expect(AdminAccountService.createSuperAdmin).toHaveBeenCalledWith({ requestSource: "system" });
    expect(PlatformWalletService.initializePlatformWallets).toHaveBeenCalledWith({ requestSource: "system" });
    expect(vi.mocked(AdminRoleService.getDefaultAdminRole).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(AdminAccountService.createSuperAdmin).mock.invocationCallOrder[0]
    );
  });

  it("propagates initialization failures and does not report readiness", async () => {
    vi.clearAllMocks();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const failure = new Error("Role initialization failed");
    vi.mocked(AdminRoleService.getDefaultAdminRole).mockRejectedValueOnce(failure);

    await expect(setupSystemData()).rejects.toBe(failure);
    expect(AdminAccountService.createSuperAdmin).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("propagates wallet initialization failures and does not report readiness", async () => {
    vi.clearAllMocks();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const failure = new Error("Wallet initialization failed");
    vi.mocked(PlatformWalletService.initializePlatformWallets).mockRejectedValueOnce(failure);

    await expect(setupSystemData()).rejects.toBe(failure);
    expect(log).not.toHaveBeenCalled();
  });
});
