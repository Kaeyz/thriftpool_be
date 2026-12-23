/* eslint-disable no-console */
import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { getKeys } from "./keys";

const { mongoUri, appEnv } = getKeys();

const IDLE_TIMEOUT = 3 * 60 * 1000;

let connecting: Promise<typeof mongoose> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let activeUsers = 0;

export class DB {
  static async connectDB() {
    // Cancel pending disconnection
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }

    // Ensure an existing connection is reused
    if (mongoose.connection.readyState === 1) {
      activeUsers++;
      return mongoose;
    }

    // Reuse an ongoing connection attempt
    if (!connecting) {
      const dbUrl = `${mongoUri}/community-server-${appEnv}`;

      connecting = mongoose.connect(dbUrl, {
        minPoolSize: 0,
        maxPoolSize: 5,
        maxIdleTimeMS: 10000,
        serverSelectionTimeoutMS: 10000,
      });
    }

    try {
      await connecting;
      activeUsers++;

      console.log("Connected to Database Successfully");

      return mongoose;
    } catch (err) {
      console.error("Database connection error:", err);
      throw err;
    } finally {
      connecting = null;
    }
  }

  static disconnectDB() {
    activeUsers = Math.max(0, activeUsers - 1);

    if (activeUsers > 0) return;

    if (idleTimer) clearTimeout(idleTimer);

    idleTimer = setTimeout(() => {
      if (activeUsers === 0) {
        void mongoose
          .disconnect()
          .then(() => {
            console.log("Database disconnected due to inactivity.");
          })
          .catch((err) => {
            console.error("Database disconnect error:", err);
          });
      }
    }, IDLE_TIMEOUT);
  }

  static async shutdown() {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (connecting) await connecting;
    await mongoose.disconnect();
    activeUsers = 0;
  }

  static async dbMiddleware(req: Request, res: Response, next: NextFunction) {
    try {
      await DB.connectDB();

      let released = false;

      const release = () => {
        if (released) return;
        released = true;
        DB.disconnectDB();
      };

      res.on("finish", release);
      res.on("close", release);

      next();
    } catch (error) {
      next(error);
    }
  }
}
