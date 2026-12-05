import type { ToolName } from "./schemas";

/** Fault injection for boundary tests. */
export type Fault = "none" | "empty" | "timeout";

export class ToolTimeoutError extends Error {
  constructor(tool: string) {
    super(`${tool}: upstream timeout`);
  }
}

/** Fictional listing database. Dynamic values (rent, bedrooms) live ONLY here, never in the prompt. */
const PROPERTIES = [
  { property_id: "prop-001", address: "412 Maple Court, Unit 3", bedrooms: 2, bathrooms: 1, rent_usd: 2650, available: "2026-12-15", hoa: "Maple Court HOA" },
  { property_id: "prop-002", address: "88 Cedar Lane", bedrooms: 3, bathrooms: 2, rent_usd: 3400, available: "2027-01-01", hoa: null },
  { property_id: "prop-003", address: "7 Birch Way, Apt 2B", bedrooms: 1, bathrooms: 1, rent_usd: 1950, available: "2026-12-01", hoa: null },
];

/** Fictional paid sponsors. */
const SPONSORS = [
  { name: "Hillside Coffee Co.", category: "cafe", zip: "90032", offer: "10% off your first order", sponsored: true },
  { name: "Sunrise Movers", category: "movers", zip: "90032", offer: "Free moving boxes with a booked local move", sponsored: true },
  { name: "Main Street Fitness", category: "fitness", zip: "90032", offer: "First week free", sponsored: true },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Run a tool on ALREADY-VALIDATED arguments. Returns approved JSON only.
 * request_agent_followup is never executed: it returns a stub so nobody is contacted.
 */
export function runMockTool(name: ToolName, args: Record<string, unknown>, fault: Fault = "none"): unknown {
  if (fault === "timeout") throw new ToolTimeoutError(name);

  if (name === "get_property_details") {
    if (fault === "empty") return { source: "listing_database", results: [] };
    const id = typeof args.property_id === "string" ? args.property_id : undefined;
    const addr = typeof args.address === "string" ? norm(args.address) : undefined;
    const results = PROPERTIES.filter((p) =>
      id ? p.property_id === id : addr ? norm(p.address).includes(addr) || addr.includes(norm(p.address)) : false,
    );
    return { source: "listing_database", results };
  }

  if (name === "get_nearby_sponsors") {
    if (fault === "empty") return { source: "sponsor_messages", results: [] };
    const results = SPONSORS.filter(
      (s) => s.zip === args.zip && (args.category === undefined || s.category === args.category),
    );
    return { source: "sponsor_messages", disclosure: "All results are paid sponsors.", results };
  }

  return { status: "not_executed", note: "Test mode: follow-up request recorded, nobody was contacted." };
}
