/**
 * Human review step. Records the decision, approver and date.
 *   npm run copy:review -- <recordId> approved "Estevan Figueroa" "optional note"
 *   npm run copy:review -- <recordId> rejected "Estevan Figueroa" "urgency language"
 *   npm run copy:review -- <recordId> expired  "Estevan Figueroa" "unpublished: correction"
 * Approval is refused while automated flags remain — edit the text (and record
 * humanEdits) in content/promo-copy.json first, then re-run.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CopyStatus, PromoCopyStore, SponsorBrief, lintCopy, todayInLA } from "../src/lib/promoCopy";

const [id, statusArg, approver, ...noteParts] = process.argv.slice(2);
const status = CopyStatus.parse(statusArg);
if (!id || !approver || status === "draft") {
  console.error('Usage: npm run copy:review -- <id> <approved|rejected|expired> "<Approver Name>" ["note"]');
  process.exit(1);
}

const brief = SponsorBrief.parse(JSON.parse(readFileSync("content/sponsor-brief.json", "utf8")));
const store = PromoCopyStore.parse(JSON.parse(readFileSync("content/promo-copy.json", "utf8")));
const rec = store.records.find((r) => r.id === id);
if (!rec) {
  console.error(`No record ${id}`);
  process.exit(1);
}

if (status === "approved") {
  const flags = lintCopy(rec.text, brief, rec.factTrace);
  if (flags.length) {
    console.error(`Refusing to approve ${id}:`);
    flags.forEach((f) => console.error(`  ⚠ ${f.kind}: ${f.detail}`));
    process.exit(1);
  }
}

rec.status = status;
rec.review = { approver, reviewedOn: todayInLA(), notes: noteParts.join(" ") || null };
PromoCopyStore.parse(store);
writeFileSync("content/promo-copy.json", JSON.stringify(store, null, 2) + "\n");
console.log(`${id} -> ${status} by ${approver} on ${rec.review.reviewedOn}`);
