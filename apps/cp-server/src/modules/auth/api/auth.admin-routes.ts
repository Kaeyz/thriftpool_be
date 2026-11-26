import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { AdminOnboardingInputSchema, ForgotPasswordSchema, LoginInputSchema, ResetPasswordSchema } from "../zod/auth.zod";
import { AuthController } from "./auth.controller";
import { useApiCtx } from "@/runtime/http/config";

export const adminAppAuthRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/auth`;

  router.post(
    `${baseRoute}/set-password`,
    validateHttpInput(ResetPasswordSchema, "body"),
    useApiCtx({ authenticate: false }),
    catchHttpError(AuthController.setPassword)
  );

  router.post(
    `${baseRoute}/onboarding`,
    validateHttpInput(AdminOnboardingInputSchema, "body"),
    useApiCtx({ authenticate: false }),
    catchHttpError(AuthController.adminOnboarding)
  );

  router.post(
    `${baseRoute}/login`,
    validateHttpInput(LoginInputSchema, "body"),
    useApiCtx({ authenticate: false }),
    catchHttpError(AuthController.loginWithPassword)
  );

  router.post(
    `${baseRoute}/forgot-password`,
    validateHttpInput(ForgotPasswordSchema, "body"),
    useApiCtx({ authenticate: false }),
    catchHttpError(AuthController.initiateForgot)
  );

  router.get(`${baseRoute}/refresh-token`, catchHttpError(AuthController.refreshAuthToken));
  router.get(`${baseRoute}/me`, useApiCtx({ authenticate: true }), catchHttpError(AuthController.getLoggedInUser));

  return router;
};
