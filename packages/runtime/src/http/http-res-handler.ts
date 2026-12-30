import type { AppServiceResponse } from "@packages/core/res-config";
import { AppError, StatusCodes } from "@packages/core/res-config";
import type { Request, Response } from "express";

type TransactionLocals = { finishDbTransaction?: (commit: boolean) => Promise<void> };

export const logTransactionError = (error: unknown) => {
  // eslint-disable-next-line no-console
  console.error("HTTP database transaction failed:", error);
};

async function finishDbTransaction(res: Response, commit: boolean) {
  const locals: TransactionLocals | undefined = res.locals;
  await locals?.finishDbTransaction?.(commit);
}

export async function sendHttpError(res: Response, err: AppError) {
  try {
    await finishDbTransaction(res, false);
  } catch (transactionError) {
    logTransactionError(transactionError);
    err = new AppError(StatusCodes.INTERNAL_SERVER_ERROR, "Database transaction failed");
  }
  // eslint-disable-next-line no-console
  if (!err.errorCode || err.errorCode === StatusCodes.INTERNAL_SERVER_ERROR) console.log({ err });
  if (res.destroyed || res.writableEnded) return res;
  return res.status(err?.errorCode || 500).json(err);
}

export const catchHttpError = (fn: (req: Request, res: Response) => Promise<unknown>) => {
  return (req: Request, res: Response) => {
    return fn(req, res).catch((err: AppError) => sendHttpError(res, err));
  };
};

interface HttpRouterResponse<T> extends AppServiceResponse<T> {
  statusCode: StatusCodes;
}

export const successResponse: HttpRouterResponse<object | null> = {
  statusCode: 200,
  data: null,
  message: "Operation Successful",
};

export const getApiSuccessResponse = async <T>(res: Response, serviceResponse: T) => {
  const response = { ...successResponse, ...serviceResponse };
  await finishDbTransaction(res, response.statusCode >= 200 && response.statusCode < 300);
  if (res.destroyed || res.writableEnded) return res;
  return res.status(response.statusCode).json(response);
};

export const routeNotFound: HttpRouterResponse<null> = {
  statusCode: 404,
  data: null,
  message: "Route not found",
};

export const appIsLive: HttpRouterResponse<null> = {
  statusCode: 200,
  data: null,
  message: "App is live",
};
