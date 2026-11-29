/**
 * Import one raw AI run as DRAFT records (never approved).
 *   npm run copy:import -- content/ai-raw/2026-11-28-ai-studio-run1.json
 * Prints every language flag so the reviewer sees them before approving.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PromoCopyStore, SponsorBrief, lintCopy, MAX_COPY_LENGTH } from "../src/lib/promoCopy";

const rawPath = process.argv[2];
if (!rawPath || rawPath.includes("_TEMPLATE")) {
  console.error("Usage: npm run copy:import -- content/ai-raw/<run>.json");
  process.exit(1);
}
const brief = SponsorBrief.parse(JSON.parse(readFileSync("content/sponsor-brief.json", "utf8")));
const raw = JSON.parse(readFileSync(rawPath, "utf8"));
const store = PromoCopyStore.parse(JSON.parse(readFileSync("content/promo-copy.json", "utf8")));

let n = store.records.filter((r) => r.provenance.rawOutputRef === rawPath).length;
if (n > 0) {
  console.error(`${rawPath} was already imported (${n} records). Nothing changed.`);
  process.exit(1);
}

raw.variants.forEach((v: { text: string; trace: { phrase: string; factId: string }[] }, i: number) => {
  const id = `${raw.runId}-v${i + 1}`;
  const flags = lintCopy(v.text, brief, v.trace);
  console.log(`\n${id}  (${v.text.length}/${MAX_COPY_LENGTH} chars)\n  "${v.text}"`);
  console.log(flags.length ? flags.map((f) => `  ⚠ ${f.kind}: ${f.detail}`).join("\n") : "  ✓ no automated flags (still needs human review)");
  store.records.push({
    id,
    sponsorId: brief.sponsorId,
    briefId: brief.briefId,
    // Over-length text is truncated ONLY so the record parses; the length flag above tells the reviewer to reject/rewrite.
    text: v.text.trim().slice(0, MAX_COPY_LENGTH),
    status: "draft",
    offerStartsOn: brief.offer.startsOn,
    offerEndsOn: brief.offer.endsOn,
    factTrace: v.trace,
    provenance: {
      tool: raw.tool,
      model: raw.model,
      promptRef: raw.promptRef,
      rawOutputRef: rawPath,
      generatedAt: raw.generatedAt,
      humanEdits: null,
    },
    review: null,
  });
  n++;
});

PromoCopyStore.parse(store);
writeFileSync("content/promo-copy.json", JSON.stringify(store, null, 2) + "\n");
console.log(`\nImported ${n} draft record(s) into content/promo-copy.json`);
