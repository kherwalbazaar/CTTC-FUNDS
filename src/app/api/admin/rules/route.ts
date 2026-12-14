import { NextResponse } from "next/server";
import {
  ApiError,
  getFundRules,
  logAdminActivity,
  requireAdminFromRequest,
  saveFundRules,
  ServerConfigError,
} from "@/lib/server-admin";

export async function GET() {
  const rules = await getFundRules();
  return NextResponse.json({ rules }, { status: 200 });
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminFromRequest();
    const body = (await request.json().catch(() => ({}))) as {
      interestRatePct?: unknown;
      maxLoanRatioPct?: unknown;
      monthlyCycleLabel?: unknown;
      requireLoanApproval?: unknown;
    };
    const rules = await saveFundRules(
      {
        interestRatePct: Number(body.interestRatePct),
        maxLoanRatioPct: Number(body.maxLoanRatioPct),
        monthlyCycleLabel:
          typeof body.monthlyCycleLabel === "string"
            ? body.monthlyCycleLabel
            : undefined,
        requireLoanApproval: Boolean(body.requireLoanApproval),
      },
      session.loginId
    );
    await logAdminActivity({
      loginId: session.loginId,
      action: "update_fund_rules",
      summary: `Updated fund rules (${rules.interestRatePct}% interest, ${rules.maxLoanRatioPct}% loan cap)`,
    });
    return NextResponse.json({ rules }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ServerConfigError) {
      console.error("Fund rules config error:", error.message);
    } else {
      console.error("Fund rules error:", error);
    }
    return NextResponse.json(
      { error: "Unable to save fund rules." },
      { status: 503 }
    );
  }
}
