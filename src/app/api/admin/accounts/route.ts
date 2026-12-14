import { NextResponse } from "next/server";
import {
  ApiError,
  createOrUpdateAdminAccount,
  deleteSecondaryAdminAccount,
  listAdminAccounts,
  logAdminActivity,
  requireAdminFromRequest,
  ServerConfigError,
} from "@/lib/server-admin";

function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ServerConfigError) {
    console.error("Admin accounts config error:", error.message);
  } else {
    console.error("Admin accounts error:", error);
  }
  return NextResponse.json(
    { error: "Unable to process administrator account request." },
    { status: 503 }
  );
}

export async function GET() {
  try {
    await requireAdminFromRequest();
    const accounts = await listAdminAccounts();
    return NextResponse.json({ accounts }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminFromRequest();
    const body = (await request.json().catch(() => ({}))) as {
      loginId?: unknown;
      displayName?: unknown;
      password?: unknown;
      role?: unknown;
    };
    const account = await createOrUpdateAdminAccount({
      loginId: String(body.loginId ?? ""),
      displayName: String(body.displayName ?? ""),
      password: String(body.password ?? ""),
      role: body.role === "Super Admin" ? "Super Admin" : "Admin",
    });
    await logAdminActivity({
      loginId: session.loginId,
      action: "manage_admin_account",
      summary: `Created/updated admin account '${account.loginId}' (${account.role})`,
    });
    return NextResponse.json({ account }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdminFromRequest();
    const body = (await request.json().catch(() => ({}))) as {
      loginId?: unknown;
    };
    const loginId = String(body.loginId ?? "");
    await deleteSecondaryAdminAccount(loginId);
    await logAdminActivity({
      loginId: session.loginId,
      action: "remove_admin_account",
      summary: `Removed admin account '${loginId}'`,
    });
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
