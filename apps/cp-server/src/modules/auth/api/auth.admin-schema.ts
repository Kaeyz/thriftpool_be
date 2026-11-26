import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import {
  AdminOnboardingInputSchema,
  ForgotPasswordSchema,
  LoginInputSchema,
  LoginResponseSchema,
  ResetPasswordSchema,
} from "../zod/auth.zod";

export const AdminAppAuthSchemas = {
  AdminOnboardingInput: z.toJSONSchema(AdminOnboardingInputSchema),
  LoginInput: z.toJSONSchema(LoginInputSchema),
  LoginRes: z.toJSONSchema(HttpResponseSchema(LoginResponseSchema)),
  ResetPasswordInput: z.toJSONSchema(ResetPasswordSchema),
  RefreshTokenRes: z.toJSONSchema(HttpResponseSchema(LoginResponseSchema)),
  ForgotInput: z.toJSONSchema(ForgotPasswordSchema),
  ForgotRes: z.toJSONSchema(HttpResponseSchema()),
};
