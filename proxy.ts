import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabse/proxy";

export async function proxy(request: NextRequest) {
  const demoMode =
    process.env.CLUBDESK_DEMO_MODE === "true" ||
    (process.env.NODE_ENV !== "production" && process.env.CLUBDESK_DEMO_MODE !== "false");
  if (demoMode) {
    return NextResponse.next({ request });
  }
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
