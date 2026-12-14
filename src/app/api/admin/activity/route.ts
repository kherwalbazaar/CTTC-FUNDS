import { NextResponse } from "next/server";
import {
  ApiError,
  listAdminActivityLogs,
  requireAdminFromRequest,
  ServerConfigError,
} from "@/lib/server-admin";

export async function GET() {
  try {
    await requireAdminFromRequest();
    const logs = await listAdminActivityLogs(50);
    return NextResponse.json({ logs }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ServerConfigError) {
      console.error("Admin activity config error:", error.message);
    } else {
      console.error("Admin activity error:", error);
    }
    return NextResponse.json(
      { error: "Unable to load activity logs." },
      { status: 503 }
    );
  }
}
