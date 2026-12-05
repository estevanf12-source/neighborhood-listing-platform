import "server-only";
import { createPublicClient } from "../db/server";
import type { SponsorEventDeps } from "./events";
import type { Placement, SponsorCandidate } from "./select";

type Row = {
  id: string;
  business_name: string;
  tagline: string | null;
  tier: SponsorCandidate["tier"];
  status: SponsorCandidate["status"];
  start_date: string;
  end_date: string;
  placements: Placement[];
  service_zips: string[];
  latitude: number | null;
  longitude: number | null;
  destination_url: string;
};

export const toCandidate = (r: Row): SponsorCandidate => ({
  id: r.id,
  businessName: r.business_name,
  tagline: r.tagline,
  tier: r.tier,
  status: r.status,
  startDate: r.start_date,
  endDate: r.end_date,
  placements: r.placements,
  serviceZips: r.service_zips,
  latitude: r.latitude,
  longitude: r.longitude,
  destinationUrl: r.destination_url,
});

/** Candidates for one page: the SQL function only pre-filters (status, dates, placement, area). */
export async function fetchCandidates(placement: Placement, zip: string, lat: number | null, lng: number | null, radiusMiles = 5) {
  const { data, error } = await createPublicClient().rpc("get_sponsor_candidates", {
    p_placement: placement,
    p_zip: zip,
    p_lat: lat,
    p_lng: lng,
    p_radius_miles: radiusMiles,
  });
  if (error) throw new Error("sponsor_candidates_failed");
  return (data as Row[]).map(toCandidate);
}

export function supabaseEventDeps(): SponsorEventDeps {
  const db = createPublicClient(); // anon: RLS only exposes live campaigns and allows event inserts
  return {
    async getLiveSponsor(id) {
      const { data, error } = await db.rpc("get_live_sponsor", { p_id: id });
      if (error || !data || (data as Row[]).length === 0) return null;
      return toCandidate((data as Row[])[0]);
    },
    async recordEvent(e) {
      const { error } = await db.from("sponsor_events").insert({
        event_type: e.eventType,
        sponsor_id: e.sponsorId,
        placement: e.placement,
        page_kind: e.pageKind,
        zip: e.zip,
        occurred_at: e.occurredAt,
      });
      if (error) throw new Error("sponsor_event_insert_failed");
    },
    now: () => new Date(),
  };
}
