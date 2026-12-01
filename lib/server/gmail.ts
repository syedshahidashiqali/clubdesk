import "server-only";

import { google, type gmail_v1 } from "googleapis";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required to connect Gmail.`);
  return value;
}

export function createGoogleOAuthClient() {
  return new google.auth.OAuth2(
    required("GOOGLE_CLIENT_ID"),
    required("GOOGLE_CLIENT_SECRET"),
    required("GOOGLE_REDIRECT_URI"),
  );
}

export function extractPlainText(part: gmail_v1.Schema$MessagePart | undefined): string {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) {
    return Buffer.from(part.body.data, "base64url").toString("utf8");
  }
  for (const child of part.parts ?? []) {
    const text = extractPlainText(child);
    if (text) return text;
  }
  return "";
}

export function parseSender(value: string) {
  const match = value.match(/^(.*?)\s*<([^<>]+)>$/);
  if (!match) return { name: value.trim(), email: value.trim() };
  return { name: match[1].replace(/^["']|["']$/g, "").trim(), email: match[2].trim() };
}

export const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
