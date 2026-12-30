import type { Server } from "http";
import type { AddressInfo } from "net";
import { AppError, StatusCodes } from "@packages/core/res-config";
import { catchHttpError, createHttpServer, getApiSuccessResponse, validateHttpInput } from "@packages/runtime/http";
import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import * as z from "zod";
import { useApiCtx } from "../http-context";

const mocks = vi.hoisted(() => ({
  authenticateHttp: vi.fn(),
  validateHttpCommunity: vi.fn(),
  validateCommunityRole: vi.fn(),
}));

vi.mock("../http-headers", () => ({
  authenticateHttp: mocks.authenticateHttp,
  validateHttpCommunity: mocks.validateHttpCommunity,
}));
vi.mock("@/lib/ctx/auth", () => ({ authorizeAdmin: vi.fn() }));
vi.mock("@/modules/communities/services/community.ctx", () => ({
  validateCommunityRole: mocks.validateCommunityRole,
}));

describe("useApiCtx", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authenticateHttp.mockResolvedValue({ id: "user-1" });
    mocks.validateHttpCommunity.mockResolvedValue(undefined);
  });

  describe("transaction response lifecycle", () => {
    let server: Server;
    let url: string;
    let session: {
      startTransaction: Mock<() => void>;
      commitTransaction: Mock<() => Promise<void>>;
      abortTransaction: Mock<() => Promise<void>>;
      endSession: Mock<() => Promise<void>>;
      inTransaction: Mock<() => boolean>;
    };
    let finishEvents: string[];
    let onDisconnect: () => void;

    beforeAll(async () => {
      const app = await createHttpServer({ setupInfra: async () => {}, cors: { allowedOrigins: [] } });
      app.use((req, res, next) => {
        req.ctx = { requestSource: "web-app" };
        res.on("finish", () => finishEvents.push("response"));
        next();
      });
      const transaction = useApiCtx({ dbTransaction: true });
      app.get(
        "/success",
        transaction,
        catchHttpError(async (_req, res) => getApiSuccessResponse(res, { statusCode: 201, data: "saved" }))
      );
      app.post(
        "/validate",
        transaction,
        validateHttpInput(z.object({ value: z.string() }), "body"),
        catchHttpError(async (_req, res) => getApiSuccessResponse(res, { data: "saved" }))
      );
      app.get(
        "/error",
        transaction,
        catchHttpError(async () => {
          throw new AppError(StatusCodes.BAD_REQUEST, "Invalid operation");
        })
      );
      app.get("/disconnect", transaction, () => onDisconnect());
      server = await new Promise<Server>((resolve) => {
        const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
      });
      url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    beforeEach(() => {
      finishEvents = [];
      session = {
        startTransaction: vi.fn(),
        commitTransaction: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
        abortTransaction: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
        endSession: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
        inTransaction: vi.fn().mockReturnValue(true),
      };
      vi.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    afterAll(async () => {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    });

    it("commits before sending a successful response", async () => {
      let release!: () => void;
      let started!: () => void;
      const commitStarted = new Promise<void>((resolve) => {
        started = resolve;
      });
      const commitReady = new Promise<void>((resolve) => {
        release = resolve;
      });
      session.commitTransaction.mockImplementation(async () => {
        started();
        await commitReady;
        finishEvents.push("commit");
      });
      const responsePromise = fetch(`${url}/success`);
      await commitStarted;
      expect(finishEvents).toEqual([]);
      release();

      const response = await responsePromise;
      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({ data: "saved", statusCode: 201 });
      expect(finishEvents).toEqual(["commit", "response"]);
      expect(session.endSession).toHaveBeenCalledOnce();
      expect(session.abortTransaction).not.toHaveBeenCalled();
    });

    it("aborts validation and handler errors before returning their response", async () => {
      const invalid = await fetch(`${url}/validate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ value: 42 }),
      });
      expect(invalid.status).toBe(StatusCodes.INVALID_INPUT);
      expect(session.abortTransaction).toHaveBeenCalledOnce();
      expect(session.endSession).toHaveBeenCalledOnce();

      const error = await fetch(`${url}/error`);
      expect(error.status).toBe(StatusCodes.BAD_REQUEST);
      expect(session.abortTransaction).toHaveBeenCalledTimes(2);
      expect(session.endSession).toHaveBeenCalledTimes(2);
      expect(session.commitTransaction).not.toHaveBeenCalled();
    });

    it("returns an error when commit fails and ends the session", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      session.commitTransaction.mockRejectedValue(new Error("commit failed"));
      const response = await fetch(`${url}/success`);

      expect(response.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
      expect(await response.json()).toMatchObject({ message: "Database transaction failed" });
      expect(session.abortTransaction).toHaveBeenCalledOnce();
      expect(session.endSession).toHaveBeenCalledOnce();
    });

    it("reports abort failures rather than returning the original response", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      session.abortTransaction.mockRejectedValue(new Error("abort failed"));
      const response = await fetch(`${url}/error`);
      expect(response.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
      expect(await response.json()).toMatchObject({ message: "Database transaction failed" });
      expect(session.endSession).toHaveBeenCalledOnce();
    });

    it("ends the session if starting the transaction fails", async () => {
      session.startTransaction.mockImplementation(() => {
        throw new Error("start failed");
      });
      const response = await fetch(`${url}/success`);
      expect(response.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
      expect(session.endSession).toHaveBeenCalledOnce();
      expect(session.commitTransaction).not.toHaveBeenCalled();
    });

    it("aborts and ends the session when the client disconnects", async () => {
      let entered!: () => void;
      let ended!: () => void;
      const routeEntered = new Promise<void>((resolve) => {
        entered = resolve;
      });
      const sessionEnded = new Promise<void>((resolve) => {
        ended = resolve;
      });
      onDisconnect = entered;
      session.endSession.mockImplementation(async () => ended());
      const controller = new AbortController();
      const response = fetch(`${url}/disconnect`, { signal: controller.signal });
      await routeEntered;
      controller.abort();
      await expect(response).rejects.toThrow();
      await sessionEnded;
      expect(session.abortTransaction).toHaveBeenCalledOnce();
      expect(session.commitTransaction).not.toHaveBeenCalled();
    });
  });

  it("keeps role authorization when inactive subscriptions are allowed", async () => {
    const err = new AppError(StatusCodes.UNAUTHORIZED, "User not authorized");
    mocks.validateCommunityRole.mockResolvedValue({ isAuthorized: false, err });
    const req = { ctx: { requestSource: "web-app" } } as Request;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
      on: vi.fn(),
    } as unknown as Response;
    const next = vi.fn() as NextFunction;

    await useApiCtx({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: ["owner"] },
    })(req, res, next);

    expect(mocks.validateHttpCommunity).toHaveBeenCalledWith(req, { allowInactiveSubscription: true });
    expect(mocks.validateCommunityRole).toHaveBeenCalledWith(req.ctx, ["owner"]);
    expect(res.status).toHaveBeenCalledWith(StatusCodes.UNAUTHORIZED);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows an authorized owner to proceed when inactive subscriptions are allowed", async () => {
    mocks.validateCommunityRole.mockResolvedValue({ isAuthorized: true });
    const req = { ctx: { requestSource: "web-app" } } as Request;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), on: vi.fn() } as unknown as Response;
    const next = vi.fn() as NextFunction;

    await useApiCtx({
      authenticate: true,
      requireCommunity: true,
      allowInactiveSubscription: true,
      roleConfig: { community: ["owner"] },
    })(req, res, next);

    expect(mocks.authenticateHttp).toHaveBeenCalledWith(req, res);
    expect(mocks.validateCommunityRole).toHaveBeenCalledWith(req.ctx, ["owner"]);
    expect(next).toHaveBeenCalledOnce();
  });
});
