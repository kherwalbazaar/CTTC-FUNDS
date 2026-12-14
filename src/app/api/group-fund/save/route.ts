import {
  ApiError,
  getClientIp,
  requireValidAdminSession,
  requireValidPin,
  saveGroupFundTransaction,
  ServerConfigError,
} from "@/lib/server-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      state?: unknown;
      sessionToken?: unknown;
      pin?: unknown;
      expectedUpdatedAt?: unknown;
    };

    if (
      typeof body.sessionToken === "string" &&
      body.sessionToken.length > 0
    ) {
      await requireValidAdminSession(body.sessionToken);
    } else if (typeof body.pin === "string" && body.pin.length > 0) {
      await requireValidPin(body.pin, getClientIp(request));
    } else {
      throw new ApiError(401, "Admin authorization required.");
    }

    const updatedAt = await saveGroupFundTransaction(
      body.state,
      body.expectedUpdatedAt ?? null
    );
    return Response.json({ updatedAt }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ServerConfigError) {
      console.error("Group fund save server config error:", error.message);
    } else {
      console.error("Group fund save error:", error);
    }
    return Response.json(
      { error: "Unable to save changes. Please try again." },
      { status: 503 }
    );
  }
}
