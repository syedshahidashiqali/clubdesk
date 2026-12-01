import { getAuthenticatedContext, getClubRole, isSameOrigin, jsonError, UUID_PATTERN } from "@/lib/server/security";

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-origin requests are not allowed.", 403);
  if (Number(request.headers.get("content-length") ?? 0) > 16_384) return jsonError("Draft is too large.", 413);

  try {
    const context = await getAuthenticatedContext();
    if (!context) return jsonError("Sign in to save a reply.", 401);

    const payload: unknown = await request.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("emailId" in payload) ||
      typeof payload.emailId !== "string" ||
      !UUID_PATTERN.test(payload.emailId) ||
      !("body" in payload) ||
      typeof payload.body !== "string" ||
      payload.body.length > 10_000 ||
      !("status" in payload) ||
      (payload.status !== "draft" && payload.status !== "approved")
    ) {
      return jsonError("A valid reply draft is required.", 400);
    }

    const { data: email, error: emailError } = await context.supabase
      .from("email_messages")
      .select("id, club_id")
      .eq("id", payload.emailId)
      .maybeSingle();
    if (emailError) {
      console.error("Could not verify target email:", emailError.message);
      return jsonError("Unable to verify this email.", 500);
    }
    if (!email) return jsonError("Email not found.", 404);
    if (!(await getClubRole(context.supabase, context.user.id, email.club_id))) {
      return jsonError("You do not have access to this email.", 403);
    }

    const status = payload.status;
    const { error } = await context.supabase.from("email_drafts").upsert(
      {
        email_id: email.id,
        club_id: email.club_id,
        body: payload.body,
        status,
        created_by: context.user.id,
        approved_by: status === "approved" ? context.user.id : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "email_id" },
    );
    if (error) {
      console.error("Could not save reply draft:", error.message);
      return jsonError("Unable to save the reply draft.", 500);
    }

    const { error: auditError } = await context.supabase.from("audit_events").insert({
      club_id: email.club_id,
      actor_id: context.user.id,
      email_id: email.id,
      action: status === "approved" ? "draft_approved" : "draft_saved",
    });
    if (auditError) console.error("Could not write draft audit event:", auditError.message);

    return Response.json({ status });
  } catch (error) {
    console.error("Draft update failed:", error instanceof Error ? error.message : "Unknown draft error");
    return jsonError("Unable to save the reply draft.", 500);
  }
}
