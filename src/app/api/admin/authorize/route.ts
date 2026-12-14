import {
  ApiError,
  createAdminSession,
  getClientIp,
  requireValidPin,
  ServerConfigError,
} from "@/lib/server-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      pin?: unknown;
    };
    await requireValidPin(body.pin, getClientIp(request));
    const grant = await createAdminSession();
    return Response.json(grant, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ServerConfigError) {
      console.error("Admin PIN authorization server config error:", error.message);
    } else {
      console.error("Admin PIN authorization error:", error);
    }
    return Response.json(
      { error: "Unable to verify PIN. Please try again." },
      { status: 503 }
    );
  }
}
