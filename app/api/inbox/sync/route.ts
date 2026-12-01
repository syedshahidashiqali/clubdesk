import { Types } from "mongoose";
import { google } from "googleapis";
import { createGoogleOAuthClient, extractPlainText, parseSender } from "@/lib/server/gmail";
import { analyzeEmail, isRestrictedEmail } from "@/lib/server/ai";
import { encryptSecret, decryptSecret } from "@/lib/server/encryption";
import { getAuthenticatedContext, getClubRole, isSameOrigin, jsonError } from "@/lib/server/security";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskAuditEvent, ClubdeskEmailMessage, ClubdeskMailbox } from "@/lib/server/models";

const MAX_EMAIL_BODY_LENGTH = 24000;
function headerValue(headers: { name?: string | null; value?: string | null }[] | undefined, name: string) {
  return headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}
function cleanText(value: string) {
  return value.replace(/\u0000/g, "").replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, MAX_EMAIL_BODY_LENGTH);
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-origin requests are not allowed.", 403);
  try {
    const context = await getAuthenticatedContext();
    if (!context) return jsonError("Sign in to sync this inbox.", 401);
    const payload = await request.json() as unknown;
    if (typeof payload !== "object" || payload === null || !("clubId" in payload) || typeof payload.clubId !== "string" || !Types.ObjectId.isValid(payload.clubId)) {
      return jsonError("A valid club is required.", 400);
    }
    if (await getClubRole(context.user.id, payload.clubId) !== "admin") {
      return jsonError("A club admin is required to sync its mailbox.", 403);
    }
    await connectMongo();
    const mailbox = await ClubdeskMailbox.findOne({ clubId: payload.clubId }).lean();
    if (!mailbox) return jsonError("Connect a Gmail label before syncing.", 409);

    const oauth = createGoogleOAuthClient();
    oauth.setCredentials({ refresh_token: decryptSecret(mailbox.refreshTokenCiphertext) });
    const gmail = google.gmail({ version: "v1", auth: oauth });
    const listed = await gmail.users.messages.list({ userId: "me", labelIds: [mailbox.gmailLabelId], maxResults: 25 });
    let synced = 0;
    for (const remote of listed.data.messages ?? []) {
      if (!remote.id) continue;
      const { data: message } = await gmail.users.messages.get({ userId: "me", id: remote.id, format: "full" });
      const headers = message.payload?.headers;
      const sender = parseSender(headerValue(headers, "From"));
      const body = cleanText(extractPlainText(message.payload) || message.snippet || "");
      const milliseconds = Number(message.internalDate);
      if (!Number.isFinite(milliseconds) || milliseconds <= 0) continue;
      const result = await ClubdeskEmailMessage.updateOne(
        { mailboxId: mailbox._id, providerMessageId: remote.id },
        {
          $setOnInsert: {
            clubId: mailbox.clubId,
            mailboxId: mailbox._id,
            providerMessageId: remote.id,
            senderName: sender.name.slice(0, 200),
            senderEmail: sender.email.slice(0, 320),
            subject: headerValue(headers, "Subject").slice(0, 998) || "(no subject)",
            receivedAt: new Date(milliseconds),
            snippet: cleanText(message.snippet ?? "").slice(0, 500),
            bodyCiphertext: encryptSecret(body),
            isRestricted: isRestrictedEmail(`${headerValue(headers, "Subject")}\n${body}`),
          },
        },
        { upsert: true },
      );
      if (result.upsertedCount) synced += 1;
    }

    const pending = await ClubdeskEmailMessage.find({ clubId: payload.clubId, analysis: null }).sort({ receivedAt: -1 }).limit(10).lean();
    let analyzed = 0;
    let analysisFailures = 0;
    for (const email of pending) {
      try {
        const analysis = await analyzeEmail({
          subject: email.subject,
          sender: `${email.senderName} <${email.senderEmail}>`,
          body: decryptSecret(email.bodyCiphertext),
          actorId: context.user.id,
        });
        if (!analysis) continue;
        await ClubdeskEmailMessage.updateOne({ _id: email._id, clubId: payload.clubId }, { $set: { analysis } });
        analyzed += 1;
      } catch (error) {
        analysisFailures += 1;
        console.error("AI analysis failed:", String(error));
      }
    }
    await ClubdeskMailbox.updateOne({ _id: mailbox._id }, { $set: { lastSyncedAt: new Date() } });
    await ClubdeskAuditEvent.create({ clubId: payload.clubId, actorId: context.user.id, action: "mailbox_synced" });
    return Response.json({ synced, analyzed, pendingAnalysis: pending.length - analyzed, analysisFailures, aiEnabled: process.env.AI_PROCESSING_ENABLED === "true" });
  } catch (error) {
    console.error("Mailbox sync failed:", error instanceof Error ? error.message : "Unknown sync error");
    return jsonError("Mailbox sync failed. Check the mailbox connection and try again.", 502);
  }
}
