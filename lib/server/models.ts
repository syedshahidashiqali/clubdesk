import "server-only";

import mongoose, { InferSchemaType, Model } from "mongoose";

const clubSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, enum: ["zwaluwen", "rietveld"] },
  name: { type: String, required: true },
}, { timestamps: true });

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, required: true, default: "Club volunteer" },
}, { timestamps: true });

const membershipSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskUser", required: true, index: true },
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskClub", required: true, index: true },
  role: { type: String, required: true, enum: ["admin", "volunteer"] },
}, { timestamps: true });
membershipSchema.index({ userId: 1, clubId: 1 }, { unique: true });

const mailboxSchema = new mongoose.Schema({
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskClub", required: true, unique: true, index: true },
  provider: { type: String, required: true, enum: ["google"], default: "google" },
  accountEmail: { type: String, required: true },
  gmailLabelId: { type: String, required: true },
  refreshTokenCiphertext: { type: String, required: true },
  connectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskUser", required: true },
  lastSyncedAt: Date,
}, { timestamps: true });

const emailMessageSchema = new mongoose.Schema({
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskClub", required: true, index: true },
  mailboxId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskMailbox", required: true },
  providerMessageId: { type: String, required: true },
  senderName: { type: String, default: "" },
  senderEmail: { type: String, default: "" },
  subject: { type: String, default: "(no subject)" },
  receivedAt: { type: Date, required: true, index: true },
  snippet: { type: String, default: "" },
  bodyCiphertext: { type: String, required: true },
  analysis: { type: mongoose.Schema.Types.Mixed, default: null },
  isRestricted: { type: Boolean, default: false },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });
emailMessageSchema.index({ clubId: 1, receivedAt: -1 });
emailMessageSchema.index({ mailboxId: 1, providerMessageId: 1 }, { unique: true });

const emailDraftSchema = new mongoose.Schema({
  emailId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskEmailMessage", required: true, unique: true },
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskClub", required: true, index: true },
  body: { type: String, required: true, maxlength: 10000 },
  status: { type: String, required: true, enum: ["draft", "approved"], default: "draft" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskUser", required: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskUser", default: null },
}, { timestamps: true });

const auditEventSchema = new mongoose.Schema({
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskClub", required: true, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskUser", required: true },
  emailId: { type: mongoose.Schema.Types.ObjectId, ref: "ClubdeskEmailMessage", default: null },
  action: { type: String, required: true, enum: ["draft_saved", "draft_approved", "mailbox_connected", "mailbox_synced"] },
}, { timestamps: true });

export type ClubDocument = InferSchemaType<typeof clubSchema>;
export type UserDocument = InferSchemaType<typeof userSchema>;

export const ClubdeskClub = mongoose.models.ClubdeskClub as Model<ClubDocument> || mongoose.model("ClubdeskClub", clubSchema);
export const ClubdeskUser = mongoose.models.ClubdeskUser as Model<UserDocument> || mongoose.model("ClubdeskUser", userSchema);
export const ClubdeskMembership = mongoose.models.ClubdeskMembership || mongoose.model("ClubdeskMembership", membershipSchema);
export const ClubdeskMailbox = mongoose.models.ClubdeskMailbox || mongoose.model("ClubdeskMailbox", mailboxSchema);
export const ClubdeskEmailMessage = mongoose.models.ClubdeskEmailMessage || mongoose.model("ClubdeskEmailMessage", emailMessageSchema);
export const ClubdeskEmailDraft = mongoose.models.ClubdeskEmailDraft || mongoose.model("ClubdeskEmailDraft", emailDraftSchema);
export const ClubdeskAuditEvent = mongoose.models.ClubdeskAuditEvent || mongoose.model("ClubdeskAuditEvent", auditEventSchema);
