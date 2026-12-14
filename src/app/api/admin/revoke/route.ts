import { revokeAdminSessionByToken } from "@/lib/server-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      sessionToken?: unknown;
    };
    await revokeAdminSessionByToken(body.sessionToken);
    return Response.json({ locked: true }, { status: 200 });
  } catch (error) {
    console.error("Admin session revoke error:", error);
    return Response.json({ locked: true }, { status: 200 });
  }
}
