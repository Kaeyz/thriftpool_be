import { catchHttpError, validateHttpInput } from "@packages/runtime/http";
import type { Router } from "express";
import { InvoiceParamsSchema, InvoicesQueryInputSchema } from "../zod/invoice.zod";
import { InvoiceController } from "./invoice.controller";
import { allCommunityMembers } from "@/lib/definitions/roles";
import { useApiCtx } from "@/runtime/http/config/http-context";

export const webAppInvoiceRouter = (rootPath: string, router: Router) => {
  const baseRoute = `${rootPath}/invoices`;
  const communityMembers = useApiCtx({
    authenticate: true,
    requireCommunity: true,
    roleConfig: { community: allCommunityMembers },
  });

  router.get(
    `${baseRoute}/me`,
    communityMembers,
    validateHttpInput(InvoicesQueryInputSchema, "query"),
    catchHttpError(InvoiceController.getMyInvoices)
  );
  router.get(
    baseRoute,
    communityMembers,
    validateHttpInput(InvoicesQueryInputSchema, "query"),
    catchHttpError(InvoiceController.getInvoices)
  );
  router.get(
    `${baseRoute}/:id`,
    communityMembers,
    validateHttpInput(InvoiceParamsSchema, "params"),
    catchHttpError(InvoiceController.getInvoice)
  );
  return router;
};
