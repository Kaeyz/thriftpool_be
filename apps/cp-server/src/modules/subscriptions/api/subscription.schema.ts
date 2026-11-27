import { HttpResponseSchema } from "@packages/core/validation";
import * as z from "zod";
import {
  ISSubscriptionSchema,
  SubscriptionInputSchema,
  SubscriptionQueryResponse,
  WebAppSubscriptionInputSchema,
} from "../common/subscription.zod";

export const AdminAppSubscriptionSchemas = {
  CreateSubscriptionRS: z.toJSONSchema(HttpResponseSchema(ISSubscriptionSchema)),
  GetSubscriptionRS: z.toJSONSchema(HttpResponseSchema(ISSubscriptionSchema)),
  GetSubscriptionsRS: z.toJSONSchema(HttpResponseSchema(SubscriptionQueryResponse)),
  SubscriptionInput: z.toJSONSchema(SubscriptionInputSchema),
};

export const WebAppSubscriptionSchemas = {
  CreateSubscriptionRS: z.toJSONSchema(HttpResponseSchema(ISSubscriptionSchema)),
  GetSubscriptionsRS: z.toJSONSchema(HttpResponseSchema(SubscriptionQueryResponse)),
  WebAppSubscriptionInput: z.toJSONSchema(WebAppSubscriptionInputSchema),
};
