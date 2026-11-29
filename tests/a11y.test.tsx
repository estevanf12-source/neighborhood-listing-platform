import "global-jsdom/register";
import { test } from "node:test";
import assert from "node:assert/strict";
import { render, screen } from "@testing-library/react";
import SponsorCard from "../src/components/SponsorCard";

test("sponsor link announces commercial nature before click", () => {
  render(<SponsorCard sponsor={{ sponsorId: "c", businessName: "Sponsor C", tier: "GOLD",
    destinationUrl: "https://sponsor-c.example.com", distanceMiles: 0.8 }} />);
  const link = screen.getByRole("link");
  const name = link.textContent;
  const desc = document.getElementById(link.getAttribute("aria-describedby")!)!.textContent;
  console.log("ACCESSIBLE NAME:", name);
  console.log("ACCESSIBLE DESCRIPTION:", desc);
  console.log("REL:", link.getAttribute("rel"));
  console.log("LANDMARK:", screen.getByRole("complementary").getAttribute("aria-labelledby") ? "complementary, labelled" : "none");
  assert.match(name!, /^Sponsored: /);
  assert.equal(desc, "Sponsored Partner · Paid placement");
  assert.match(link.getAttribute("rel")!, /sponsored/);
});
