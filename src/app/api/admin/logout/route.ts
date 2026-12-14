import { NextResponse } from "next/server";
import {
  clearAdminSessionCookie,
  logAdminActivity,
  revokeAdminSessionByToken,
} from "@/lib/server-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      sessionToken?: unknown;
    };
    const loginId = await revokeAdminSessionByToken(body.sessionToken);
    if (loginId) {
      await logAdminActivity({
        loginId,
        action: "admin_logout",
        summary: `Signed out from Admin Panel`,
      });
    }
  } catch (error) {
    console.error("Admin logout error:", error);
  }

  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  clearAdminSessionCookie(response);
  return response;
}
