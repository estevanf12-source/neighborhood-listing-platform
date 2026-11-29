import "global-jsdom/register";
import { test } from "node:test";
import assert from "node:assert/strict";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import SponsorImage from "../src/components/SponsorImage";
import SponsorCard from "../src/components/SponsorCard";

const media = { src: "/media/sponsors/el-sereno-coffee-storefront-16x9-1280.webp", width: 1280, height: 720, alt: "Illustrated storefront of El Sereno Coffee Co." };

test("image renders with explicit width/height and responsive sizes (no layout shift)", () => {
  render(<SponsorImage media={media} />);
  const img = screen.getByRole("img");
  console.log("IMG ATTRS:", { width: img.getAttribute("width"), height: img.getAttribute("height"), sizes: img.getAttribute("sizes") });
  assert.equal(img.getAttribute("width"), "1280");
  assert.equal(img.getAttribute("height"), "720");
  assert.match(img.getAttribute("sizes") ?? "", /33vw/);
  assert.equal(img.getAttribute("alt"), media.alt);
  cleanup();
});

test("missing image swaps to a same-ratio fallback that keeps the alt meaning", () => {
  render(<SponsorImage media={{ ...media, src: "/media/sponsors/missing.webp" }} />);
  fireEvent.error(screen.getByRole("img"));
  const fallback = screen.getByTestId("sponsor-image-fallback");
  console.log("FALLBACK:", fallback.getAttribute("aria-label"), fallback.style.aspectRatio);
  assert.equal(fallback.style.aspectRatio, "1280 / 720");
  assert.match(fallback.getAttribute("aria-label") ?? "", /image unavailable/);
  cleanup();
});

test("decorative fallback stays hidden from screen readers", () => {
  render(<SponsorImage media={{ ...media, alt: "" }} />);
  // Empty alt => presentational; query the element directly.
  fireEvent.error(document.querySelector("img")!);
  assert.equal(screen.getByTestId("sponsor-image-fallback").getAttribute("aria-hidden"), "true");
  cleanup();
});

test("sponsor card shows approved copy with approval status and source facts; disclosure stays first", () => {
  render(
    <SponsorCard
      sponsor={{ sponsorId: "s", businessName: "El Sereno Coffee Co.", tier: "GOLD", destinationUrl: "https://elserenocoffee.example", distanceMiles: 0.4 }}
      copy={{ id: "c1", text: "El Sereno Coffee Co.: 10% off any drink.", sourceFactIds: ["F1", "F2"], approvedBy: "Reviewer", approvedOn: "2026-11-28", offerEndsOn: "2026-12-31" }}
    />,
  );
  const blurb = screen.getByText("El Sereno Coffee Co.: 10% off any drink.");
  assert.equal(blurb.getAttribute("data-source-facts"), "F1,F2");
  assert.ok(screen.getByText(/approved by Reviewer on 2026-11-28/));
  const aside = screen.getByRole("complementary");
  assert.match(aside.firstElementChild!.textContent!, /Sponsored Partner/);
  cleanup();
});
