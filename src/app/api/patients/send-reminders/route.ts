import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runCrmReminders } from "@/lib/crm-reminders";

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runCrmReminders();
  return NextResponse.json(result, { status: "error" in result ? 500 : 200 });
}
