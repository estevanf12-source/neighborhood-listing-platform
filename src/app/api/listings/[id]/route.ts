// PATCH /api/listings/:id   owner edits their own UNAPPROVED listing
import { NextResponse } from "next/server";
import { createUserClient, getAuthedUser } from "@/lib/db/server";
import {
  formatIssues,
  listingIdSchema,
  toListingColumns,
  updateListingSchema,
} from "@/lib/db/listing-schemas";
import { dbErrorResponse, jsonError, readJson } from "@/lib/db/http";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthedUser(request);
  if (!auth) return jsonError(401, "Sign in to edit a listing.");

  const { id } = await context.params;
  const idCheck = listingIdSchema.safeParse(id);
  if (!idCheck.success) return jsonError(400, "Invalid listing id.");

  const json = await readJson(request);
  if (!json.ok) return jsonError(400, "Request body must be valid JSON.");

  const parsed = updateListingSchema.safeParse(json.body);
  if (!parsed.success) {
    return jsonError(400, "Invalid update.", { issues: formatIssues(parsed.error) });
  }

  // RLS limits this to the caller's own draft/pending/rejected rows.
  const { data, error } = await createUserClient(auth.accessToken)
    .from("properties")
    .update(toListingColumns(parsed.data))
    .eq("id", idCheck.data)
    .select("id, status, updated_at");

  if (error) return dbErrorResponse("PATCH /api/listings/:id", error);
  if (!data || data.length === 0) {
    // Same answer for "doesn't exist", "not yours", and "already approved":
    // don't reveal which listings exist.
    return jsonError(404, "Listing not found or not editable.");
  }
  return NextResponse.json({ listing: data[0] });
}
