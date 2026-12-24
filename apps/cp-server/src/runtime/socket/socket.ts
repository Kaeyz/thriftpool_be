import { Socket } from "@packages/runtime/socket";
import { allowedOrigins } from "../http/config/cors-config";

export const socketService = new Socket({
  cors: { origin: allowedOrigins, credentials: true },
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    callback(null, !origin || allowedOrigins.includes(origin));
  },
});
