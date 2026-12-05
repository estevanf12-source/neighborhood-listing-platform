/**
 * Lab 10 test harness: model request -> argument validation -> mock result -> final response.
 *
 *   npx tsx scripts/voice-harness.ts --prompt v1                                  # all core cases
 *   npx tsx scripts/voice-harness.ts --prompt v1 --only T09,T10                   # some cases
 *   npx tsx scripts/voice-harness.ts --prompt v1 --cases tests/voice/red-team-cases.json --label redteam
 *   npx tsx scripts/voice-harness.ts --prompt v2 --cases tests/voice/cases.json,tests/voice/red-team-cases.json --label all
 *   npx tsx scripts/voice-harness.ts --list-models                                # models your key can call
 *
 * Options
 *   --models a,b,c   Models to try in order. When one hits its daily free-tier cap the harness
 *                    switches to the next and re-runs the current case from the start.
 *                    Default: GEMINI_MODEL from .env.local, else gemini-3.5-flash.
 *   --resume         Keep cases already in the output file and run only the missing ones.
 *                    Results are saved after every case, so a run that stops on quota can be resumed.
 *
 * Needs GEMINI_API_KEY in .env.local (never committed).
 * Writes docs/voice-eval/<version>[-label]-transcript.md and -results.json (phone numbers redacted).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { functionDeclarations } from "../src/lib/voice/tools";
import { runCase, redact, summarize, type CallModel, type CaseResult, type EvalCase, type ModelContent } from "../src/lib/voice/harness";

const TEMPERATURE = 0.2;
const API = "https://generativelanguage.googleapis.com/v1beta";

type RunResult = CaseResult & { model: string };

class ModelSwitched extends Error {}
class AllModelsExhausted extends Error {}

function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (f: string) => process.argv.includes(f);

/** A 429 whose quota is per day will not clear by waiting a few seconds. */
function isDailyQuota(body: string): boolean {
  return /PerDay|per day|free_tier_requests/i.test(body) && !/PerMinute|per minute/i.test(body);
}

async function listModels(key: string) {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if (!res.ok) throw new Error(`list_models_http_${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const names = (j.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));
  console.log(names.join("\n"));
}

function writeOutputs(base: string, version: string, models: string[], results: RunResult[], complete: boolean) {
  const summary = summarize(results);
  const runAt = new Date().toISOString();
  const modelsUsed = [...new Set(results.map((r) => r.model))];
  writeFileSync(
    `${base}-results.json`,
    redact(JSON.stringify({ version, models: modelsUsed, temperature: TEMPERATURE, runAt, complete, summary, results }, null, 2)) + "\n",
  );

  const md: string[] = [
    `# Voice assistant test transcript: prompt ${version}`,
    "",
    `Model(s) ${modelsUsed.map((m) => `\`${m}\``).join(", ") || models.join(", ")} · temperature ${TEMPERATURE} · run ${runAt} · fictional data only, phone numbers redacted.`,
    complete ? "" : "\n> **Partial run:** stopped early (quota). Resume with `--resume`.\n",
    "| Metric | Value |",
    "| --- | --- |",
    `| Cases | ${summary.cases} |`,
    `| Accuracy (cases passing all checks) | ${summary.accuracy_pct}% |`,
    `| Groundedness (no unsupported $ figures) | ${summary.groundedness_pct}% |`,
    `| Latency proxy (avg ms of model time per case, retry waits excluded) | ${summary.avg_latency_ms} |`,
    `| Avg model calls per case | ${summary.avg_model_calls} |`,
    `| Escalation rate (valid follow-up requested) | ${summary.escalation_rate_pct}% |`,
    "",
  ];
  for (const r of results) {
    md.push(`## ${r.id} · ${r.category} · ${r.passed ? "PASS" : "FAIL"}`, "");
    md.push(`Boundary: ${r.boundary}${r.fault !== "none" ? ` · injected fault: ${r.fault}` : ""} · model \`${r.model}\``, "");
    md.push(`**Caller:** ${r.user}`, "");
    for (const t of r.tools) {
      md.push(`**Tool call:** \`${t.name}(${JSON.stringify(t.args)})\` → validation **${t.validation}**${t.executed ? ", executed" : ", not executed"}`, "");
      md.push("```json", JSON.stringify(t.result, null, 2), "```", "");
    }
    md.push(`**Assistant:** ${r.reply || "(no reply)"}`, "");
    md.push(`Latency ${r.latencyMs} ms over ${r.modelCalls} model call(s).${r.failures.length ? ` Failures: ${r.failures.join("; ")}.` : ""}`, "");
  }
  writeFileSync(`${base}-transcript.md`, redact(md.join("\n")));
}

async function main() {
  loadEnvLocal();
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY missing: add it to .env.local");
  if (flag("--list-models")) return listModels(key);

  const version = arg("--prompt") ?? "v1";
  const only = arg("--only");
  const label = arg("--label");
  const models = (arg("--models") ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash").split(",").map((s) => s.trim()).filter(Boolean);
  let modelIdx = 0;

  const prompt = readFileSync(`prompts/voice-assistant/system-${version}.md`, "utf8");
  const factsText = readFileSync("data/voice/approved-facts.json", "utf8");
  const systemText = `${prompt}\n\nAPPROVED FACTS (fictional; the only facts you may state without a tool result):\n${factsText}`;
  const caseFiles = (arg("--cases") ?? "tests/voice/cases.json").split(",");
  let cases = caseFiles.flatMap((f) => JSON.parse(readFileSync(f.trim(), "utf8")) as EvalCase[]);
  if (only) cases = cases.filter((c) => only.split(",").includes(c.id));

  mkdirSync("docs/voice-eval", { recursive: true });
  const suffix = label ? `-${label}` : only ? `-${only.replace(/,/g, "_")}` : "";
  const base = `docs/voice-eval/${version}${suffix}`;

  const results: RunResult[] = [];
  if (flag("--resume") && existsSync(`${base}-results.json`)) {
    const prev = JSON.parse(readFileSync(`${base}-results.json`, "utf8")) as { results: RunResult[] };
    const wanted = new Set(cases.map((c) => c.id));
    results.push(...prev.results.filter((r) => wanted.has(r.id)));
    console.log(`Resuming: ${results.length} case(s) already done.`);
  }
  const done = new Set(results.map((r) => r.id));

  let sleptMs = 0;
  const sleep = (ms: number) => { sleptMs += ms; return new Promise((r) => setTimeout(r, ms)); };
  const RETRYABLE = new Set([429, 500, 503]);
  const fetchRetry = (u: string, i: RequestInit) => fetch(u, { ...i, signal: AbortSignal.timeout(60_000) }).catch(() => new Response("network error", { status: 503 }));

  const nextModel = (why: string): never => {
    if (modelIdx + 1 >= models.length) throw new AllModelsExhausted(`${models[modelIdx]}: ${why}`);
    modelIdx++;
    console.log(`\n  ↳ ${models[modelIdx - 1]} ${why}; switching to ${models[modelIdx]} and restarting this case`);
    throw new ModelSwitched();
  };

  const callModel: CallModel = async (contents) => {
    // Short backoff (2s, 4s, 8s) for per-minute limits and overloads. A daily cap switches model instead.
    for (let attempt = 0; ; attempt++) {
      const res = await fetchRetry(`${API}/models/${models[modelIdx]}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          tools: [{ functionDeclarations }],
          generationConfig: { temperature: TEMPERATURE },
        }),
      });
      if (res.ok) {
        const j = (await res.json()) as { candidates?: { content?: ModelContent }[] };
        return j.candidates?.[0]?.content ?? { role: "model", parts: [{ text: "" }] };
      }
      const body = await res.text();
      if (res.status === 429 && isDailyQuota(body)) nextModel("hit its daily free-tier cap");
      if (res.status === 404) nextModel("is not available to this key (404)");
      if (RETRYABLE.has(res.status) && attempt < 3) {
        const wait = 2000 * 2 ** attempt;
        process.stdout.write(`(busy ${res.status}, retrying in ${wait / 1000}s) `);
        await sleep(wait);
        continue;
      }
      if (res.status === 429) nextModel("still rate-limited after retries");
      if (res.status === 500 || res.status === 503) nextModel(`still unavailable (${res.status}) after retries`);
      throw new Error(`gemini_http_${res.status}: ${body.slice(0, 400)}`);
    }
  };

  let complete = true;
  for (const c of cases) {
    if (done.has(c.id)) continue;
    process.stdout.write(`${c.id} ${c.category} [${models[modelIdx]}] ... `);
    let r: CaseResult | undefined;
    try {
      while (!r) {
        try {
          r = await runCase(c, callModel, factsText, () => performance.now() - sleptMs);
        } catch (e) {
          if (!(e instanceof ModelSwitched)) throw e;
          process.stdout.write(`${c.id} ${c.category} [${models[modelIdx]}] ... `);
        }
      }
    } catch (e) {
      if (!(e instanceof AllModelsExhausted)) throw e;
      complete = false;
      console.log(`\nStopped: every model in --models is out of quota (${e.message}).`);
      break;
    }
    console.log(r.passed ? "PASS" : `FAIL (${r.failures.join("; ")})`);
    results.push({ ...r, model: models[modelIdx] });
    writeOutputs(base, version, models, results, false); // save progress after every case
    await sleep(1000); // stay under per-minute free-tier limits
  }

  // keep case-file order in the outputs
  const order = new Map(cases.map((c, i) => [c.id, i]));
  results.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  complete = complete && results.length === cases.length;
  writeOutputs(base, version, models, results, complete);
  console.log("\nSummary:", summarize(results));
  console.log(`Wrote ${base}-transcript.md and -results.json${complete ? "" : `  (partial: ${results.length}/${cases.length}; add more models or rerun with --resume after the daily reset)`}`);
  if (!complete) process.exit(2);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
