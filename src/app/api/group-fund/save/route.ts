import {
  ApiError,
  logAdminActivity,
  requireAdminFromRequest,
  saveGroupFundTransaction,
  ServerConfigError,
} from "@/lib/server-admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      state?: unknown;
      sessionToken?: unknown;
      expectedUpdatedAt?: unknown;
    };

    const session = await requireAdminFromRequest(body.sessionToken);
    const updatedAt = await saveGroupFundTransaction(
      body.state,
      body.expectedUpdatedAt ?? null
    );
    await logAdminActivity({
      loginId: session.loginId,
      action: "save_fund_state",
      summary: "Updated group fund records",
    });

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
