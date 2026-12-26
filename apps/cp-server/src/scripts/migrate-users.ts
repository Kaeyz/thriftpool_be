import { Types, type Connection } from "mongoose";
import * as z from "zod";
import { database, inTransaction, mappingId, mediaFile, migrateMediaAsset, objectId, timestamps } from "./migration-common";

const userSchema = z.object({
  _id: objectId,
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.object({ address: z.email(), isVerified: z.boolean().default(false) }),
  isActive: z.boolean().default(true),
  password: z.string().optional(),
  profilePhoto: z.object({ publicId: z.string().optional(), url: z.string().optional() }).optional(),
  ...timestamps,
});

export async function migrateUsers(oldConnection: Connection, newConnection: Connection, source: string) {
  const oldUsers = (await database(oldConnection).collection("users").find().toArray()).map((value) => userSchema.parse(value));
  const db = database(newConnection);
  return inTransaction(newConnection, async (session) => {
    const users = db.collection("users");
    const mappings = db.collection<{ _id: string; targetId: Types.ObjectId }>("legacy_migration_mappings");
    let created = 0;
    let reused = 0;
    for (const oldUser of oldUsers) {
      const key = mappingId(source, "user", oldUser._id);
      const email = oldUser.email.address.toLowerCase();
      const existingMapping = await mappings.findOne({ _id: key }, { session });
      if (existingMapping) {
        if (!(await users.findOne({ _id: existingMapping.targetId }, { session }))) {
          throw new Error(`Mapped user ${oldUser._id} no longer exists`);
        }
        reused++;
        continue;
      }
      const matches = await users.find({ "email.address": email }, { session }).limit(2).toArray();
      if (matches.length > 1) throw new Error(`Multiple destination users match legacy user ${oldUser._id}`);
      let targetId = matches[0]?._id;
      if (!targetId) {
        if (!oldUser.password || !/^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(oldUser.password)) {
          throw new Error(`Legacy user ${oldUser._id} does not have a supported bcrypt password hash`);
        }
        const photo = mediaFile(oldUser.profilePhoto);
        targetId = new Types.ObjectId();
        const profilePhoto = photo
          ? await migrateMediaAsset(
              db,
              session,
              photo,
              { entityName: "user", entityId: targetId.toString(), useCase: "profile" },
              oldUser
            )
          : undefined;
        await users.insertOne(
          {
            _id: targetId,
            firstName: oldUser.firstName,
            lastName: oldUser.lastName,
            email: { address: email, isVerified: oldUser.email.isVerified },
            isSuspended: !oldUser.isActive,
            userType: "user",
            password: oldUser.password,
            notificationPreference: { inApp: true, email: true },
            ...(profilePhoto ? { profilePhoto } : {}),
            createdAt: oldUser.createdAt,
            updatedAt: oldUser.updatedAt,
          },
          { session }
        );
        created++;
      } else {
        reused++;
      }
      await mappings.insertOne({ _id: key, targetId }, { session });
    }
    return { created, reused };
  });
}
