import "server-only";

import { signValue, verifySignedValue } from "@/lib/server/encryption";

export type GoogleOAuthState = {
  nonce: string;
  userId: string;
  clubId: string;
  labelName: string;
  expiresAt: number;
};

export function createOAuthState(value: GoogleOAuthState) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${payload}.${signValue(payload)}`;
}

export function readOAuthState(value: string): GoogleOAuthState | null {
  const [payload, signature, ...rest] = value.split(".");
  if (!payload || !signature || rest.length || !verifySignedValue(payload, signature)) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("nonce" in parsed) ||
      typeof parsed.nonce !== "string" ||
      !("userId" in parsed) ||
      typeof parsed.userId !== "string" ||
      !("clubId" in parsed) ||
      typeof parsed.clubId !== "string" ||
      !("labelName" in parsed) ||
      typeof parsed.labelName !== "string" ||
      !("expiresAt" in parsed) ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt < Date.now()
    ) {
      return null;
    }
    return parsed as GoogleOAuthState;
  } catch {
    return null;
  }
}
