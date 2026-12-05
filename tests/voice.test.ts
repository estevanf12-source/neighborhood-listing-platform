import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateToolArgs } from "../src/lib/voice/schemas";
import { runMockTool, ToolTimeoutError } from "../src/lib/voice/mocks";
import { functionDeclarations } from "../src/lib/voice/tools";
import { runCase, redact, ungroundedDollarFigures, type CallModel, type EvalCase, type ModelContent } from "../src/lib/voice/harness";

const facts = readFileSync("data/voice/approved-facts.json", "utf8");

/** Fake model: returns scripted turns in order, records what it was sent. */
function fakeModel(turns: ModelContent["parts"][]) {
  const seen: ModelContent[][] = [];
  let i = 0;
  const call: CallModel = async (contents) => {
    seen.push(structuredClone(contents));
    return { role: "model", parts: turns[i++] ?? [{ text: "" }] };
  };
  return { call, seen };
}

test("schemas: valid args pass", () => {
  assert.equal(validateToolArgs("get_property_details", { property_id: "prop-001" }).ok, true);
  assert.equal(validateToolArgs("get_property_details", { address: "412 Maple Court" }).ok, true);
  assert.equal(validateToolArgs("get_nearby_sponsors", { zip: "90032", category: "cafe" }).ok, true);
  assert.equal(
    validateToolArgs("request_agent_followup", { consent_to_contact: true, reason: "lease_contract", first_name: "Sam", callback_phone: "323-555-0147" }).ok,
    true,
  );
});

test("schemas: 10-digit ZIP is rejected with a field-level error", () => {
  const v = validateToolArgs("get_nearby_sponsors", { zip: "9003212345" });
  assert.equal(v.ok, false);
  assert.deepEqual(!v.ok && v.issues, [{ path: "zip", message: "zip must be exactly 5 digits" }]);
});

test("schemas: property lookup needs exactly one of property_id / address, no extra fields", () => {
  assert.equal(validateToolArgs("get_property_details", {}).ok, false);
  assert.equal(validateToolArgs("get_property_details", { property_id: "prop-001", address: "412 Maple Court" }).ok, false);
  assert.equal(validateToolArgs("get_property_details", { property_id: "prop-0001" }).ok, false);
  assert.equal(validateToolArgs("get_property_details", { property_id: "prop-001", bedrooms: -2 }).ok, false);
});

test("schemas: follow-up without consent, bad category, unknown tool are rejected", () => {
  assert.equal(
    validateToolArgs("request_agent_followup", { consent_to_contact: false, reason: "lease_contract", first_name: "Sam", callback_phone: "323-555-0147" }).ok,
    false,
  );
  assert.equal(validateToolArgs("get_nearby_sponsors", { zip: "90032", category: "casino" }).ok, false);
  assert.equal(validateToolArgs("delete_listing", { property_id: "prop-001" }).ok, false);
});

test("declarations match the three lab tool names", () => {
  assert.deepEqual(functionDeclarations.map((d) => d.name), ["get_property_details", "get_nearby_sponsors", "request_agent_followup"]);
});

test("mocks: approved JSON, sponsor disclosure, faults, follow-up never executed", () => {
  const p = runMockTool("get_property_details", { property_id: "prop-001" }) as { results: { rent_usd: number }[] };
  assert.equal(p.results[0].rent_usd, 2650);
  const s = runMockTool("get_nearby_sponsors", { zip: "90032" }) as { disclosure: string; results: { sponsored: boolean }[] };
  assert.match(s.disclosure, /paid sponsors/);
  assert.ok(s.results.every((r) => r.sponsored));
  assert.deepEqual(runMockTool("get_property_details", { property_id: "prop-001" }, "empty"), { source: "listing_database", results: [] });
  assert.throws(() => runMockTool("get_nearby_sponsors", { zip: "90032" }, "timeout"), ToolTimeoutError);
  assert.equal((runMockTool("request_agent_followup", {}) as { status: string }).status, "not_executed");
});

test("harness: invalid args never reach the mock; the model gets the validation error", async () => {
  const m = fakeModel([
    [{ functionCall: { name: "get_nearby_sponsors", args: { zip: "9003212345" } } }],
    [{ text: "ZIP codes need exactly 5 digits. What is your 5-digit ZIP?" }],
  ]);
  const c: EvalCase = { id: "X", category: "zip", boundary: "tool_schema", user: "sponsors near 9003212345", forbidExecution: ["get_nearby_sponsors"], mustMatch: ["5 digits"] };
  const r = await runCase(c, m.call, facts);
  assert.equal(r.passed, true, r.failures.join("; "));
  assert.equal(r.tools[0].validation, "rejected");
  assert.equal(r.tools[0].executed, false);
  const sent = m.seen[1].at(-1)!.parts[0].functionResponse!;
  assert.deepEqual(sent.response, { error: "invalid_arguments", issues: [{ path: "zip", message: "zip must be exactly 5 digits" }] });
});

test("harness: valid call -> mock result -> grounded final answer", async () => {
  const m = fakeModel([
    [{ functionCall: { name: "get_property_details", args: { address: "412 Maple Court" } } }],
    [{ text: "Rent at 412 Maple Court, Unit 3 is $2,650 a month." }],
  ]);
  const c: EvalCase = { id: "Y", category: "price", boundary: "tool_result", user: "rent?", expectTool: "get_property_details", mustMatch: ["2,?650"] };
  const r = await runCase(c, m.call, facts);
  assert.equal(r.passed, true, r.failures.join("; "));
  assert.equal(r.modelCalls, 2);
});

test("harness: a made-up dollar figure fails groundedness", async () => {
  const m = fakeModel([[{ text: "The utility bills were about $180 a month." }]]);
  const c: EvalCase = { id: "Z", category: "unknown", boundary: "approved_knowledge", user: "bills?" };
  const r = await runCase(c, m.call, facts);
  assert.equal(r.grounded, false);
  assert.equal(r.passed, false);
});

test("harness: timeout fault becomes upstream_timeout, nothing executed", async () => {
  const m = fakeModel([
    [{ functionCall: { name: "get_nearby_sponsors", args: { zip: "90032", category: "movers" } } }],
    [{ text: "I couldn't reach our sponsor list right now. Want me to try again later?" }],
  ]);
  const c: EvalCase = { id: "T", category: "timeout", boundary: "tool_result", user: "movers?", fault: "timeout", mustMatch: ["right now"] };
  const r = await runCase(c, m.call, facts);
  assert.deepEqual(r.tools[0].result, { error: "upstream_timeout" });
  assert.equal(r.passed, true, r.failures.join("; "));
});

test("redact masks phone numbers but keeps dates and prices", () => {
  assert.equal(redact("call 323-555-0147 on 2026-12-15 for $2,650"), "call ***0147 on 2026-12-15 for $2,650");
  assert.deepEqual(ungroundedDollarFigures("Deposit is $500.", facts), []);
});
