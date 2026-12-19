// /talk opens the app with the call dialog with Tom (ui/src/voice-call.tsx).
import { redirect } from "next/navigation";

export default function TalkPage() {
  redirect("/?call=tom");
}
