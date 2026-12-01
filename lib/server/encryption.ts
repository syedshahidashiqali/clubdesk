import "server-only";

import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

function applicationKey(purpose: string) {
  const configured = process.env.APP_ENCRYPTION_KEY;
  if (!configured) throw new Error("APP_ENCRYPTION_KEY is required for mailbox security.");
  const masterKey = Buffer.from(configured, "base64");
  if (masterKey.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  return Buffer.from(hkdfSync("sha256", masterKey, Buffer.alloc(0), `clubdesk:${purpose}`, 32));
}

export function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", applicationKey("mailbox-token-encryption"), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}

export function decryptSecret(value: string) {
  const [encodedIv, encodedTag, encodedCiphertext, ...unexpected] = value.split(".");
  if (!encodedIv || !encodedTag || !encodedCiphertext || unexpected.length) {
    throw new Error("Stored encrypted value has an invalid format.");
  }
  const decipher = createDecipheriv("aes-256-gcm", applicationKey("mailbox-token-encryption"), Buffer.from(encodedIv, "base64url"));
  decipher.setAuthTag(Buffer.from(encodedTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encodedCiphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function signValue(value: string) {
  return createHmac("sha256", applicationKey("google-oauth-state")).update(value).digest("base64url");
}

export function verifySignedValue(value: string, signature: string) {
  const actual = Buffer.from(signValue(value), "base64url");
  const supplied = Buffer.from(signature, "base64url");
  return actual.length === supplied.length && timingSafeEqual(actual, supplied);
}
