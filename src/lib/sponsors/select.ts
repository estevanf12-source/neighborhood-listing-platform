import { z } from "zod";
import { SponsorDestinationUrl } from "../sponsorUrl";

/**
 * Contextual sponsor selection.
 *
 * Inputs are ONLY the page's context (which property / ZIP / placement / day) and the
 * candidate campaigns. There is no field for the visitor: no user id, IP, location,
 * device, age, family status, or any other trait. The context schema is `.strict()`,
 * so a caller cannot pass one in by accident.
 *
 * selectSponsor() is pure: no clock, no randomness, no I/O. The same input always
 * gives the same output, which is what makes it testable and explainable.
 */

export const PLACEMENTS = ["listing_sidebar", "neighborhood_page"] as const;
export type Placement = (typeof PLACEMENTS)[number];

export const TIER_RANK = { PLATINUM: 3, GOLD: 2, SILVER: 1 } as const;
export type Tier = keyof typeof TIER_RANK;
export type CampaignStatus = "PENDING" | "APPROVED" | "REJECTED" | "PAUSED";

/** Public columns of sponsor_campaigns (internal_notes is never selected). */
export interface SponsorCandidate {
  id: string;
  businessName: string;
  tagline: string | null;
  tier: Tier;
  status: CampaignStatus;
  startDate: string; // YYYY-MM-DD, inclusive
  endDate: string; // YYYY-MM-DD, inclusive
  placements: Placement[];
  serviceZips: string[];
  latitude: number | null;
  longitude: number | null;
  destinationUrl: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Format AND calendar check: "2026-02-30" has the right shape but is not a real day. */
export function isRealDate(s: string): boolean {
  if (!ISO_DATE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Page context. Strict: unknown keys (e.g. visitor traits) are rejected. */
export const SelectionContextSchema = z
  .object({
    propertyId: z.string().min(1).max(64),
    placement: z.enum(PLACEMENTS),
    zip: z.string().regex(/^\d{5}$/, "zip must be 5 digits"),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    today: z.string().refine(isRealDate, "today must be a real YYYY-MM-DD date"),
    radiusMiles: z.number().min(0).max(25).default(5),
  })
  .strict();
export type SelectionContext = z.input<typeof SelectionContextSchema>;

export type MatchType = "exact_zip" | "nearby";

export type RejectReason =
  | "not_approved"
  | "wrong_placement"
  | "not_started"
  | "expired"
  | "bad_date_range"
  | "unsafe_destination"
  | "outside_area"
  | "duplicate_id";

export interface Decision {
  sponsorId: string;
  eligible: boolean;
  reason?: RejectReason;
  matchType?: MatchType;
  distanceMiles?: number;
  rotationKey?: number;
}

export type SelectionResult =
  | { kind: "sponsor"; sponsor: SponsorCandidate; matchType: MatchType; distanceMiles: number | null; decisions: Decision[] }
  | { kind: "house"; reason: "no_eligible_sponsor"; decisions: Decision[] };

/** Great-circle distance in miles (same formula as the SQL migration). */
export function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(r(lat2 - lat1) / 2) ** 2 +
    Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(a));
}

/** FNV-1a 32-bit hash: tiny, dependency-free, identical on every machine. */
export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Stable rotation key. Tied sponsors are ordered by hash(property|placement|day|sponsor):
 * the same page on the same day always shows the same sponsor, while different
 * properties and different days spread exposure across tied sponsors.
 */
export function rotationKey(ctx: { propertyId: string; placement: string; today: string }, sponsorId: string): number {
  return fnv1a(`${ctx.propertyId}|${ctx.placement}|${ctx.today}|${sponsorId}`);
}

/** Today's date in America/Los_Angeles, for callers that hold a real clock. */
export function todayInLosAngeles(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Apply the eligibility rules to one candidate, in the documented order. */
export function evaluate(ctx: z.output<typeof SelectionContextSchema>, c: SponsorCandidate): Decision {
  const no = (reason: RejectReason): Decision => ({ sponsorId: c.id, eligible: false, reason });

  // Rule 1: approved and active (PENDING, REJECTED and PAUSED are all out).
  if (c.status !== "APPROVED") return no("not_approved");
  // Rule 2: booked for this placement.
  if (!c.placements.includes(ctx.placement)) return no("wrong_placement");
  // Rule 3: inside the campaign window, inclusive on both ends (string compare is safe for YYYY-MM-DD).
  if (!isRealDate(c.startDate) || !isRealDate(c.endDate) || c.endDate < c.startDate) return no("bad_date_range");
  if (ctx.today < c.startDate) return no("not_started");
  if (ctx.today > c.endDate) return no("expired");
  // Rule 4: the stored destination is still safe (defense in depth; it was validated on submit too).
  if (!SponsorDestinationUrl.safeParse(c.destinationUrl).success) return no("unsafe_destination");
  // Rule 5: geography. Exact ZIP first; otherwise within the radius of the property.
  const haveCoords =
    ctx.latitude !== null && ctx.longitude !== null && c.latitude !== null && c.longitude !== null;
  const distance = haveCoords ? haversineMiles(ctx.latitude!, ctx.longitude!, c.latitude!, c.longitude!) : undefined;
  if (c.serviceZips.includes(ctx.zip)) {
    return { sponsorId: c.id, eligible: true, matchType: "exact_zip", distanceMiles: distance };
  }
  if (distance !== undefined && distance <= ctx.radiusMiles) {
    return { sponsorId: c.id, eligible: true, matchType: "nearby", distanceMiles: distance };
  }
  return no("outside_area");
}

/**
 * Pick at most one sponsor. Tie-break order (documented in docs/sponsor-selection.md):
 *   1. match type (exact ZIP before nearby): local relevance beats spend
 *   2. tier (PLATINUM > GOLD > SILVER)
 *   3. stable rotation key (lower hash first)
 *   4. sponsor id (lexical), a final guard so the order is always total
 */
export function selectSponsor(context: SelectionContext, candidates: SponsorCandidate[]): SelectionResult {
  const ctx = SelectionContextSchema.parse(context);
  // Duplicate ids mean the data is corrupt: we cannot know which copy was approved,
  // so every copy is rejected instead of guessing (found by AI adversarial review).
  const seen = new Map<string, number>();
  for (const c of candidates) seen.set(c.id, (seen.get(c.id) ?? 0) + 1);
  const decisions = candidates.map((c): Decision => {
    if (seen.get(c.id)! > 1) return { sponsorId: c.id, eligible: false, reason: "duplicate_id" };
    const d = evaluate(ctx, c);
    return d.eligible ? { ...d, rotationKey: rotationKey(ctx, c.id) } : d;
  });

  const byId = new Map(candidates.map((c) => [c.id, c]));
  const eligible = decisions.filter((d) => d.eligible);
  if (eligible.length === 0) return { kind: "house", reason: "no_eligible_sponsor", decisions };

  eligible.sort((a, b) => {
    const ca = byId.get(a.sponsorId)!;
    const cb = byId.get(b.sponsorId)!;
    return (
      Number(a.matchType === "nearby") - Number(b.matchType === "nearby") ||
      TIER_RANK[cb.tier] - TIER_RANK[ca.tier] ||
      a.rotationKey! - b.rotationKey! ||
      (a.sponsorId < b.sponsorId ? -1 : a.sponsorId > b.sponsorId ? 1 : 0)
    );
  });

  const win = eligible[0];
  return {
    kind: "sponsor",
    sponsor: byId.get(win.sponsorId)!,
    matchType: win.matchType!,
    distanceMiles: win.distanceMiles === undefined ? null : Math.round(win.distanceMiles * 100) / 100,
    decisions,
  };
}

/** Shown when no sponsor is eligible. It is our own message, not an ad, so it is labeled that way. */
export const HOUSE_MESSAGE = {
  label: "From Neighborhood Listing Platform",
  title: "Local businesses: reach neighbors near this home",
  body: "Sponsor spots are shown by ZIP code only, never by who is browsing.",
  href: "/advertise",
} as const;
