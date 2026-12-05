import { z } from "zod";
import { SponsorDestinationUrl } from "../sponsorUrl";
import { PLACEMENTS, type SponsorCandidate } from "./select";

/**
 * Telemetry restraint: an event row holds the sponsor, the placement, the time, and coarse
 * PAGE context (page kind + the listing's ZIP). No IP, no user agent, no cookie, no user id.
 * The schema is strict, so a client that sends extra fields gets a 400 instead of having
 * them stored.
 */
export const PAGE_KINDS = ["listing", "neighborhood"] as const;

export const ImpressionInput = z
  .object({
    sponsorId: z.string().uuid(),
    placement: z.enum(PLACEMENTS),
    pageKind: z.enum(PAGE_KINDS),
    zip: z.string().regex(/^\d{5}$/),
  })
  .strict();

export interface SponsorEvent {
  eventType: "impression" | "click";
  sponsorId: string;
  placement: (typeof PLACEMENTS)[number];
  pageKind: (typeof PAGE_KINDS)[number];
  zip: string;
  occurredAt: string; // ISO timestamp from the injected clock
}

export interface SponsorEventDeps {
  /** Returns the campaign ONLY if it is approved and live today; otherwise null. */
  getLiveSponsor(id: string): Promise<SponsorCandidate | null>;
  recordEvent(e: SponsorEvent): Promise<void>;
  now(): Date;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** POST /api/sponsors/impression */
export function createImpressionHandler(d: SponsorEventDeps) {
  return async (req: Request): Promise<Response> => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: "invalid_json" });
    }
    const parsed = ImpressionInput.safeParse(body);
    if (!parsed.success) return json(400, { error: "invalid_impression" });
    const sponsor = await d.getLiveSponsor(parsed.data.sponsorId);
    if (!sponsor) return json(404, { error: "sponsor_unavailable" });
    await d.recordEvent({ eventType: "impression", ...parsed.data, occurredAt: d.now().toISOString() });
    return new Response(null, { status: 204 });
  };
}

const ClickQuery = z.object({
  sid: z.string().uuid(),
  placement: z.enum(PLACEMENTS),
  page: z.enum(PAGE_KINDS),
  zip: z.string().regex(/^\d{5}$/),
});

/**
 * GET /api/sponsors/click?sid=…&placement=…&page=…&zip=…
 * The destination is NEVER read from the request. It comes from the approved sponsor
 * record and is re-validated before the redirect, so the route cannot be used as an
 * open redirect and a bad stored URL is not followed.
 */
export function createClickHandler(d: SponsorEventDeps) {
  return async (req: Request): Promise<Response> => {
    const q = Object.fromEntries(new URL(req.url).searchParams);
    const parsed = ClickQuery.safeParse({ sid: q.sid, placement: q.placement, page: q.page, zip: q.zip });
    if (!parsed.success) return json(400, { error: "invalid_click" });
    const sponsor = await d.getLiveSponsor(parsed.data.sid);
    if (!sponsor) return json(404, { error: "sponsor_unavailable" });
    const dest = SponsorDestinationUrl.safeParse(sponsor.destinationUrl);
    if (!dest.success) return json(404, { error: "sponsor_unavailable" });
    await d.recordEvent({
      eventType: "click",
      sponsorId: sponsor.id,
      placement: parsed.data.placement,
      pageKind: parsed.data.page,
      zip: parsed.data.zip,
      occurredAt: d.now().toISOString(),
    });
    return new Response(null, {
      status: 302,
      headers: { Location: dest.data, "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" },
    });
  };
}

/** Build the click href a placement links to. */
export function clickHref(sponsorId: string, placement: string, pageKind: string, zip: string): string {
  const p = new URLSearchParams({ sid: sponsorId, placement, page: pageKind, zip });
  return `/api/sponsors/click?${p.toString()}`;
}
