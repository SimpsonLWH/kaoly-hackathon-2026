// GET /api/email/status: which email mode is live. Booleans only, no secrets, no addresses.
import { NextResponse } from "next/server";
import { emailStatus } from "@/lib/email/config";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(emailStatus(process.env));
}
