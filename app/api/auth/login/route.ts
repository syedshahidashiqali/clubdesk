import bcrypt from "bcryptjs";
import { createSession } from "@/lib/server/auth-session";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskUser } from "@/lib/server/models";
import { isSameOrigin, jsonError } from "@/lib/server/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-origin requests are not allowed.", 403);
  try {
    const payload = await request.json() as unknown;
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("email" in payload) ||
      typeof payload.email !== "string" ||
      !("password" in payload) ||
      typeof payload.password !== "string"
    ) {
      return jsonError("A valid email and password are required.", 400);
    }
    await connectMongo();
    const user = await ClubdeskUser.findOne({ email: payload.email.trim().toLowerCase() });
    if (!user || !await bcrypt.compare(payload.password, user.passwordHash)) {
      return jsonError("Sign-in failed. Check your credentials.", 401);
    }
    await createSession(String(user._id));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Login failed:", error instanceof Error ? error.message : "Unknown login error");
    return jsonError("Unable to sign in.", 500);
  }
}
