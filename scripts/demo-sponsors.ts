/**
 * Lab demo: three properties, fixed fixture, fixed day -> predictable sponsor outcomes.
 *   npx tsx scripts/demo-sponsors.ts
 */
import { selectSponsor } from "../src/lib/sponsors/select";
import { SPONSORS, TODAY, DEMO_PROPERTIES } from "../src/lib/sponsors/fixtures";

const name = (id: string) => SPONSORS.find((s) => s.id === id)!.businessName;

console.log(`Sponsor selection demo · placement listing_sidebar · today ${TODAY} · radius 5 mi\n`);
for (const p of DEMO_PROPERTIES) {
  const r = selectSponsor(
    { propertyId: p.propertyId, placement: "listing_sidebar", zip: p.zip, latitude: p.latitude, longitude: p.longitude, today: TODAY },
    SPONSORS,
  );
  console.log(`${p.propertyId} ${p.label}`);
  if (r.kind === "sponsor") {
    const d = r.distanceMiles === null ? "" : `, ${r.distanceMiles} mi`;
    console.log(`  -> SPONSOR: ${r.sponsor.businessName} (${r.sponsor.tier}, ${r.matchType}${d})`);
  } else {
    console.log("  -> HOUSE MESSAGE (no eligible sponsor)");
  }
  for (const d of r.decisions) {
    const why = d.eligible ? `eligible: ${d.matchType}, rotation ${d.rotationKey}` : `rejected: ${d.reason}`;
    console.log(`     ${name(d.sponsorId).padEnd(24)} ${why}`);
  }
  console.log();
}
