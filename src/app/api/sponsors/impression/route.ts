import { createImpressionHandler } from "@/lib/sponsors/events";
import { supabaseEventDeps } from "@/lib/sponsors/supabaseDeps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    return await createImpressionHandler(supabaseEventDeps())(req);
  } catch {
    return new Response(JSON.stringify({ error: "server_error" }), { status: 500 });
  }
}
