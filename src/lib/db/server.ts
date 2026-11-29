// Server-only Supabase clients for Lab 5.
// Importing this file from a Client Component fails the build ("server-only").
import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } } as const;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    // Name only — never log the value.
    throw new Error(`Missing server environment variable: ${name}`);
  }
  return value;
}

function assertNoPublicServiceKey(): void {
  // A service key with a NEXT_PUBLIC_ prefix would be inlined into the browser bundle.
  const leaked = Object.keys(process.env).filter(
    (k) => k.startsWith("NEXT_PUBLIC_") && /SERVICE|SECRET/i.test(k),
  );
  if (leaked.length > 0) {
    throw new Error(
      `Refusing to start: secret-looking env vars have a public prefix: ${leaked.join(", ")}`,
    );
  }
}

/** Anonymous client. Every query runs as `anon`, so RLS decides what is visible. */
export function createPublicClient(): SupabaseClient {
  assertNoPublicServiceKey();
  return createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    NO_SESSION,
  );
}

/** Client acting as the signed-in user. RLS sees auth.uid() = that user. */
export function createUserClient(accessToken: string): SupabaseClient {
  assertNoPublicServiceKey();
  return createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    { ...NO_SESSION, global: { headers: { Authorization: `Bearer ${accessToken}` } } },
  );
}

/**
 * Service-role client. BYPASSES RLS. Use only in trusted server code,
 * only after an explicit server-side authorization check.
 */
export function createServiceClient(): SupabaseClient {
  assertNoPublicServiceKey();
  return createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    NO_SESSION,
  );
}

export type AuthedRequest = { user: User; accessToken: string };

/** Reads `Authorization: Bearer <jwt>` and verifies it with Supabase Auth. */
export async function getAuthedUser(request: Request): Promise<AuthedRequest | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const accessToken = match[1].trim();
  const { data, error } = await createPublicClient().auth.getUser(accessToken);
  if (error || !data.user) return null;
  return { user: data.user, accessToken };
}
