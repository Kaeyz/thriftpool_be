import { AppError, StatusCodes } from "@packages/core/res-config";
import { logTransactionError } from "@packages/runtime/http";
import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { authenticateHttp, validateHttpCommunity } from "./http-headers";
import { authorizeAdmin } from "@/lib/ctx/auth";
import type { AuthorizeRoleRes } from "@/lib/ctx/ctx.types";
import { validateCommunityRole } from "@/modules/communities/services/community.ctx";
import type { ISUser } from "@/modules/users/common/user.dto";

type BaseCtxConfig = {
  authenticate?: boolean;
  requireCommunity?: boolean;
  allowInactiveSubscription?: boolean;
  dbTransaction?: boolean;
  roleConfig?: { community?: string[]; admin?: string[] };
};

type CtxConfig = BaseCtxConfig | ((req: Request) => BaseCtxConfig);

export const useApiCtx = (config: CtxConfig) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const resolvedConfig: BaseCtxConfig = typeof config === "function" ? config(req) : config;

    try {
      const { dbTransaction, authenticate, requireCommunity, allowInactiveSubscription, roleConfig } = resolvedConfig;
      let user: ISUser | null = null;
      if (authenticate) user = await authenticateHttp(req, res);
      if ((authenticate && req.ctx.requestSource === "admin-app") || roleConfig?.admin) {
        if (!user) throw new AppError(StatusCodes.UNAUTHORIZED, "User must be an admin");
        await authorizeAdmin(user, roleConfig?.admin);
      }

      let authorizeCommunityRes: AuthorizeRoleRes | null = null;

      if (requireCommunity) {
        await validateHttpCommunity(req, { allowInactiveSubscription });
        if (roleConfig?.community) authorizeCommunityRes = await validateCommunityRole(req.ctx, roleConfig.community);
      }

      const communityAuthorized = authorizeCommunityRes !== null && authorizeCommunityRes?.isAuthorized === true;
      if (!communityAuthorized) {
        if (roleConfig?.community && authorizeCommunityRes) throw authorizeCommunityRes?.err;
      }

      if (dbTransaction && !req.ctx.session) {
        const session = await mongoose.startSession();
        if (res.destroyed || res.writableEnded) {
          await session.endSession();
          return;
        }
        try {
          session.startTransaction();
        } catch (error) {
          try {
            await session.endSession();
          } catch (cleanupError) {
            logTransactionError(cleanupError);
          }
          throw error;
        }
        req.ctx = { ...req.ctx, session };
        let finalization: Promise<void> | undefined;
        const finishTransaction = (commit: boolean) => {
          finalization ??= (async () => {
            try {
              if (commit) await session.commitTransaction();
              else await session.abortTransaction();
            } catch (error) {
              if (commit && session.inTransaction()) {
                try {
                  await session.abortTransaction();
                } catch (abortError) {
                  logTransactionError(abortError);
                }
              }
              throw error;
            } finally {
              await session.endSession();
            }
          })();
          return finalization;
        };
        res.locals.finishDbTransaction = finishTransaction;
        res.on("finish", () => {
          if (!finalization) {
            void finishTransaction(res.statusCode >= 200 && res.statusCode < 300).catch(logTransactionError);
          }
        });
        res.on("close", () => {
          if (!res.writableFinished && !finalization) void finishTransaction(false).catch(logTransactionError);
        });
      }
      next();
    } catch (err) {
      if (res.destroyed || res.writableEnded) {
        logTransactionError(err);
        return;
      }
      let response: AppError;
      response = new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Unknown error");
      if (err instanceof Error) response = new AppError(StatusCodes.INTERNAL_SERVER_ERROR, err.message);
      if (err instanceof AppError) response = err;
      return res.status(response.errorCode).json(response);
    }
  };
};
