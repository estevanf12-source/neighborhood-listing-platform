// Safe JSON error responses: generic message to the client, detail only in server logs.
import { NextResponse } from "next/server";

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

type DbError = { code?: string; message?: string } | null | undefined;

/** Maps a PostgREST/Postgres error to a safe HTTP response. Never echoes the DB message. */
export function dbErrorResponse(context: string, error: DbError) {
  // Log only the code; messages can contain values from the request.
  console.error(`[${context}] database error`, { code: error?.code ?? "unknown" });
  switch (error?.code) {
    case "42501": // RLS / privilege denial
      return jsonError(403, "You are not allowed to do that.");
    case "23514": // check constraint
    case "23502": // not null
    case "22P02": // invalid text representation
      return jsonError(400, "The data was rejected by validation.");
    case "23503": // foreign key
      return jsonError(400, "A referenced record does not exist.");
    case "23505": // unique
      return jsonError(409, "That record already exists.");
    default:
      return jsonError(500, "Something went wrong. Please try again.");
  }
}

export async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}
