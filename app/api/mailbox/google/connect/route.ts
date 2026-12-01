import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createGoogleOAuthClient, GMAIL_READONLY_SCOPE } from "@/lib/server/gmail";
import { createOAuthState } from "@/lib/server/oauth-state";
import { Types } from "mongoose";
import { getAuthenticatedContext, getClubRole } from "@/lib/server/security";

export async function GET(request: NextRequest) {
  const context = await getAuthenticatedContext();
  if (!context) return NextResponse.redirect(new URL("/auth/login", request.url));

  const clubId = request.nextUrl.searchParams.get("clubId") ?? "";
  const labelName = request.nextUrl.searchParams.get("label")?.trim() ?? "";
  if (!Types.ObjectId.isValid(clubId) || !labelName || labelName.length > 100 || /[\u0000-\u001f]/.test(labelName)) {
    return NextResponse.json({ error: "Choose a valid Gmail label and club." }, { status: 400 });
  }

  const role = await getClubRole(context.user.id, clubId);
  if (role !== "admin") {
    return NextResponse.json({ error: "A club admin is required to connect a mailbox." }, { status: 403 });
  }

  let oauth: ReturnType<typeof createGoogleOAuthClient>;
  try {
    oauth = createGoogleOAuthClient();
  } catch (error) {
    console.error("Google OAuth configuration is incomplete:", error instanceof Error ? error.message : "Unknown configuration error");
    return NextResponse.json({ error: "Gmail OAuth is not configured on this server." }, { status: 503 });
  }

  const state = createOAuthState({
    nonce: randomBytes(24).toString("base64url"),
    userId: context.user.id,
    clubId,
    labelName,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  const cookieStore = await cookies();
  cookieStore.set("clubdesk-google-oauth-state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/mailbox/google/callback",
    maxAge: 600,
  });

  const url = oauth.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [GMAIL_READONLY_SCOPE],
    state,
  });
  return NextResponse.redirect(url);
}
