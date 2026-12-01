import { Types } from "mongoose";
import { getAuthenticatedContext, getClubRole, isSameOrigin, jsonError } from "@/lib/server/security";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskAuditEvent, ClubdeskEmailDraft, ClubdeskEmailMessage } from "@/lib/server/models";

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
      !Types.ObjectId.isValid(payload.emailId) ||
      !("body" in payload) ||
      typeof payload.body !== "string" ||
      payload.body.length > 10_000 ||
      !("status" in payload) ||
      (payload.status !== "draft" && payload.status !== "approved")
    ) {
      return jsonError("A valid reply draft is required.", 400);
    }

    await connectMongo();
    const email = await ClubdeskEmailMessage.findById(payload.emailId).lean();
    if (!email) return jsonError("Email not found.", 404);
    const clubId = String(email.clubId);
    if (!(await getClubRole(context.user.id, clubId))) {
      return jsonError("You do not have access to this email.", 403);
    }

    const status = payload.status;
    await ClubdeskEmailDraft.updateOne(
      { emailId: email._id },
      {
        $set: {
          clubId,
          body: payload.body,
          status,
          createdBy: context.user.id,
          approvedBy: status === "approved" ? context.user.id : null,
        },
      },
      { upsert: true },
    );
    await ClubdeskAuditEvent.create({
      clubId,
      actorId: context.user.id,
      emailId: email._id,
      action: status === "approved" ? "draft_approved" : "draft_saved",
    });

    return Response.json({ status });
  } catch (error) {
    console.error("Draft update failed:", error instanceof Error ? error.message : "Unknown draft error");
    return jsonError("Unable to save the reply draft.", 500);
  }
}
