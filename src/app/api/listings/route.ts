// GET  /api/listings          public, approved listings only (RLS enforced as anon)
// POST /api/listings          signed-in owner creates a draft/pending listing
import { NextResponse } from "next/server";
import { createPublicClient, createUserClient, getAuthedUser } from "@/lib/db/server";
import {
  createListingSchema,
  formatIssues,
  listingQuerySchema,
  PUBLIC_LISTING_SELECT,
  toListingColumns,
  toPublicListing,
  type PublicListingRow,
} from "@/lib/db/listing-schemas";
import { dbErrorResponse, jsonError, readJson } from "@/lib/db/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = listingQuerySchema.safeParse(params);
  if (!parsed.success) {
    return jsonError(400, "Invalid query parameters.", { issues: formatIssues(parsed.error) });
  }
  const { city, limit } = parsed.data;

  let db;
  try {
    db = createPublicClient();
  } catch (e) {
    console.error("[GET /api/listings] configuration error", { name: (e as Error).name });
    return jsonError(500, "Listings are temporarily unavailable.");
  }

  // .eq() values are sent as parameters by PostgREST, never concatenated into SQL.
  let query = db
    .from("properties")
    .select(PUBLIC_LISTING_SELECT)
    .eq("status", "approved") // RLS already enforces this; explicit for clarity
    .order("approved_at", { ascending: false })
    .limit(limit);
  if (city) query = query.eq("city", city);

  const { data, error } = await query;
  if (error) return dbErrorResponse("GET /api/listings", error);

  const listings = (data as unknown as PublicListingRow[]).map(toPublicListing);
  return NextResponse.json(
    { listings },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=30" } },
  );
}

export async function POST(request: Request) {
  const auth = await getAuthedUser(request);
  if (!auth) return jsonError(401, "Sign in to create a listing.");

  const json = await readJson(request);
  if (!json.ok) return jsonError(400, "Request body must be valid JSON.");

  const parsed = createListingSchema.safeParse(json.body);
  if (!parsed.success) {
    return jsonError(400, "Invalid listing.", { issues: formatIssues(parsed.error) });
  }

  // owner_id comes from the verified token, never from the request body.
  const row = { ...toListingColumns(parsed.data), owner_id: auth.user.id };
  const { data, error } = await createUserClient(auth.accessToken)
    .from("properties")
    .insert(row)
    .select("id, status, created_at")
    .single();

  if (error) return dbErrorResponse("POST /api/listings", error);
  return NextResponse.json({ listing: data }, { status: 201 });
}
