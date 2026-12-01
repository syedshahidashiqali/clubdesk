import { Suspense } from "react";
import { redirect } from "next/navigation";
import ClubdeskApp from "@/components/clubdesk-app";
import { createClient } from "@/lib/supabse/server";
import type { ClubWorkspace } from "@/components/clubdesk-app";

export const instant = false;

export default function Home() {
  const demoMode =
    process.env.CLUBDESK_DEMO_MODE === "true" ||
    (process.env.NODE_ENV !== "production" && process.env.CLUBDESK_DEMO_MODE !== "false");
  if (demoMode) {
    return <ClubdeskApp />;
  }
  return <Suspense fallback={<main className="auth-page"><p>Loading your club workspace...</p></main>}><AuthenticatedWorkspace /></Suspense>;
}

async function AuthenticatedWorkspace() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) {
    console.error("Could not verify workspace session:", userError.message);
    redirect("/auth/login");
  }
  if (!user) redirect("/auth/login");

  const { data: memberships, error } = await supabase
    .from("memberships")
    .select("club_id, clubs(name, slug)")
    .eq("user_id", user.id);
  if (error) {
    console.error("Could not load club memberships:", error.message);
    throw new Error("Unable to load your club workspace.");
  }
  if (!memberships?.length) redirect("/auth/no-club");

  const workspaceClubs: ClubWorkspace[] = memberships.flatMap((membership) => {
    const club = Array.isArray(membership.clubs) ? membership.clubs[0] : membership.clubs;
    if (!club || typeof club.name !== "string" || typeof club.slug !== "string") return [];
    return [{
      id: membership.club_id,
      name: club.name,
      shortName: club.name,
      initials: club.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      color: club.slug === "rietveld" ? "blue" : "mint",
    }];
  });
  if (!workspaceClubs.length) redirect("/auth/no-club");
  return <ClubdeskApp mode="live" workspaceClubs={workspaceClubs} />;
}
