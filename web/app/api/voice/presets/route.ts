import type { NextRequest } from "next/server";
import { jsonWithSession } from "@/lib/store/http";
import { MIN_STAFF_MESSAGES, staffPresets } from "@/lib/voice/profile";
import { voiceSession } from "@/lib/voice/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return jsonWithSession(
    {
      min_messages: MIN_STAFF_MESSAGES,
      sources: [
        { source: "custom", label: "Describe the voice", input: "description" },
        { source: "samples", label: "Paste 3-10 writing examples", input: "samples" },
        { source: "staff", label: "Write like a Brévane staff member", input: "staff_id" },
      ],
      staff: staffPresets(),
    },
    voiceSession(req),
  );
}
