import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSponsorSubmission } from "../src/lib/sponsorUrl";

test("valid https sponsor URL passes", () => {
  const result = validateSponsorSubmission({
    businessName: "El Sereno Coffee Co.",
    destinationUrl: "https://elserenocoffee.com/menu?utm_source=listing",
  });
  console.log("VALID RESULT:", JSON.stringify(result, null, 2));
  assert.equal(result.ok, true);
});

test("unsafe javascript: payload is rejected with a 400 error object", () => {
  const result = validateSponsorSubmission({
    businessName: "Totally Legit Deals",
    destinationUrl: "javascript:alert(document.cookie)",
  });
  console.log("UNSAFE RESULT:", JSON.stringify(result, null, 2));
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 400);
    assert.equal(result.body.error.issues[0].path, "destinationUrl");
  }
});

test("other unsafe payloads are also rejected", () => {
  for (const url of [
    "http://elserenocoffee.com",
    "https://192.168.1.10/promo",
    "https://[::1]/admin",
    "https://user:pass@evil.com",
    "https://localhost:3000",
    "https://printer.local/promo",
    "https://admin.internal/",
    "not a url",
  ]) {
    const result = validateSponsorSubmission({ businessName: "Test Biz", destinationUrl: url });
    assert.equal(result.ok, false, `expected rejection for ${url}`);
  }
});
