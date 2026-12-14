import { NextResponse } from "next/server";
import {
  ApiError,
  attachAdminSessionCookie,
  createAdminSessionForUser,
  getClientIp,
  logAdminActivity,
  requireValidAdminCredentials,
  ServerConfigError,
} from "@/lib/server-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      loginId?: unknown;
      password?: unknown;
    };
    const identity = await requireValidAdminCredentials(
      body.loginId,
      body.password,
      getClientIp(request)
    );
    const grant = await createAdminSessionForUser(identity);
    await logAdminActivity({
      loginId: grant.loginId,
      action: "admin_login",
      summary: `Signed in as ${grant.loginId} (${grant.role})`,
    });

    const response = NextResponse.json(
      {
        authenticated: true,
        loginId: grant.loginId,
        displayName: grant.displayName,
        role: grant.role,
        expiresAt: grant.expiresAt,
      },
      { status: 200 }
    );
    attachAdminSessionCookie(response, grant.token, grant.expiresAt);
    return response;
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ServerConfigError) {
      console.error("Admin login config error:", error.message);
    } else {
      console.error("Admin login error:", error);
    }
    return NextResponse.json(
      { error: "Unable to sign in. Please try again." },
      { status: 503 }
    );
  }
}
