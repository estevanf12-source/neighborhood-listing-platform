import { test } from "node:test";
import assert from "node:assert/strict";
import { createClickHandler, createImpressionHandler, type SponsorEvent } from "../src/lib/sponsors/events";
import { SPONSORS } from "../src/lib/sponsors/fixtures";

const LIVE = "11111111-1111-4111-8111-111111111111";
const UNSAFE = "77777777-7777-4777-8777-777777777777";
const PAUSED = "44444444-4444-4444-8444-444444444444";

function deps() {
  const events: SponsorEvent[] = [];
  return {
    events,
    d: {
      // Mirrors get_live_sponsor(): only APPROVED rows inside their window come back.
      async getLiveSponsor(id: string) {
        const s = SPONSORS.find((x) => x.id === id);
        return s && s.status === "APPROVED" && s.startDate <= "2026-12-05" && s.endDate >= "2026-12-05" ? s : null;
      },
      async recordEvent(e: SponsorEvent) { events.push(e); },
      now: () => new Date("2026-12-05T20:00:00Z"),
    },
  };
}
const click = (qs: string) => new Request(`https://app.example.test/api/sponsors/click?${qs}`);
const ok = `sid=${LIVE}&placement=listing_sidebar&page=listing&zip=90032`;

test("click: approved sponsor -> 302 to the STORED destination, click event recorded", async () => {
  const { d, events } = deps();
  const res = await createClickHandler(d)(click(ok));
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://hillside-coffee.example.com");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.equal(events.length, 1);
  assert.equal(events[0].eventType, "click");
});

test("click: a url= parameter in the request is ignored (no open redirect)", async () => {
  const { d } = deps();
  const res = await createClickHandler(d)(click(`${ok}&url=https://evil.example.net&destination=https://evil.example.net`));
  assert.equal(res.headers.get("location"), "https://hillside-coffee.example.com");
});

test("click: unapproved or unknown sponsor -> 404, nothing recorded", async () => {
  const { d, events } = deps();
  for (const sid of [PAUSED, "00000000-0000-4000-8000-000000000000"]) {
    const res = await createClickHandler(d)(click(`sid=${sid}&placement=listing_sidebar&page=listing&zip=90032`));
    assert.equal(res.status, 404);
  }
  assert.equal(events.length, 0);
});

test("click: unsafe stored destination (javascript:) is not followed", async () => {
  const { d, events } = deps();
  const res = await createClickHandler(d)(click(`sid=${UNSAFE}&placement=listing_sidebar&page=listing&zip=90032`));
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("location"), null);
  assert.equal(events.length, 0);
});

test("click: malformed query -> 400", async () => {
  const { d } = deps();
  for (const qs of ["sid=not-a-uuid&placement=listing_sidebar&page=listing&zip=90032", `sid=${LIVE}&placement=popup&page=listing&zip=90032`, `sid=${LIVE}`]) {
    assert.equal((await createClickHandler(d)(click(qs))).status, 400);
  }
});

const post = (body: unknown) =>
  new Request("https://app.example.test/api/sponsors/impression", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9", "user-agent": "TestBrowser" },
    body: JSON.stringify(body),
  });

test("impression: stores sponsor, placement, timestamp, coarse page context only", async () => {
  const { d, events } = deps();
  const res = await createImpressionHandler(d)(post({ sponsorId: LIVE, placement: "listing_sidebar", pageKind: "listing", zip: "90032" }));
  assert.equal(res.status, 204);
  assert.deepEqual(Object.keys(events[0]).sort(), ["eventType", "occurredAt", "pageKind", "placement", "sponsorId", "zip"]);
  assert.equal(events[0].occurredAt, "2026-12-05T20:00:00.000Z");
  assert.ok(!JSON.stringify(events[0]).includes("203.0.113.9"), "IP must not be stored");
  assert.ok(!JSON.stringify(events[0]).includes("TestBrowser"), "user agent must not be stored");
});

test("impression: extra identifying fields are rejected, not stored", async () => {
  const { d, events } = deps();
  const res = await createImpressionHandler(d)(post({ sponsorId: LIVE, placement: "listing_sidebar", pageKind: "listing", zip: "90032", ip: "203.0.113.9", userId: "u1" }));
  assert.equal(res.status, 400);
  assert.equal(events.length, 0);
});

test("impression: unapproved sponsor -> 404", async () => {
  const { d } = deps();
  const res = await createImpressionHandler(d)(post({ sponsorId: PAUSED, placement: "listing_sidebar", pageKind: "listing", zip: "90032" }));
  assert.equal(res.status, 404);
});
