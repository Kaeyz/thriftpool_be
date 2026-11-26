import mongoose from "mongoose";
const { Schema, model, models } = mongoose;
const options = {
  timestamps: { createdAt: true, updatedAt: true },
  versionKey: false,
};

const currencies = ["naira", "euro", "dollar", "pounds"];

const UserSchema = new Schema(
  {
    firstName: String,
    lastName: String,
    profilePhoto: {
      publicId: String,
      url: String,
      type: { type: String },
    },
    email: {
      address: { type: String, unique: true, lowercase: true },
      isVerified: { type: Boolean, default: false },
    },
    isActive: { type: Boolean, default: true },
    hasPin: { type: Boolean, default: false },
    userType: { type: String, enum: ["user"] },
    token: String,
    tokenExpires: Number,
    password: String,
    pin: String,
  },
  options
);

UserSchema.index({
  firstName: "text",
  lastName: "text",
  "email.address": "text",
});
UserSchema.index({ firstName: 1 });
UserSchema.index({ lastName: 1 });

const PoolSchema = new Schema(
  {
    name: String,
    description: String,
    amount: String,
    currency: { type: String, enum: currencies },
    maxNoOfUsers: Number,
    adminId: String,
    paymentInterval: { type: String, enum: ["monthly", "weekly"] },
    members: [
      {
        user: { type: Schema.Types.ObjectId, ref: "users" },
        invitationEmail: String,
        position: Number,
        membershipStatus: {
          type: String,
          enum: ["invited", "accepted", "rejected"],
        },
        accountDetails: Schema.Types.Mixed,
      },
    ],
    poolState: {
      type: String,
      enum: ["initiated", "ongoing", "completed"],
    },
    poolStartDate: Date,
  },
  options
);

PoolSchema.index({ name: "text" });

const ContributionSchema = new Schema(
  {
    pool: { type: Schema.Types.ObjectId, ref: "pools" },
    user: { type: Schema.Types.ObjectId, ref: "users" },
    amount: String,
    currency: { type: String, enum: currencies },
    memberInvitationId: String,
    contributionNumber: Number,
    status: { type: String, enum: ["scheduled", "ongoing", "completed"] },
  },
  options
);

const PaymentSchema = new Schema(
  {
    pool: { type: Schema.Types.ObjectId, ref: "pools" },
    contribution: { type: Schema.Types.ObjectId, ref: "contributions" },
    payer: { type: Schema.Types.ObjectId, ref: "users" },
    receiver: { type: Schema.Types.ObjectId, ref: "users" },
    amount: String,
    currency: { type: String, enum: currencies },
    status: { type: String, enum: ["uploaded", "approved"] },
    photo: {
      type: { type: String },
      publicId: String,
      url: String,
    },
  },
  options
);

export const User = models.users || model("users", UserSchema);
export const Pool = models.pools || model("pools", PoolSchema);
export const Contribution = models.contributions || model("contributions", ContributionSchema);
export const Payment = models.payments || model("payments", PaymentSchema);

export type Currency = "naira" | "euro" | "pounds" | "dollar";

export type EuroAccount = {
  iban: string;
  bic: string;
  accountName: string;
};

export type NairaAccount = {
  bankName: string;
  accountNumber: string;
  accountName: string;
};

type GBPBankDetails = {
  accountName: string;
  sortCode: string; // e.g., "12-34-56"
  accountNumber: string; // usually 8 digits
  bankName?: string;
  bankAddress?: string;
  iban?: string; // required if sending from outside the UK
  swiftCode?: string; // required if sending internationally
};

type USDBankDetails = {
  accountName: string;
  routingNumber: string; // 9-digit ABA number
  accountNumber: string;
  bankName?: string;
  bankAddress?: string;
  swiftCode?: string; // required for international transfers
};
