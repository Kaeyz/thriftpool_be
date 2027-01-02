import { createHash } from "node:crypto";
import { extname } from "node:path";
import mongoose, { Types, type ClientSession, type Connection } from "mongoose";
import * as z from "zod";
import { ASSETS } from "../lib/definitions";
import { copyCloudinaryResource, fetchCloudinaryResource } from "../lib/file-upload/cloudinary/cloudinary-resource";
import type { AssetUsage } from "../modules/assets";
import { CreateAssetInputSchema } from "../modules/assets/zod/asset.zod";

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

const mediaMimeTypes: Readonly<Record<string, string>> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  pdf: "application/pdf",
  png: "image/png",
  webp: "image/webp",
};

export async function migrateMediaAsset(
  db: ReturnType<typeof database>,
  session: ClientSession,
  media: NonNullable<ReturnType<typeof mediaFile>>,
  usage: AssetUsage,
  dates: { createdAt: Date; updatedAt: Date },
  community?: string
): Promise<Types.ObjectId> {
  const path = new URL(media.url).pathname;
  const resourceType = path.includes("/raw/upload/") ? "raw" : path.includes("/video/upload/") ? "video" : "image";
  const oldCloudName = requiredEnv("OLD_CLOUDINARY_CLOUD_NAME");
  const oldMeta = await fetchCloudinaryResource(media.fileId, resourceType, {
    cloud_name: oldCloudName,
    api_key: requiredEnv("OLD_CLOUDINARY_API_KEY"),
    api_secret: requiredEnv("OLD_CLOUDINARY_API_SECRET"),
  });
  const meta = await copyCloudinaryResource(oldMeta.secure_url, `legacy/${oldCloudName}/${oldMeta.public_id}`, resourceType, {
    cloud_name: requiredEnv("NEW_CLOUDINARY_CLOUD_NAME"),
    api_key: requiredEnv("NEW_CLOUDINARY_API_KEY"),
    api_secret: requiredEnv("NEW_CLOUDINARY_API_SECRET"),
  });
  const format = (meta.format ?? extname(media.fileName).slice(1)).toLowerCase();
  const mimeType = Object.hasOwn(mediaMimeTypes, format) ? mediaMimeTypes[format] : undefined;
  if (!mimeType) throw new Error(`Unsupported legacy media format: ${format}`);

  const asset = CreateAssetInputSchema.parse({
    category: "community",
    community,
    provider: "cloudinary",
    resourceType,
    filePath: meta.public_id,
    fileName: media.fileName,
    url: meta.secure_url,
    fileSize: meta.bytes,
    mimeType,
    meta,
  });
  const result = await db
    .collection(ASSETS)
    .findOneAndUpdate(
      { provider: asset.provider, filePath: asset.filePath, resourceType: asset.resourceType },
      { $setOnInsert: { ...asset, createdAt: dates.createdAt, updatedAt: dates.updatedAt }, $addToSet: { usages: usage } },
      { upsert: true, returnDocument: "after", session }
    );
  if (!result) throw new Error("Unable to save legacy media asset");
  return result._id;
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
