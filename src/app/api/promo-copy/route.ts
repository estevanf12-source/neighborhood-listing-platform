import { NextResponse } from "next/server";
import { validateDraftSubmission, todayInLA } from "@/lib/promoCopy";
import { getApprovedSponsorCopy, sponsorBrief } from "@/lib/promoCopyStore";

/** GET /api/promo-copy?sponsorId=... -> approved copy only (or 404). */
export async function GET(request: Request) {
  const sponsorId = new URL(request.url).searchParams.get("sponsorId") ?? "";
  const copy = getApprovedSponsorCopy(sponsorId);
  if (!copy) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "No approved copy for this sponsor." } }, { status: 404 });
  }
  return NextResponse.json({ copy });
}

/** POST /api/promo-copy -> validates a new DRAFT. Nothing submitted here is ever displayed until a human approves it. */
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Request body must be valid JSON.", issues: [] } },
      { status: 400 },
    );
  }

  const result = validateDraftSubmission(json, sponsorBrief, todayInLA());
  // Persistence is out of scope for Lab 7 (copy lives in content/promo-copy.json, reviewed via PR).
  return NextResponse.json(result.body, { status: result.status });
}
