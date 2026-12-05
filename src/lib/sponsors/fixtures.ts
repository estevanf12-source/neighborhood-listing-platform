import type { SponsorCandidate } from "./select";

/**
 * Fixed, fictional fixture. TODAY is pinned so date rules never depend on the real clock.
 * Every "should be filtered out" sponsor is PLATINUM on purpose: if a rule leaks,
 * that sponsor would win and the test fails loudly.
 */
export const TODAY = "2026-12-05";

const base = {
  tagline: null,
  status: "APPROVED" as const,
  startDate: "2026-11-01",
  endDate: "2026-12-31",
  placements: ["listing_sidebar", "neighborhood_page"] as SponsorCandidate["placements"],
};

export const SPONSORS: SponsorCandidate[] = [
  { ...base, id: "11111111-1111-4111-8111-111111111111", businessName: "Hillside Coffee Co.", tier: "GOLD",
    serviceZips: ["90032"], latitude: 34.0805, longitude: -118.184, destinationUrl: "https://hillside-coffee.example.com" },
  { ...base, id: "22222222-2222-4222-8222-222222222222", businessName: "Sunrise Movers", tier: "GOLD",
    serviceZips: ["90032"], latitude: 34.076, longitude: -118.19, destinationUrl: "https://sunrise-movers.example.com" },
  { ...base, id: "33333333-3333-4333-8333-333333333333", businessName: "Main Street Fitness", tier: "SILVER",
    serviceZips: ["90031"], latitude: 34.07, longitude: -118.21, destinationUrl: "https://mainstreet-fitness.example.com" },
  // ---- each of these must be rejected by exactly one rule ----
  { ...base, id: "44444444-4444-4444-8444-444444444444", businessName: "Paused Bakery", tier: "PLATINUM", status: "PAUSED",
    serviceZips: ["90032"], latitude: 34.08, longitude: -118.185, destinationUrl: "https://paused-bakery.example.com" },
  { ...base, id: "55555555-5555-4555-8555-555555555555", businessName: "Expired Hardware", tier: "PLATINUM",
    startDate: "2026-10-01", endDate: "2026-11-30",
    serviceZips: ["90032"], latitude: 34.08, longitude: -118.185, destinationUrl: "https://expired-hardware.example.com" },
  { ...base, id: "66666666-6666-4666-8666-666666666666", businessName: "Future Florist", tier: "PLATINUM",
    startDate: "2026-12-06", endDate: "2027-01-31",
    serviceZips: ["90032"], latitude: 34.08, longitude: -118.185, destinationUrl: "https://future-florist.example.com" },
  { ...base, id: "77777777-7777-4777-8777-777777777777", businessName: "Sketchy Deals", tier: "PLATINUM",
    serviceZips: ["90032"], latitude: 34.08, longitude: -118.185, destinationUrl: "javascript:alert(1)" },
  { ...base, id: "88888888-8888-4888-8888-888888888888", businessName: "Neighborhood-Page Deli", tier: "PLATINUM",
    placements: ["neighborhood_page"],
    serviceZips: ["90032"], latitude: 34.08, longitude: -118.185, destinationUrl: "https://np-deli.example.com" },
  { ...base, id: "99999999-9999-4999-8999-999999999999", businessName: "Pending Plumbing", tier: "PLATINUM", status: "PENDING",
    serviceZips: ["90032"], latitude: 34.08, longitude: -118.185, destinationUrl: "https://pending-plumbing.example.com" },
];

/** Three demo properties with predictable outcomes (see scripts/demo-sponsors.ts). */
export const DEMO_PROPERTIES = [
  { propertyId: "prop-001", label: "El Sereno (90032)", zip: "90032", latitude: 34.08, longitude: -118.185 },
  { propertyId: "prop-002", label: "Lincoln Heights (90031)", zip: "90031", latitude: 34.072, longitude: -118.208 },
  { propertyId: "prop-003", label: "Beverly Hills (90210)", zip: "90210", latitude: 34.09, longitude: -118.406 },
] as const;
