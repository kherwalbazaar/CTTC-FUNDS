import { NextResponse } from "next/server";
import { getServerAdminSession } from "@/lib/server-admin";

export async function GET() {
  const session = await getServerAdminSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  return NextResponse.json(
    {
      authenticated: true,
      loginId: session.loginId,
      displayName: session.displayName,
      role: session.role,
      expiresAt: session.expiresAt,
    },
    { status: 200 }
  );
}
