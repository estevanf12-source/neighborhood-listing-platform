import { test } from "node:test";
import assert from "node:assert/strict";
import { selectSponsor, rotationKey, type SponsorCandidate } from "../src/lib/sponsors/select";
import { SPONSORS, TODAY, DEMO_PROPERTIES } from "../src/lib/sponsors/fixtures";

const ctx = (over: Partial<Parameters<typeof selectSponsor>[0]> = {}) => ({
  propertyId: "prop-001",
  placement: "listing_sidebar" as const,
  zip: "90032",
  latitude: 34.08,
  longitude: -118.185,
  today: TODAY,
  ...over,
});
const byId = (id: string) => SPONSORS.find((s) => s.id === id)!;
const HILLSIDE = "11111111-1111-4111-8111-111111111111";
const SUNRISE = "22222222-2222-4222-8222-222222222222";
const FITNESS = "33333333-3333-4333-8333-333333333333";
const reasonOf = (r: ReturnType<typeof selectSponsor>, id: string) => r.decisions.find((d) => d.sponsorId === id)?.reason;

test("exact ZIP match: only 90032 sponsors can win for a 90032 listing", () => {
  const r = selectSponsor(ctx(), SPONSORS);
  assert.equal(r.kind, "sponsor");
  if (r.kind !== "sponsor") return;
  assert.equal(r.matchType, "exact_zip");
  assert.ok([HILLSIDE, SUNRISE].includes(r.sponsor.id));
});

test("nearby match: no exact ZIP sponsor, one within the radius wins as 'nearby'", () => {
  // 90041 has no sponsor of its own; Main Street Fitness is ~1 mile away.
  const r = selectSponsor(ctx({ zip: "90041", latitude: 34.075, longitude: -118.22 }), [byId(FITNESS)]);
  assert.equal(r.kind, "sponsor");
  if (r.kind !== "sponsor") return;
  assert.equal(r.sponsor.id, FITNESS);
  assert.equal(r.matchType, "nearby");
  assert.ok(r.distanceMiles! <= 5);
});

test("exact ZIP beats a higher-tier sponsor that is only nearby", () => {
  const r = selectSponsor(ctx({ propertyId: "prop-002", zip: "90031", latitude: 34.072, longitude: -118.208 }), SPONSORS);
  assert.equal(r.kind === "sponsor" && r.sponsor.id, FITNESS); // SILVER exact over GOLD nearby
});

test("inactive sponsors are excluded: PAUSED and PENDING", () => {
  const r = selectSponsor(ctx(), SPONSORS);
  assert.equal(reasonOf(r, "44444444-4444-4444-8444-444444444444"), "not_approved");
  assert.equal(reasonOf(r, "99999999-9999-4999-8999-999999999999"), "not_approved");
});

test("expired and not-yet-started campaigns are excluded", () => {
  const r = selectSponsor(ctx(), SPONSORS);
  assert.equal(reasonOf(r, "55555555-5555-4555-8555-555555555555"), "expired");
  assert.equal(reasonOf(r, "66666666-6666-4666-8666-666666666666"), "not_started");
});

test("date window is inclusive on both ends", () => {
  const one: SponsorCandidate = { ...byId(HILLSIDE), startDate: "2026-12-05", endDate: "2026-12-05" };
  assert.equal(selectSponsor(ctx(), [one]).kind, "sponsor");
  assert.equal(selectSponsor(ctx({ today: "2026-12-04" }), [one]).kind, "house");
  assert.equal(selectSponsor(ctx({ today: "2026-12-06" }), [one]).kind, "house");
});

test("wrong placement and unsafe stored URL are excluded", () => {
  const r = selectSponsor(ctx(), SPONSORS);
  assert.equal(reasonOf(r, "88888888-8888-4888-8888-888888888888"), "wrong_placement");
  assert.equal(reasonOf(r, "77777777-7777-4777-8777-777777777777"), "unsafe_destination");
});

test("tie: same match type and tier -> same winner every run and in any input order", () => {
  const first = selectSponsor(ctx(), SPONSORS);
  for (let i = 0; i < 25; i++) {
    const shuffled = [...SPONSORS].sort(() => (i % 2 ? 1 : -1)).reverse();
    const again = selectSponsor(ctx(), shuffled);
    assert.equal(again.kind === "sponsor" && again.sponsor.id, first.kind === "sponsor" && first.sponsor.id);
  }
  // The winner is the tied sponsor with the lower rotation key.
  const expected = rotationKey(ctx(), HILLSIDE) < rotationKey(ctx(), SUNRISE) ? HILLSIDE : SUNRISE;
  assert.equal(first.kind === "sponsor" && first.sponsor.id, expected);
});

test("tie: stable rotation spreads exposure across properties/days", () => {
  const winners = new Set<string>();
  for (let n = 0; n < 20; n++) {
    const r = selectSponsor(ctx({ propertyId: `prop-${100 + n}` }), SPONSORS);
    if (r.kind === "sponsor") winners.add(r.sponsor.id);
  }
  assert.deepEqual([...winners].sort(), [HILLSIDE, SUNRISE].sort());
});

test("no match: far-away ZIP falls back to the house message", () => {
  const p = DEMO_PROPERTIES[2];
  const r = selectSponsor(ctx({ propertyId: p.propertyId, zip: p.zip, latitude: p.latitude, longitude: p.longitude }), SPONSORS);
  assert.equal(r.kind, "house");
});

test("empty candidate list falls back to the house message", () => {
  assert.equal(selectSponsor(ctx(), []).kind, "house");
});

test("missing coordinates: exact ZIP still works, nearby is impossible", () => {
  const noCoords = ctx({ latitude: null, longitude: null });
  assert.equal(selectSponsor(noCoords, SPONSORS).kind, "sponsor");
  assert.equal(selectSponsor({ ...noCoords, zip: "90041" }, SPONSORS).kind, "house");
});

test("no profiling: the context rejects visitor traits and invalid input", () => {
  assert.throws(() => selectSponsor({ ...ctx(), visitorAge: 34 } as never, SPONSORS));
  assert.throws(() => selectSponsor({ ...ctx(), ip: "203.0.113.9" } as never, SPONSORS));
  assert.throws(() => selectSponsor(ctx({ zip: "9003" }), SPONSORS));
  assert.throws(() => selectSponsor(ctx({ today: "12/05/2026" }), SPONSORS));
});

// ---- Added from AI adversarial review (ChatGPT, Dec 5 2026; see AI log entry 2) ----

test("AI-1: impossible calendar dates are rejected; real leap day is accepted", () => {
  const a = byId(HILLSIDE);
  const r = selectSponsor(ctx(), [{ ...a, startDate: "2026-02-30" }]);
  assert.equal(reasonOf(r, HILLSIDE), "bad_date_range");
  assert.throws(() => selectSponsor(ctx({ today: "2026-02-30" }), [a]));
  assert.throws(() => selectSponsor(ctx({ today: "2026-13-01" }), [a]));
  const leap = { ...a, startDate: "2028-02-29", endDate: "2028-03-31" };
  assert.equal(selectSponsor(ctx({ today: "2028-02-29" }), [leap]).kind, "sponsor");
});

test("AI-2: duplicate sponsor ids are rejected instead of returning the wrong copy", () => {
  const a = byId(HILLSIDE);
  const r = selectSponsor(ctx(), [a, { ...a, status: "PENDING" }]);
  assert.equal(r.kind, "house");
  assert.ok(r.decisions.every((d) => d.reason === "duplicate_id"));
  // A different, unique sponsor still wins when duplicates are present.
  const r2 = selectSponsor(ctx(), [a, { ...a, status: "PENDING" }, byId(SUNRISE)]);
  assert.equal(r2.kind === "sponsor" && r2.sponsor.id, SUNRISE);
});

test("AI-3: exact ZIP is eligible even when the sponsor is far away", () => {
  const far = { ...byId(HILLSIDE), latitude: 34.3, longitude: -118.5 }; // ~23 mi
  const r = selectSponsor(ctx(), [far]);
  assert.equal(r.kind === "sponsor" && r.matchType, "exact_zip");
});

test("AI-4: radius boundary is inclusive (identical point, radius 0)", () => {
  const same = { ...byId(FITNESS), latitude: 34.075, longitude: -118.22 };
  const at = selectSponsor(ctx({ zip: "90041", latitude: 34.075, longitude: -118.22, radiusMiles: 0 }), [same]);
  assert.equal(at.kind === "sponsor" && at.matchType, "nearby");
  const off = selectSponsor(ctx({ zip: "90041", latitude: 34.0751, longitude: -118.22, radiusMiles: 0 }), [same]);
  assert.equal(off.kind, "house");
});

test("AI-5: empty serviceZips can still match as nearby", () => {
  const noZips = { ...byId(FITNESS), serviceZips: [] };
  const r = selectSponsor(ctx({ zip: "90041", latitude: 34.075, longitude: -118.22 }), [noZips]);
  assert.equal(r.kind === "sponsor" && r.matchType, "nearby");
});
