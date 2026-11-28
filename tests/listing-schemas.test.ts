// Run: npx tsx --test tests/listing-schemas.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createListingSchema,
  listingQuerySchema,
  toListingColumns,
  updateListingSchema,
} from "../src/lib/db/listing-schemas";

const valid = {
  title: "Fictional Test Bungalow",
  street: "1 Test Way",
  city: "Fictionville",
  state: "CA",
  zip: "90001",
  priceCents: 50_000_000,
  bedrooms: 2,
  bathrooms: 1.5,
  propertyType: "condo",
};

test("valid listing parses and defaults status to draft", () => {
  const r = createListingSchema.safeParse(valid);
  assert.equal(r.success, true);
  if (r.success) assert.equal(r.data.status, "draft");
});

test("client cannot self-approve", () => {
  assert.equal(createListingSchema.safeParse({ ...valid, status: "approved" }).success, false);
});

test("client cannot set owner_id / ownerId (strict schema)", () => {
  assert.equal(createListingSchema.safeParse({ ...valid, ownerId: "x" }).success, false);
  assert.equal(createListingSchema.safeParse({ ...valid, owner_id: "x" }).success, false);
});

test("bad state, zip, bathrooms, negative price rejected", () => {
  assert.equal(createListingSchema.safeParse({ ...valid, state: "ca" }).success, false);
  assert.equal(createListingSchema.safeParse({ ...valid, zip: "9001" }).success, false);
  assert.equal(createListingSchema.safeParse({ ...valid, bathrooms: 1.25 }).success, false);
  assert.equal(createListingSchema.safeParse({ ...valid, priceCents: -1 }).success, false);
});

test("empty PATCH rejected; partial PATCH does not inject a default status", () => {
  assert.equal(updateListingSchema.safeParse({}).success, false);
  const r = updateListingSchema.safeParse({ title: "Renamed listing" });
  assert.equal(r.success, true);
  if (r.success) assert.deepEqual(toListingColumns(r.data), { title: "Renamed listing" });
});

test("query: limit coerced and capped; unknown params rejected", () => {
  const r = listingQuerySchema.safeParse({ limit: "10" });
  assert.equal(r.success && r.data.limit, 10);
  assert.equal(listingQuerySchema.safeParse({ limit: "500" }).success, false);
  assert.equal(listingQuerySchema.safeParse({ status: "draft" }).success, false);
});

test("camelCase → snake_case column mapping", () => {
  const r = createListingSchema.parse(valid);
  const cols = toListingColumns(r);
  assert.equal(cols.price_cents, 50_000_000);
  assert.equal(cols.property_type, "condo");
  assert.equal("priceCents" in cols, false);
});
