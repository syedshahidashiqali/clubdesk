import { Suspense } from "react";
import { redirect } from "next/navigation";
import ClubdeskApp from "@/components/clubdesk-app";
import { getAuthenticatedContext } from "@/lib/server/security";
import { connectMongo } from "@/lib/server/mongodb";
import { ClubdeskClub, ClubdeskMembership } from "@/lib/server/models";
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
  const context = await getAuthenticatedContext();
  if (!context) redirect("/auth/login");
  await connectMongo();
  const memberships = await ClubdeskMembership.find({ userId: context.user.id }).lean();
  if (!memberships.length) redirect("/auth/no-club");
  const clubIds = memberships.map((membership) => membership.clubId);
  const clubs = await ClubdeskClub.find({ _id: { $in: clubIds } }).lean();
  const workspaceClubs: ClubWorkspace[] = clubs.map((club) => ({
    id: String(club._id),
    name: club.name,
    shortName: club.slug === "rietveld" ? "HC Rietveld" : "VV De Zwaluwen",
    initials: club.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
    color: club.slug === "rietveld" ? "blue" : "mint",
  }));
  if (!workspaceClubs.length) redirect("/auth/no-club");
  return <ClubdeskApp mode="live" workspaceClubs={workspaceClubs} />;
}
