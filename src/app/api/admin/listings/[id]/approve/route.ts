// POST /api/admin/listings/:id/approve   { "decision": "approved" | "rejected" }
// Extension: admin authorization happens HERE on the server; the database
// gives admins no extra power through the public API. Writes audit_events.
import { NextResponse } from "next/server";
import { createServiceClient, getAuthedUser } from "@/lib/db/server";
import { approvalDecisionSchema, formatIssues, listingIdSchema } from "@/lib/db/listing-schemas";
import { dbErrorResponse, jsonError, readJson } from "@/lib/db/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthedUser(request);
  if (!auth) return jsonError(401, "Sign in required.");

  const { id } = await context.params;
  const idCheck = listingIdSchema.safeParse(id);
  if (!idCheck.success) return jsonError(400, "Invalid listing id.");

  const json = await readJson(request);
  if (!json.ok) return jsonError(400, "Request body must be valid JSON.");
  const parsed = approvalDecisionSchema.safeParse(json.body);
  if (!parsed.success) {
    return jsonError(400, "Invalid decision.", { issues: formatIssues(parsed.error) });
  }

  const service = createServiceClient();

  // 1. Server-side authorization: role comes from the database, not the token or body.
  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (profileError) return dbErrorResponse("POST approve (profile)", profileError);
  if (profile?.role !== "admin") return jsonError(403, "Administrators only.");

  // 2. Only pending listings can be decided.
  const approved = parsed.data.decision === "approved";
  const { data: updated, error: updateError } = await service
    .from("properties")
    .update({
      status: parsed.data.decision,
      approved_at: approved ? new Date().toISOString() : null,
      approved_by: approved ? auth.user.id : null,
    })
    .eq("id", idCheck.data)
    .eq("status", "pending")
    .select("id, status, approved_at");
  if (updateError) return dbErrorResponse("POST approve (update)", updateError);
  if (!updated || updated.length === 0) {
    return jsonError(409, "Listing is not pending review.");
  }

  // 3. Audit trail (only the service role can write this table).
  const { error: auditError } = await service.from("audit_events").insert({
    actor_id: auth.user.id,
    action: approved ? "property.approved" : "property.rejected",
    entity_type: "property",
    entity_id: idCheck.data,
    details: { previous_status: "pending" },
  });
  if (auditError) {
    // The decision stands; flag the missing audit row loudly in server logs.
    console.error("[POST approve] audit write failed", { code: auditError.code });
  }

  return NextResponse.json({ listing: updated[0] });
}
