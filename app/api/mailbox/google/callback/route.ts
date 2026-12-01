import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createGoogleOAuthClient } from "@/lib/server/gmail";
import { encryptSecret } from "@/lib/server/encryption";
import { readOAuthState } from "@/lib/server/oauth-state";
import { getAuthenticatedContext, getClubRole } from "@/lib/server/security";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskAuditEvent, ClubdeskMailbox } from "@/lib/server/models";

function returnToApp(request: NextRequest, result: "connected" | "failed") {
  const url = new URL(`/auth/mailbox/${result}`, request.url);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const storedState = cookieStore.get("clubdesk-google-oauth-state")?.value;
  cookieStore.delete("clubdesk-google-oauth-state");

  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const providerError = request.nextUrl.searchParams.get("error");
  if (providerError || !state || !storedState || state !== storedState || !code) {
    return returnToApp(request, "failed");
  }

  const oauthState = readOAuthState(state);
  const context = await getAuthenticatedContext();
  if (!oauthState || !context || context.user.id !== oauthState.userId) {
    return returnToApp(request, "failed");
  }
  const role = await getClubRole(context.user.id, oauthState.clubId);
  if (role !== "admin") return returnToApp(request, "failed");

  try {
    const oauth = createGoogleOAuthClient();
    const { tokens } = await oauth.getToken(code);
    if (!tokens.refresh_token) {
      throw new Error("Google did not return a refresh token; reconnect and grant offline access.");
    }
    oauth.setCredentials(tokens);
    const { google } = await import("googleapis");
    const gmail = google.gmail({ version: "v1", auth: oauth });
    const [{ data: profile }, { data: labelList }] = await Promise.all([
      gmail.users.getProfile({ userId: "me" }),
      gmail.users.labels.list({ userId: "me" }),
    ]);
    const matchingLabel = labelList.labels?.find((label) => label.name === oauthState.labelName && label.id);
    if (!profile.emailAddress || !matchingLabel?.id) {
      throw new Error("The mailbox account or requested Gmail label could not be verified.");
    }

    await connectMongo();
    await ClubdeskMailbox.updateOne(
      { clubId: oauthState.clubId },
      {
        $set: {
          provider: "google",
          accountEmail: profile.emailAddress,
          gmailLabelId: matchingLabel.id,
          refreshTokenCiphertext: encryptSecret(tokens.refresh_token),
          connectedBy: context.user.id,
        },
      },
      { upsert: true },
    );
    await ClubdeskAuditEvent.create({ clubId: oauthState.clubId, actorId: context.user.id, action: "mailbox_connected" });
    return returnToApp(request, "connected");
  } catch (error) {
    console.error("Gmail OAuth callback failed:", error instanceof Error ? error.message : "Unknown OAuth error");
    return returnToApp(request, "failed");
  }
}
