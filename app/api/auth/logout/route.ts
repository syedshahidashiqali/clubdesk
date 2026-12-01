import { clearSession } from "@/lib/server/auth-session";
import { jsonError } from "@/lib/server/security";

export async function POST() {
  try {
    await clearSession();
    return Response.json({ ok: true });
  } catch {
    return jsonError("Unable to sign out.", 500);
  }
}
