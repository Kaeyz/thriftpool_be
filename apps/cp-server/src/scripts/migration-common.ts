import { createHash } from "node:crypto";
import mongoose, { Types, type ClientSession, type Connection } from "mongoose";
import * as z from "zod";

export const objectId = z.instanceof(Types.ObjectId);
export const timestamps = { createdAt: z.date(), updatedAt: z.date() };
export const currencySchema = z.enum(["naira", "euro", "dollar", "pounds"]);
export type LegacyCurrency = z.infer<typeof currencySchema>;
export const currencies = { naira: "NGN", euro: "EUR", dollar: "USD", pounds: "GBP" } as const;

export function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export function parseId(value: string, name: string): Types.ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value)) throw new Error(`${name} must be a MongoDB ObjectId`);
  return new Types.ObjectId(value);
}

export function amount(value: string, name: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value))
    throw new Error(`${name} must be a non-negative decimal with at most two decimal places`);
  const result = Number(value);
  if (!Number.isSafeInteger(Math.round(result * 100))) throw new Error(`${name} is too large`);
  return result;
}

export function mediaFile(photo?: {
  publicId?: string;
  url?: string;
}): { fileId: string; fileName: string; url: string } | undefined {
  if (!photo || (!photo.publicId && !photo.url)) return undefined;
  if (!photo.publicId || !photo.url) throw new Error("Legacy media must have a publicId and URL");
  const url = new URL(photo.url);
  const fileName = decodeURIComponent(url.pathname.split("/").pop() || "");
  if (!fileName || !["http:", "https:"].includes(url.protocol)) throw new Error("Invalid legacy media URL");
  return { fileId: photo.publicId, fileName, url: photo.url };
}

export function sourceKey(uri: string, dbName: string): string {
  const authority = uri
    .replace(/^mongodb(?:\+srv)?:\/\//i, "")
    .split("/")[0]
    .split("@")
    .pop();
  if (!authority) throw new Error("Invalid OLD_DATABASE_URI");
  return createHash("sha256").update(`${authority.toLowerCase()}/${dbName}`).digest("hex");
}

export function database(connection: Connection) {
  if (!connection.db) throw new Error("Database connection is not ready");
  return connection.db;
}

export function mappingId(source: string, kind: "user" | "pool", id: Types.ObjectId): string {
  return `${source}:${kind}:${id.toHexString()}`;
}

export async function connectDatabases() {
  const oldUri = requiredEnv("OLD_DATABASE_URI");
  const newUri = requiredEnv("NEW_DATABASE_URI");
  const oldConnection = mongoose.createConnection();
  const newConnection = mongoose.createConnection();
  try {
    await oldConnection.openUri(oldUri);
    await newConnection.openUri(newUri);
    if (oldConnection.host === newConnection.host && oldConnection.name === newConnection.name) {
      throw new Error("Old and new databases must be different");
    }
    return { oldConnection, newConnection, source: sourceKey(oldUri, database(oldConnection).databaseName) };
  } catch (error) {
    await Promise.all([oldConnection.close(), newConnection.close()]);
    throw error;
  }
}

export async function inTransaction<T>(connection: Connection, operation: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await connection.startSession();
  try {
    const result = await session.withTransaction(() => operation(session));
    if (result === undefined) throw new Error("Transaction did not return a result");
    return result;
  } finally {
    await session.endSession();
  }
}
