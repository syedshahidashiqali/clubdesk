import { google } from "googleapis";
import { createGoogleOAuthClient, extractPlainText, parseSender } from "@/lib/server/gmail";
import { analyzeEmail, isRestrictedEmail } from "@/lib/server/ai";
import { encryptSecret, decryptSecret } from "@/lib/server/encryption";
import { getAuthenticatedContext, getClubRole, isSameOrigin, jsonError, UUID_PATTERN } from "@/lib/server/security";

const MAX_EMAIL_BODY_LENGTH = 24_000;

function headerValue(headers: { name?: string | null; value?: string | null }[] | undefined, name: string) {
  return headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function cleanText(value: string) {
  return value
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, MAX_EMAIL_BODY_LENGTH);
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-origin requests are not allowed.", 403);
  if (Number(request.headers.get("content-length") ?? 0) > 1024) return jsonError("Request is too large.", 413);

  try {
    const context = await getAuthenticatedContext();
    if (!context) return jsonError("Sign in to sync this inbox.", 401);

    const payload: unknown = await request.json();
    if (typeof payload !== "object" || payload === null || !("clubId" in payload) || typeof payload.clubId !== "string" || !UUID_PATTERN.test(payload.clubId)) {
      return jsonError("A valid club is required.", 400);
    }
    const clubId = payload.clubId;
    const role = await getClubRole(context.supabase, context.user.id, clubId);
    if (role !== "admin") return jsonError("A club admin is required to sync its mailbox.", 403);

    const { data: mailbox, error: mailboxError } = await context.supabase
      .from("mailboxes")
      .select("id, gmail_label_id, refresh_token_ciphertext")
      .eq("club_id", clubId)
      .maybeSingle();
    if (mailboxError) {
      console.error("Could not read Gmail connection:", mailboxError.message);
      return jsonError("Unable to read the mailbox connection.", 500);
    }
    if (!mailbox) return jsonError("Connect a Gmail label before syncing.", 409);

    const oauth = createGoogleOAuthClient();
    oauth.setCredentials({ refresh_token: decryptSecret(mailbox.refresh_token_ciphertext) });
    const gmail = google.gmail({ version: "v1", auth: oauth });
    const listed = await gmail.users.messages.list({
      userId: "me",
      labelIds: [mailbox.gmail_label_id],
      maxResults: 25,
    });
    const remoteMessages = listed.data.messages ?? [];
    const rows = [];

    for (const remote of remoteMessages) {
      if (!remote.id) continue;
      const { data: message } = await gmail.users.messages.get({
        userId: "me",
        id: remote.id,
        format: "full",
      });
      const headers = message.payload?.headers;
      const sender = parseSender(headerValue(headers, "From"));
      const body = cleanText(extractPlainText(message.payload) || message.snippet || "");
      const receivedMilliseconds = Number(message.internalDate);
      if (!Number.isFinite(receivedMilliseconds) || receivedMilliseconds <= 0) {
        console.warn("Skipping Gmail message with invalid received time:", remote.id);
        continue;
      }

      rows.push({
        club_id: clubId,
        mailbox_id: mailbox.id,
        provider_message_id: remote.id,
        sender_name: sender.name.slice(0, 200),
        sender_email: sender.email.slice(0, 320),
        subject: headerValue(headers, "Subject").slice(0, 998) || "(no subject)",
        received_at: new Date(receivedMilliseconds).toISOString(),
        snippet: cleanText(message.snippet ?? "").slice(0, 500),
        body_ciphertext: encryptSecret(body),
        is_restricted: isRestrictedEmail(`${headerValue(headers, "Subject")}\n${body}`),
      });
    }

    if (rows.length) {
      const { error } = await context.supabase
        .from("email_messages")
        .upsert(rows, { onConflict: "mailbox_id,provider_message_id", ignoreDuplicates: true });
      if (error) {
        console.error("Could not persist synced messages:", error.message);
        return jsonError("Gmail was read, but the inbox could not be updated.", 500);
      }
    }

    const { data: pending, error: pendingError } = await context.supabase
      .from("email_messages")
      .select("id, subject, sender_name, sender_email, body_ciphertext")
      .eq("club_id", clubId)
      .is("analysis", null)
      .order("received_at", { ascending: false })
      .limit(10);
    if (pendingError) {
      console.error("Could not list unprocessed messages:", pendingError.message);
      return jsonError("Messages synced, but pending analysis could not be loaded.", 500);
    }

    let analyzed = 0;
    let analysisFailures = 0;
    for (const email of pending ?? []) {
      try {
        const analysis = await analyzeEmail({
          subject: email.subject,
          sender: `${email.sender_name} <${email.sender_email}>`,
          body: decryptSecret(email.body_ciphertext),
          actorId: context.user.id,
        });
        if (!analysis) continue;
        const { error } = await context.supabase
          .from("email_messages")
          .update({ analysis })
          .eq("id", email.id)
          .eq("club_id", clubId);
        if (error) throw new Error(`Could not save AI analysis: ${error.message}`);
        analyzed += 1;
      } catch (error) {
        analysisFailures += 1;
        console.error("AI analysis failed for email:", email.id, error instanceof Error ? error.message : "Unknown analysis error");
      }
    }

    const { error: lastSyncError } = await context.supabase
      .from("mailboxes")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", mailbox.id);
    if (lastSyncError) {
      console.error("Could not update mailbox sync timestamp:", lastSyncError.message);
      return jsonError("Messages synced, but the sync status could not be updated.", 500);
    }
    const { error: auditError } = await context.supabase.from("audit_events").insert({
      club_id: clubId,
      actor_id: context.user.id,
      action: "mailbox_synced",
    });
    if (auditError) console.error("Could not write mailbox sync audit event:", auditError.message);

    return Response.json({
      synced: rows.length,
      analyzed,
      pendingAnalysis: (pending ?? []).length - analyzed,
      analysisFailures,
      aiEnabled: process.env.AI_PROCESSING_ENABLED === "true",
    });
  } catch (error) {
    console.error("Mailbox sync failed:", error instanceof Error ? error.message : "Unknown sync error");
    return jsonError("Mailbox sync failed. Check the mailbox connection and try again.", 502);
  }
}
