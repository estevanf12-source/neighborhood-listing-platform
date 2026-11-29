import { NextResponse } from "next/server";
import { validateSponsorSubmission } from "@/lib/sponsorUrl";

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

  const result = validateSponsorSubmission(json);
  if (!result.ok) {
    return NextResponse.json(result.body, { status: result.status });
  }

  // New submissions are always stored as PENDING; only an admin can approve them.
  // ...insert { ...result.data, status: "PENDING" } via the server Supabase client
  return NextResponse.json({ status: "PENDING", sponsor: result.data }, { status: 201 });
}
