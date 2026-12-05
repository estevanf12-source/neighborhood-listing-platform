import { createClickHandler } from "@/lib/sponsors/events";
import { supabaseEventDeps } from "@/lib/sponsors/supabaseDeps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    return await createClickHandler(supabaseEventDeps())(req);
  } catch {
    // Never fall back to a URL from the request: send the visitor home instead.
    return new Response(null, { status: 302, headers: { Location: "/" } });
  }
}
