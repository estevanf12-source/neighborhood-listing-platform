import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PromoCopyRecord, SponsorBrief, effectiveStatus, getDisplayableCopy, lintCopy, validateDraftSubmission,
  type PromoCopyRecord as Rec,
} from "../src/lib/promoCopy";

const brief = SponsorBrief.parse(JSON.parse(readFileSync("content/sponsor-brief.json", "utf8")));

const base: Rec = {
  id: "fixture-v1",
  sponsorId: brief.sponsorId,
  briefId: brief.briefId,
  text: "El Sereno Coffee Co.: 10% off any drink Dec 1–31, 2026. Show code NEIGHBOR10 at the register.",
  status: "approved",
  offerStartsOn: "2026-12-01",
  offerEndsOn: "2026-12-31",
  factTrace: [
    { phrase: "El Sereno Coffee Co.", factId: "F1" },
    { phrase: "10% off any drink", factId: "F2" },
    { phrase: "Show code NEIGHBOR10 at the register", factId: "F3" },
  ],
  provenance: { tool: "test fixture", model: "n/a", promptRef: "n/a", rawOutputRef: "n/a", generatedAt: "2026-11-28", humanEdits: null },
  review: { approver: "Test Reviewer", reviewedOn: "2026-11-28", notes: null },
};

test("clean, fact-traced copy has no flags and is under the limit", () => {
  const flags = lintCopy(base.text, brief, base.factTrace);
  console.log("CLEAN FLAGS:", flags);
  assert.deepEqual(flags, []);
  assert.ok(base.text.length <= 120);
});

test("unsupported claims are flagged (superlative, guarantee, urgency, demographic, invented number)", () => {
  const bad = "The best coffee in LA, guaranteed! Hurry — perfect for students. 25% off today only.";
  const kinds = new Set(lintCopy(bad, brief).map((f) => f.kind));
  console.log("BAD FLAG KINDS:", [...kinds]);
  for (const k of ["superlative", "guarantee", "urgency", "demographic", "unverifiable", "prohibited"]) {
    assert.ok(kinds.has(k as never), `expected ${k} flag`);
  }
});

test("fact trace must point at real facts and phrases in the copy", () => {
  const flags = lintCopy("El Sereno Coffee Co. is open.", brief, [{ phrase: "open late", factId: "F99" }]);
  assert.ok(flags.some((f) => f.detail.includes("F99")));
  assert.ok(flags.some((f) => f.detail.includes("open late")));
  assert.ok(flags.some((f) => f.detail.includes("F1")));
});

test("schema rejects > 120 chars, end before start, and approval without an approver", () => {
  assert.equal(PromoCopyRecord.safeParse({ ...base, text: "x".repeat(121) }).success, false);
  assert.equal(PromoCopyRecord.safeParse({ ...base, offerEndsOn: "2026-11-30" }).success, false);
  assert.equal(PromoCopyRecord.safeParse({ ...base, review: null }).success, false);
  assert.equal(PromoCopyRecord.safeParse(base).success, true);
});

test("scheduled expiration: approved copy is scheduled before, live during, expired after the offer", () => {
  assert.equal(effectiveStatus(base, "2026-11-30"), "scheduled");
  assert.equal(effectiveStatus(base, "2026-12-01"), "approved");
  assert.equal(effectiveStatus(base, "2026-12-31"), "approved");
  assert.equal(effectiveStatus(base, "2027-01-01"), "expired");
});

test("only approved, in-window copy is displayable — drafts/rejected/expired never are", () => {
  const records: Rec[] = [
    { ...base, id: "draft", status: "draft", review: null, text: "DRAFT TEXT" },
    { ...base, id: "rejected", status: "rejected", text: "REJECTED TEXT" },
    { ...base, id: "expired", status: "expired", text: "EXPIRED TEXT" },
    base,
  ];
  const shown = getDisplayableCopy(records, brief.sponsorId, "2026-12-15");
  console.log("DISPLAYED:", shown);
  assert.equal(shown?.id, "fixture-v1");
  assert.deepEqual(shown?.sourceFactIds, ["F1", "F2", "F3"]);
  assert.equal(shown?.approvedBy, "Test Reviewer");
  assert.equal(getDisplayableCopy(records, brief.sponsorId, "2027-01-02"), null);
  assert.equal(getDisplayableCopy(records.slice(0, 3), brief.sponsorId, "2026-12-15"), null);
});

test("server validation: max length, past end date, end before start, outside offer window", () => {
  const ok = { sponsorId: brief.sponsorId, text: "El Sereno Coffee Co.", offerStartsOn: "2026-12-01", offerEndsOn: "2026-12-31" };
  assert.equal(validateDraftSubmission(ok, brief, "2026-11-28").ok, true);

  const cases: [string, object, string][] = [
    ["too long", { ...ok, text: "x".repeat(121) }, "text"],
    ["end in past", ok, "offerEndsOn"], // today after end date
    ["end before start", { ...ok, offerEndsOn: "2026-11-30" }, "offerEndsOn"],
    ["outside window", { ...ok, offerEndsOn: "2027-01-15" }, "offerEndsOn"],
  ];
  for (const [label, body, path] of cases) {
    const today = label === "end in past" ? "2027-02-01" : "2026-11-28";
    const r = validateDraftSubmission(body, brief, today);
    assert.equal(r.ok, false, label);
    if (!r.ok) {
      assert.equal(r.status, 400);
      assert.ok(r.body.error.issues.some((i) => i.path === path), `${label} -> ${path}`);
    }
  }
});

test("committed copy store parses and contains no approved record with flags", () => {
  const store = JSON.parse(readFileSync("content/promo-copy.json", "utf8"));
  for (const r of store.records) {
    const rec = PromoCopyRecord.parse(r);
    if (rec.status === "approved") assert.deepEqual(lintCopy(rec.text, brief, rec.factTrace), [], rec.id);
  }
});
