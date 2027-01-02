import { getKeys } from "@/config/keys";

const { appEnv, webAppUrl, adminAppUrl } = getKeys();

const testOrigins = [
  "http://localhost:3000",
  "http://localhost:4000",
  "https://staging-cp-api.up.railway.app",
  webAppUrl,
  adminAppUrl,
];

export const allowedOrigins = appEnv === "prod" ? [webAppUrl, adminAppUrl] : testOrigins;
