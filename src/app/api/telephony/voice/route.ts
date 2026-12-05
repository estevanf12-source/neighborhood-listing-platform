import { createVoiceHandler } from "@/lib/telephony/handler";
import { getDeps } from "@/lib/telephony/config";
import { fallbackResponse } from "@/lib/telephony/twiml";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(req: Request) {
  try {
    return await createVoiceHandler(getDeps())(req);
  } catch {
    // Caller must never hear a dead line: answer with static fallback TwiML.
    return new Response(fallbackResponse(), {
      status: 200,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    });
  }
}
// Every method goes through the handler so non-POST gets a 405 + Allow header.
export { handle as POST, handle as GET, handle as PUT, handle as PATCH, handle as DELETE };
