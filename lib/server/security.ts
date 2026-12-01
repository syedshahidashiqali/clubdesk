import "server-only";

import { createClient } from "@/lib/supabse/server";

export type AppClient = Awaited<ReturnType<typeof createClient>>;
export type AppUser = NonNullable<Awaited<ReturnType<AppClient["auth"]["getUser"]>>["data"]["user"]>;

export async function getAuthenticatedContext() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    console.error("Supabase user verification failed:", error.message);
    throw new Error("Unable to verify your sign-in.");
  }
  if (!data.user) return null;
  return { supabase, user: data.user };
}

export async function getClubRole(
  supabase: AppClient,
  userId: string,
  clubId: string,
): Promise<"admin" | "volunteer" | null> {
  const { data, error } = await supabase
    .from("memberships")
    .select("role")
    .eq("user_id", userId)
    .eq("club_id", clubId)
    .maybeSingle();

  if (error) {
    console.error("Club membership lookup failed:", error.message);
    throw new Error("Unable to verify club access.");
  }
  return data?.role === "admin" || data?.role === "volunteer" ? data.role : null;
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
