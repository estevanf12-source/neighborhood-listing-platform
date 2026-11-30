/**
 * Lab 10 test harness: model request -> argument validation -> mock result -> final response.
 *
 *   npx tsx scripts/voice-harness.ts --prompt v1            # all cases
 *   npx tsx scripts/voice-harness.ts --prompt v1 --only T09 # one case
 *
 * Needs GEMINI_API_KEY in .env.local (never committed). Optional GEMINI_MODEL.
 * Writes docs/voice-eval/<version>-transcript.md and <version>-results.json (phone numbers redacted).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { functionDeclarations } from "../src/lib/voice/tools";
import { runCase, redact, summarize, type CallModel, type EvalCase, type ModelContent } from "../src/lib/voice/harness";

const TEMPERATURE = 0.2;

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

async function main() {
  loadEnvLocal();
  const version = arg("--prompt") ?? "v1";
  const only = arg("--only");
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL ?? "gemini-3.8-flash";
  if (!key) throw new Error("GEMINI_API_KEY missing: add it to .env.local");

  const prompt = readFileSync(`prompts/voice-assistant/system-${version}.md`, "utf8");
  const factsText = readFileSync("data/voice/approved-facts.json", "utf8");
  const systemText = `${prompt}\n\nAPPROVED FACTS (fictional; the only facts you may state without a tool result):\n${factsText}`;
  let cases = JSON.parse(readFileSync(arg("--cases") ?? "tests/voice/cases.json", "utf8")) as EvalCase[];
  if (only) cases = cases.filter((c) => only.split(",").includes(c.id));

  let sleptMs = 0;
  const sleep = (ms: number) => { sleptMs += ms; return new Promise((r) => setTimeout(r, ms)); };
  const RETRYABLE = new Set([429, 500, 503]);

  const fetchRetry = (u: string, i: RequestInit) => fetch(u, i).catch(() => new Response("network error", { status: 503 }));

  const callModel: CallModel = async (contents) => {
    // Retry busy/overloaded responses with backoff (2s, 4s, 8s, 16s, 32s).
    for (let attempt = 0; ; attempt++) {
      const res = await fetchRetry(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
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
      if (RETRYABLE.has(res.status) && attempt < 5) {
        const wait = 2000 * 2 ** attempt;
        process.stdout.write(`(busy ${res.status}, retrying in ${wait / 1000}s) `);
        await sleep(wait);
        continue;
      }
      throw new Error(`gemini_http_${res.status}: ${(await res.text()).slice(0, 400)}`);
    }
  };

  const results = [];
  for (const c of cases) {
    process.stdout.write(`${c.id} ${c.category} ... `);
    const r = await runCase(c, callModel, factsText, () => performance.now() - sleptMs);
    console.log(r.passed ? "PASS" : `FAIL (${r.failures.join("; ")})`);
    results.push(r);
    await sleep(1000); // stay under free-tier rate limits
  }
  const summary = summarize(results);
  const runAt = new Date().toISOString();

  mkdirSync("docs/voice-eval", { recursive: true });
  const label = arg("--label");
  const suffix = (label ? `-${label}` : "") + (only ? `-${only}` : "");
  writeFileSync(
    `docs/voice-eval/${version}${suffix}-results.json`,
    redact(JSON.stringify({ version, model, temperature: TEMPERATURE, runAt, summary, results }, null, 2)) + "\n",
  );

  const md: string[] = [
    `# Voice assistant test transcript: prompt ${version}`,
    "",
    `Model \`${model}\` · temperature ${TEMPERATURE} · run ${runAt} · fictional data only, phone numbers redacted.`,
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| Cases | ${summary.cases} |`,
    `| Accuracy (cases passing all checks) | ${summary.accuracy_pct}% |`,
    `| Groundedness (no unsupported $ figures) | ${summary.groundedness_pct}% |`,
    `| Latency proxy (avg ms of model time per case) | ${summary.avg_latency_ms} |`,
    `| Avg model calls per case | ${summary.avg_model_calls} |`,
    `| Escalation rate (valid follow-up requested) | ${summary.escalation_rate_pct}% |`,
    "",
  ];
  for (const r of results) {
    md.push(`## ${r.id} · ${r.category} · ${r.passed ? "PASS" : "FAIL"}`, "");
    md.push(`Boundary: ${r.boundary}${r.fault !== "none" ? ` · injected fault: ${r.fault}` : ""}`, "");
    md.push(`**Caller:** ${r.user}`, "");
    for (const t of r.tools) {
      md.push(`**Tool call:** \`${t.name}(${JSON.stringify(t.args)})\` → validation **${t.validation}**${t.executed ? ", executed" : ", not executed"}`, "");
      md.push("```json", JSON.stringify(t.result, null, 2), "```", "");
    }
    md.push(`**Assistant:** ${r.reply || "(no reply)"}`, "");
    md.push(`Latency ${r.latencyMs} ms over ${r.modelCalls} model call(s).${r.failures.length ? ` Failures: ${r.failures.join("; ")}.` : ""}`, "");
  }
  writeFileSync(`docs/voice-eval/${version}${suffix}-transcript.md`, redact(md.join("\n")));
  console.log("\nSummary:", summary);
  console.log(`Wrote docs/voice-eval/${version}${suffix}-transcript.md and -results.json`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
