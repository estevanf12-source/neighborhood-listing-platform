// Lab 5 request/response contracts for the listings API.
// API layer is camelCase; the database is snake_case (same convention as ADR 001).
import { z } from "zod";

export const PROPERTY_TYPES = ["single_family", "condo", "townhouse", "multi_family"] as const;
export const OWNER_SETTABLE_STATUSES = ["draft", "pending"] as const;

export const listingIdSchema = z.string().uuid();

export const listingQuerySchema = z
  .object({
    city: z.string().trim().min(2).max(80).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

// No owner_id, approved_at, approved_by, or "approved" status: the client
// can't send them, and the database would refuse them anyway.
const listingFields = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().max(2000).optional(),
    street: z.string().trim().min(3).max(120),
    city: z.string().trim().min(2).max(80),
    state: z.string().regex(/^[A-Z]{2}$/, "Use a 2-letter uppercase state code"),
    zip: z.string().regex(/^[0-9]{5}$/, "Use a 5-digit ZIP"),
    priceCents: z.number().int().positive().max(100_000_000_000),
    bedrooms: z.number().int().min(0).max(20),
    bathrooms: z.number().min(0).max(20).multipleOf(0.5),
    sqft: z.number().int().min(100).max(100_000).optional(),
    propertyType: z.enum(PROPERTY_TYPES),
    status: z.enum(OWNER_SETTABLE_STATUSES),
  })
  .strict();

export const createListingSchema = listingFields.extend({
  status: z.enum(OWNER_SETTABLE_STATUSES).default("draft"),
});

export const updateListingSchema = listingFields
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Send at least one field to update" });

export const approvalDecisionSchema = z
  .object({ decision: z.enum(["approved", "rejected"]) })
  .strict();

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;

const FIELD_TO_COLUMN = {
  title: "title",
  description: "description",
  street: "street",
  city: "city",
  state: "state",
  zip: "zip",
  priceCents: "price_cents",
  bedrooms: "bedrooms",
  bathrooms: "bathrooms",
  sqft: "sqft",
  propertyType: "property_type",
  status: "status",
} as const satisfies Record<keyof z.infer<typeof listingFields>, string>;

/** Maps validated camelCase input to snake_case columns (only keys that were sent). */
export function toListingColumns(input: Partial<z.infer<typeof listingFields>>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    const value = input[field as keyof typeof input];
    if (value !== undefined) row[column] = value;
  }
  return row;
}

/** Explicit column list for public reads: no owner_id, street, or approval metadata. */
export const PUBLIC_LISTING_SELECT =
  "id, title, description, city, state, zip, price_cents, bedrooms, bathrooms, sqft, property_type, approved_at, " +
  "property_sponsors ( placement, sponsors ( id, name, category, website_url ) )";

export type PublicListingRow = {
  id: string;
  title: string;
  description: string | null;
  city: string;
  state: string;
  zip: string;
  price_cents: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number | null;
  property_type: (typeof PROPERTY_TYPES)[number];
  approved_at: string;
  property_sponsors: {
    placement: string;
    sponsors: { id: string; name: string; category: string; website_url: string | null } | null;
  }[];
};

export type PublicListing = {
  id: string;
  title: string;
  description: string | null;
  city: string;
  state: string;
  zip: string;
  priceCents: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number | null;
  propertyType: PublicListingRow["property_type"];
  approvedAt: string;
  sponsors: { id: string; name: string; category: string; websiteUrl: string | null; placement: string }[];
};

export function toPublicListing(row: PublicListingRow): PublicListing {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    city: row.city,
    state: row.state,
    zip: row.zip,
    priceCents: row.price_cents,
    bedrooms: row.bedrooms,
    bathrooms: Number(row.bathrooms),
    sqft: row.sqft,
    propertyType: row.property_type,
    approvedAt: row.approved_at,
    sponsors: (row.property_sponsors ?? [])
      .filter((ps) => ps.sponsors !== null)
      .map((ps) => ({
        id: ps.sponsors!.id,
        name: ps.sponsors!.name,
        category: ps.sponsors!.category,
        websiteUrl: ps.sponsors!.website_url,
        placement: ps.placement,
      })),
  };
}

/** Zod issues → safe, client-friendly list (field path + message, no internals). */
export function formatIssues(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}
