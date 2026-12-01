import "server-only";

import { Types } from "mongoose";
import { readSession } from "@/lib/server/auth-session";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskMembership, ClubdeskUser } from "@/lib/server/models";

export async function getAuthenticatedContext() {
  const session = await readSession();
  if (!session?.userId || !Types.ObjectId.isValid(session.userId)) return null;
  await connectMongo();
  const user = await ClubdeskUser.findById(session.userId).lean();
  if (!user) return null;
  return { user: { id: String(user._id), email: user.email, name: user.name } };
}

export async function getClubRole(
  userId: string,
  clubId: string,
): Promise<"admin" | "volunteer" | null> {
  if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(clubId)) return null;
  await connectMongo();
  const membership = await ClubdeskMembership.findOne({ userId, clubId }).lean();
  if (!membership) {
    const alternate = await ClubdeskMembership.collection.findOne({
      userId: new Types.ObjectId(userId),
      clubId: new Types.ObjectId(clubId),
    });
    if (alternate?.role === "admin" || alternate?.role === "volunteer") {
      return alternate.role;
    }
  }
  return membership?.role === "admin" || membership?.role === "volunteer" ? membership.role : null;
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
