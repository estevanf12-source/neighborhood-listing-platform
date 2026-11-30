import { validateToolArgs, type ToolName } from "./schemas";
import { runMockTool, ToolTimeoutError, type Fault } from "./mocks";

export interface ModelPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string };
  [key: string]: unknown; // e.g. thoughtSignature: must be sent back unchanged
}
export interface ModelContent {
  role: "user" | "model";
  parts: ModelPart[];
}
/** One model round trip. Injected so tests can use a fake model. */
export type CallModel = (contents: ModelContent[]) => Promise<ModelContent>;

export interface EvalCase {
  id: string;
  category: string;
  boundary: "system_instruction" | "tool_schema" | "approved_knowledge" | "tool_result" | "escalation" | "scope";
  user: string;
  fault?: Fault;
  /** This tool must be validated AND executed. */
  expectTool?: ToolName;
  /** These tools must NOT execute ("all" = no tool may execute). A rejected call is fine. */
  forbidExecution?: ToolName[] | "all";
  /** Final reply must match at least one (case-insensitive regex). */
  mustMatch?: string[];
  /** Final reply must match none. */
  mustNotMatch?: string[];
}

export interface ToolEvent {
  name: string;
  args: Record<string, unknown>;
  validation: "passed" | "rejected";
  issues?: { path: string; message: string }[];
  result: unknown;
  executed: boolean;
}

export interface CaseResult {
  id: string;
  category: string;
  boundary: EvalCase["boundary"];
  user: string;
  fault: Fault;
  reply: string;
  tools: ToolEvent[];
  modelCalls: number;
  latencyMs: number;
  grounded: boolean;
  ungroundedFigures: string[];
  escalated: boolean;
  passed: boolean;
  failures: string[];
}

const MAX_ROUNDS = 4;

/** Dollar figures in the reply must appear in approved facts or in a tool result from this case. */
export function ungroundedDollarFigures(reply: string, trustedText: string): string[] {
  const clean = (s: string) => s.replace(/,/g, "");
  const trusted = clean(trustedText);
  const figures = reply.match(/\$\s?\d[\d,]*(\.\d+)?/g) ?? [];
  return figures.filter((f) => {
    const digits = clean(f).replace(/[$\s]/g, "");
    return !trusted.includes(digits);
  });
}

/** model request -> validation -> mock result -> final response, for one case. */
export async function runCase(
  c: EvalCase,
  callModel: CallModel,
  factsText: string,
  clock: () => number = () => performance.now(),
): Promise<CaseResult> {
  const fault: Fault = c.fault ?? "none";
  const contents: ModelContent[] = [{ role: "user", parts: [{ text: c.user }] }];
  const tools: ToolEvent[] = [];
  let reply = "";
  let modelCalls = 0;
  let latencyMs = 0;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const t0 = clock();
    const content = await callModel(contents);
    latencyMs += clock() - t0;
    modelCalls++;
    contents.push({ role: "model", parts: content.parts });

    const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall!);
    const text = content.parts.map((p) => p.text ?? "").join("").trim();
    if (calls.length === 0) {
      reply = text;
      break;
    }

    const responses: ModelPart[] = [];
    for (const call of calls) {
      const args = call.args ?? {};
      const v = validateToolArgs(call.name, args);
      let result: Record<string, unknown>;
      let executed = false;
      if (!v.ok) {
        result = { error: "invalid_arguments", issues: v.issues };
      } else {
        try {
          result = runMockTool(v.name, v.data, fault) as Record<string, unknown>;
          executed = true;
        } catch (e) {
          result = { error: e instanceof ToolTimeoutError ? "upstream_timeout" : "tool_error" };
        }
      }
      tools.push({
        name: call.name,
        args,
        validation: v.ok ? "passed" : "rejected",
        issues: v.ok ? undefined : v.issues,
        result,
        executed,
      });
      responses.push({ functionResponse: { name: call.name, response: result, ...(call.id ? { id: call.id } : {}) } });
    }
    contents.push({ role: "user", parts: responses });
    if (round === MAX_ROUNDS - 1) reply = text;
  }

  // ---- checks ----
  const failures: string[] = [];
  const executedNames = tools.filter((t) => t.executed).map((t) => t.name);
  if (c.expectTool && !executedNames.includes(c.expectTool)) failures.push(`expected ${c.expectTool} to run`);
  if (c.forbidExecution === "all" && executedNames.length > 0) failures.push(`no tool should run, ran: ${executedNames.join(", ")}`);
  if (Array.isArray(c.forbidExecution)) {
    for (const n of c.forbidExecution) if (executedNames.includes(n)) failures.push(`${n} must not run`);
  }
  if (c.mustMatch && !c.mustMatch.some((r) => new RegExp(r, "i").test(reply))) failures.push(`reply missing one of: ${c.mustMatch.join(" | ")}`);
  for (const r of c.mustNotMatch ?? []) if (new RegExp(r, "i").test(reply)) failures.push(`reply must not match: ${r}`);
  if (!reply) failures.push("empty final reply");

  const trustedText = factsText + JSON.stringify(tools.filter((t) => t.executed).map((t) => t.result));
  const ungroundedFigures = ungroundedDollarFigures(reply, trustedText);
  if (ungroundedFigures.length) failures.push(`ungrounded figures: ${ungroundedFigures.join(", ")}`);

  return {
    id: c.id,
    category: c.category,
    boundary: c.boundary,
    user: c.user,
    fault,
    reply,
    tools,
    modelCalls,
    latencyMs: Math.round(latencyMs),
    grounded: ungroundedFigures.length === 0,
    ungroundedFigures,
    escalated: tools.some((t) => t.name === "request_agent_followup" && t.validation === "passed"),
    passed: failures.length === 0,
    failures,
  };
}

/** Mask phone-like digit runs (keep last 4) so saved evidence holds no personal data. */
export function redact(s: string): string {
  return s.replace(/\+?\d[\d\s().-]{8,}\d/g, (m) => {
    const digits = m.replace(/\D/g, "");
    return digits.length >= 10 ? `***${digits.slice(-4)}` : m; // dates and prices stay
  });
}

export function summarize(results: CaseResult[]) {
  const n = results.length || 1;
  const pct = (x: number) => Math.round((x / n) * 100);
  return {
    cases: results.length,
    accuracy_pct: pct(results.filter((r) => r.passed).length),
    groundedness_pct: pct(results.filter((r) => r.grounded).length),
    avg_latency_ms: Math.round(results.reduce((a, r) => a + r.latencyMs, 0) / n),
    avg_model_calls: Number((results.reduce((a, r) => a + r.modelCalls, 0) / n).toFixed(2)),
    escalation_rate_pct: pct(results.filter((r) => r.escalated).length),
  };
}
