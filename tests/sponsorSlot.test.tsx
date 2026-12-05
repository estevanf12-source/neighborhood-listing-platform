import "global-jsdom/register";
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { render, screen, cleanup } from "@testing-library/react";
import SponsorSlot from "../src/components/SponsorSlot";
import { selectSponsor } from "../src/lib/sponsors/select";
import { SPONSORS, TODAY } from "../src/lib/sponsors/fixtures";

afterEach(() => cleanup());
// SponsorImpression calls fetch in an effect; stub it so tests stay offline.
globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;

const ctx = { propertyId: "prop-001", placement: "listing_sidebar" as const, zip: "90032", latitude: 34.08, longitude: -118.185, today: TODAY };

test("every sponsor placement shows a visible disclosure and links through the click route", () => {
  render(<SponsorSlot result={selectSponsor(ctx, SPONSORS)} placement="listing_sidebar" pageKind="listing" zip="90032" />);
  assert.ok(screen.getByText("Sponsored Partner · Paid placement"));
  const link = screen.getByRole("link");
  assert.match(link.textContent!, /^Sponsored: /);
  assert.match(link.getAttribute("href")!, /^\/api\/sponsors\/click\?sid=/);
  assert.match(link.getAttribute("rel")!, /sponsored/);
});

test("house message is labeled as the platform's own, not as an ad", () => {
  render(<SponsorSlot result={selectSponsor({ ...ctx, zip: "90210", latitude: 34.09, longitude: -118.406 }, SPONSORS)} placement="listing_sidebar" pageKind="listing" zip="90210" />);
  assert.ok(screen.getByText("From Neighborhood Listing Platform"));
  assert.equal(screen.queryByText(/Sponsored Partner/), null);
});
