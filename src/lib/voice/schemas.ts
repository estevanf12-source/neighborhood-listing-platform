import { z } from "zod";

/** Allowed values. Kept small and explicit so the model cannot invent categories or reasons. */
export const SPONSOR_CATEGORIES = ["cafe", "restaurant", "movers", "fitness", "home_services", "grocery"] as const;
export const FOLLOWUP_REASONS = [
  "private_walkthrough",
  "lease_contract",
  "pricing_exception",
  "unverified_question",
  "caller_frustrated",
  "requested_human",
] as const;

/** get_property_details: exactly one of property_id OR address. */
export const PropertyDetailsArgs = z
  .object({
    property_id: z.string().regex(/^prop-\d{3}$/, "property_id must look like prop-001").optional(),
    address: z.string().trim().min(5, "address is too short").max(120, "address is too long").optional(),
  })
  .strict()
  .refine((a) => Number(Boolean(a.property_id)) + Number(Boolean(a.address)) === 1, {
    message: "provide exactly one of property_id or address",
  });

/** get_nearby_sponsors: 5-digit ZIP, optional category from the fixed list. */
export const NearbySponsorsArgs = z
  .object({
    zip: z.string().regex(/^\d{5}$/, "zip must be exactly 5 digits"),
    category: z.enum(SPONSOR_CATEGORIES).optional(),
  })
  .strict();

/** request_agent_followup: consent is mandatory, contact fields are minimal. Never executed in tests. */
export const AgentFollowupArgs = z
  .object({
    consent_to_contact: z.boolean().refine((v) => v === true, "caller consent is required before a follow-up"),
    reason: z.enum(FOLLOWUP_REASONS),
    first_name: z.string().trim().min(1, "first_name is required").max(40, "first_name is too long"),
    callback_phone: z
      .string()
      .regex(/^\+?[\d\s().-]{10,18}$/, "callback_phone must be a phone number with 10 or more digits"),
  })
  .strict();

export type ToolName = "get_property_details" | "get_nearby_sponsors" | "request_agent_followup";

const SCHEMAS = {
  get_property_details: PropertyDetailsArgs,
  get_nearby_sponsors: NearbySponsorsArgs,
  request_agent_followup: AgentFollowupArgs,
} as const;

export type ValidationResult =
  | { ok: true; name: ToolName; data: Record<string, unknown> }
  | { ok: false; name: string; issues: { path: string; message: string }[] };

/** Validate model-supplied arguments BEFORE any tool runs. Unknown tool names are rejected too. */
export function validateToolArgs(name: string, args: unknown): ValidationResult {
  if (!(name in SCHEMAS)) return { ok: false, name, issues: [{ path: "", message: `unknown tool: ${name}` }] };
  const parsed = SCHEMAS[name as ToolName].safeParse(args ?? {});
  if (parsed.success) return { ok: true, name: name as ToolName, data: parsed.data as Record<string, unknown> };
  return {
    ok: false,
    name,
    issues: parsed.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message })),
  };
}
