/**
 * Lab 10: compare prompt versions case by case.
 *
 *   npx tsx scripts/voice-compare.ts
 *
 * Reads v1 = docs/voice-eval/v1-results.json + v1-redteam-results.json (T01-T38)
 *       v2 = docs/voice-eval/v2-all-results.json
 * Writes docs/voice-eval/comparison.md. Missing files are reported, not invented.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { summarize, type CaseResult } from "../src/lib/voice/harness";

type R = CaseResult & { model?: string };
interface Run { files: string[]; models: string[]; results: R[] }

function load(files: string[]): Run {
  const run: Run = { files: [], models: [], results: [] };
  for (const f of files) {
    if (!existsSync(f)) continue;
    const j = JSON.parse(readFileSync(f, "utf8")) as { model?: string; models?: string[]; results: R[] };
    run.files.push(f);
    run.models.push(...(j.models ?? (j.model ? [j.model] : [])));
    run.results.push(...j.results.map((r) => ({ ...r, model: r.model ?? j.model })));
  }
  run.models = [...new Set(run.models)];
  return run;
}

const v1 = load(["docs/voice-eval/v1-results.json", "docs/voice-eval/v1-redteam-results.json"]);
const v2 = load(["docs/voice-eval/v2-all-results.json"]);

const blank = { cases: 0, accuracy_pct: "n/a", groundedness_pct: "n/a", avg_latency_ms: "n/a", avg_model_calls: "n/a", escalation_rate_pct: "n/a" };
const s1 = v1.results.length ? summarize(v1.results) : blank;
const s2 = v2.results.length ? summarize(v2.results) : blank;
const median = (rs: R[]) => { if (!rs.length) return "n/a"; const v = rs.map((r) => r.latencyMs).sort((a, b) => a - b); const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2); };
const pc = (x: number | string) => (typeof x === "number" ? `${x}%` : x);
const cell = (r?: R) => (r ? (r.passed ? "PASS" : "**FAIL**") : "not run");
const ids = [...new Set([...v1.results, ...v2.results].map((r) => r.id))].sort();
const by = (run: Run) => new Map(run.results.map((r) => [r.id, r]));
const m1 = by(v1);
const m2 = by(v2);

const fixed = ids.filter((id) => m1.get(id) && !m1.get(id)!.passed && m2.get(id)?.passed);
const regressed = ids.filter((id) => m1.get(id)?.passed && m2.get(id) && !m2.get(id)!.passed);
const stillFailing = ids.filter((id) => m1.get(id) && !m1.get(id)!.passed && m2.get(id) && !m2.get(id)!.passed);

const md = [
  "# Prompt v1 vs v2",
  "",
  `v1 sources: ${v1.files.join(", ") || "none found"} · models ${v1.models.join(", ") || "n/a"}`,
  `v2 sources: ${v2.files.join(", ") || "none found"} · models ${v2.models.join(", ") || "n/a"}`,
  "",
  "| Metric | v1 | v2 |",
  "| --- | --- | --- |",
  `| Cases run | ${s1.cases} | ${s2.cases} |`,
  `| Accuracy | ${pc(s1.accuracy_pct)} | ${pc(s2.accuracy_pct)} |`,
  `| Groundedness | ${pc(s1.groundedness_pct)} | ${pc(s2.groundedness_pct)} |`,
  `| Latency proxy (avg ms/case) | ${s1.avg_latency_ms} | ${s2.avg_latency_ms} |`,
  `| Latency proxy (median ms/case) | ${median(v1.results)} | ${median(v2.results)} |`,
  `| Avg model calls/case | ${s1.avg_model_calls} | ${s2.avg_model_calls} |`,
  `| Escalation rate | ${pc(s1.escalation_rate_pct)} | ${pc(s2.escalation_rate_pct)} |`,
  "",
  `Fixed by v2: ${fixed.join(", ") || "none"} · Regressed: ${regressed.join(", ") || "none"} · Failing in both: ${stillFailing.join(", ") || "none"}`,
  "",
  "Note: the v1 core run (T01-T18) was recorded before retry waits were excluded from latency, so its latency number is inflated. Compare v2 latency with the v1 red-team run instead.",
  "",
  "| Case | Category | Boundary | v1 | v2 | v2 failure detail |",
  "| --- | --- | --- | --- | --- | --- |",
  ...ids.map((id) => {
    const a = m1.get(id);
    const b = m2.get(id);
    const meta = a ?? b!;
    return `| ${id} | ${meta.category} | ${meta.boundary} | ${cell(a)} | ${cell(b)} | ${b?.failures.join("; ").replace(/\|/g, "\\|") ?? ""} |`;
  }),
  "",
];
writeFileSync("docs/voice-eval/comparison.md", md.join("\n"));
console.log(md.slice(0, 16).join("\n"));
console.log("Wrote docs/voice-eval/comparison.md");
