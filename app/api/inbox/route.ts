import { decryptSecret } from "@/lib/server/encryption";
import type { EmailAnalysis } from "@/lib/server/ai";
import { getAuthenticatedContext, getClubRole, jsonError, UUID_PATTERN } from "@/lib/server/security";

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

    if (!UUID_PATTERN.test(clubId)) return jsonError("A valid club is required.", 400);
    if (!(await getClubRole(context.supabase, context.user.id, clubId))) {
      return jsonError("You do not have access to this club.", 403);
    }

    const { data: messages, error } = await context.supabase
      .from("email_messages")
      .select("id, club_id, sender_name, sender_email, subject, received_at, snippet, body_ciphertext, analysis, is_read, is_restricted")
      .eq("club_id", clubId)
      .order("received_at", { ascending: false })
      .limit(100);
    if (error) {
      console.error("Could not load club inbox:", error.message);
      return jsonError("Unable to load the club inbox.", 500);
    }

    const emailIds = (messages ?? []).map((message) => message.id);
    const { data: drafts, error: draftError } = emailIds.length
      ? await context.supabase.from("email_drafts").select("email_id, body, status").in("email_id", emailIds)
      : { data: [], error: null };
    if (draftError) {
      console.error("Could not load email drafts:", draftError.message);
      return jsonError("Unable to load inbox drafts.", 500);
    }
    const draftMap = new Map((drafts ?? []).map((draft) => [draft.email_id, draft]));

    const emails = (messages ?? []).map((message) => {
      const { date, time } = dateParts(message.received_at);
      const analysis = message.analysis as EmailAnalysis | null;
      const draft = draftMap.get(message.id);
      return {
        id: message.id,
        clubId: message.club_id,
        from: message.sender_name || message.sender_email,
        email: message.sender_email,
        subject: message.subject,
        date,
        time,
        category: analysis?.category ?? "Unprocessed",
        urgency: analysis?.urgency ?? "Normal",
        summary: analysis?.summary ?? "This message has not been processed yet.",
        details: analysis?.details ?? [],
        body: decryptSecret(message.body_ciphertext),
        reply: draft?.body ?? analysis?.reply ?? "",
        unread: !message.is_read,
        approved: draft?.status === "approved",
        privacy: message.is_restricted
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
