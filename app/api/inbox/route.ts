import { decryptSecret } from "@/lib/server/encryption";
import type { EmailAnalysis } from "@/lib/server/ai";
import { Types } from "mongoose";
import { getAuthenticatedContext, getClubRole, jsonError } from "@/lib/server/security";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskEmailDraft, ClubdeskEmailMessage } from "@/lib/server/models";

function dateParts(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Stored email has an invalid received time.");
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  return {
    date: `${parts.find((part) => part.type === "day")?.value} ${parts.find((part) => part.type === "month")?.value}`,
    time: `${parts.find((part) => part.type === "hour")?.value}:${parts.find((part) => part.type === "minute")?.value}`,
  };
}

export async function GET(request: Request) {
  const clubId = new URL(request.url).searchParams.get("clubId") ?? "";
  try {
    const context = await getAuthenticatedContext();
    if (!context) return jsonError("Sign in to view this inbox.", 401);

    if (!Types.ObjectId.isValid(clubId)) return jsonError("A valid club is required.", 400);
    if (!(await getClubRole(context.user.id, clubId))) {
      return jsonError("You do not have access to this club.", 403);
    }
    await connectMongo();
    const messages = await ClubdeskEmailMessage.find({ clubId }).sort({ receivedAt: -1 }).limit(100).lean();
    const emailIds = messages.map((message) => message._id);
    const drafts = await ClubdeskEmailDraft.find({ emailId: { $in: emailIds } }).lean();
    const draftMap = new Map(drafts.map((draft) => [String(draft.emailId), draft]));
    const emails = messages.map((message) => {
      const { date, time } = dateParts(message.receivedAt.toISOString());
      const analysis = message.analysis as EmailAnalysis | null;
      const draft = draftMap.get(String(message._id));
      return {
        id: String(message._id),
        clubId: String(message.clubId),
        from: message.senderName || message.senderEmail,
        email: message.senderEmail,
        subject: message.subject,
        date,
        time,
        category: analysis?.category ?? "Unprocessed",
        urgency: analysis?.urgency ?? "Normal",
        summary: analysis?.summary ?? "This message has not been processed yet.",
        details: analysis?.details ?? [],
        body: decryptSecret(message.bodyCiphertext),
        reply: draft?.body ?? analysis?.reply ?? "",
        unread: !message.isRead,
        approved: draft?.status === "approved",
        privacy: message.isRestricted
          ? "Restricted message. Only authorized club administrators can access it."
          : undefined,
      };
    });

    return Response.json({ emails });
  } catch (error) {
    console.error("Inbox request failed:", error instanceof Error ? error.message : "Unknown inbox error");
    return jsonError("Unable to load the club inbox.", 500);
  }
}
