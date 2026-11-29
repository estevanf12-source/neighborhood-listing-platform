// Prints a short-lived access token for a DEV test user, for API denial tests.
// Usage (values come from your shell, never from a file in the repo):
//   TEST_EMAIL=owner.a@example.test TEST_PASSWORD='...' npx tsx --env-file=.env.local scripts/get-test-token.ts
// Create the test users first in Supabase → Authentication → Add user (fictional emails only).
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.TEST_EMAIL;
const password = process.env.TEST_PASSWORD;

if (!url || !anon || !email || !password) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD");
  process.exit(1);
}

async function main() {
  const supabase = createClient(url!, anon!, { auth: { persistSession: false } });
  const { data, error } = await supabase.auth.signInWithPassword({ email: email!, password: password! });
  if (error || !data.session) {
    console.error("Sign-in failed:", error?.message ?? "no session");
    process.exit(1);
  }
  // Token only on stdout so it can be captured: export OWNER_A_TOKEN=$(...)
  process.stdout.write(data.session.access_token);
}

main();
