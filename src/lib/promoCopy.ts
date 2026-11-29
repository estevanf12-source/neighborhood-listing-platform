import { z } from "zod";

/**
 * Lab 7 — sponsor copy contract.
 *
 * Raw model output lives in content/ai-raw/ and is NEVER imported by the app.
 * Reviewed records live in content/promo-copy.json. The UI only ever receives
 * records whose *effective* status is "approved" (see getDisplayableCopy).
 */

export const MAX_COPY_LENGTH = 120;

export const CopyStatus = z.enum(["draft", "approved", "rejected", "expired"]);
export type CopyStatus = z.infer<typeof CopyStatus>;

/** Effective status adds the extension state "scheduled" (approved, but the offer has not started). */
export type EffectiveStatus = CopyStatus | "scheduled";

const IsoDate = z.iso.date({ error: "Use a YYYY-MM-DD date." });

// ---------- Sponsor brief (facts-only source of truth) ----------------------
export const SponsorBrief = z.object({
  briefId: z.string().min(1),
  sponsorId: z.string().min(1),
  version: z.number().int().positive(),
  facts: z
    .array(z.object({ id: z.string().regex(/^F\d+$/), label: z.string(), value: z.string().min(1) }))
    .min(1),
  offer: z.object({ startsOn: IsoDate, endsOn: IsoDate }),
  maxCharacters: z.number().int().positive().max(MAX_COPY_LENGTH),
  prohibitedWording: z.array(z.string().min(1)),
});
export type SponsorBrief = z.infer<typeof SponsorBrief>;

// ---------- Copy record ------------------------------------------------------
const FactTraceEntry = z.object({
  phrase: z.string().min(1),
  factId: z.string().regex(/^F\d+$/, { error: "factId must look like F1, F2, ..." }),
});

export const PromoCopyRecord = z
  .object({
    id: z.string().min(1),
    sponsorId: z.string().min(1),
    briefId: z.string().min(1),
    text: z
      .string()
      .trim()
      .min(1, { error: "Copy cannot be empty." })
      .max(MAX_COPY_LENGTH, { error: `Copy must be ${MAX_COPY_LENGTH} characters or fewer.` }),
    status: CopyStatus,
    offerStartsOn: IsoDate,
    offerEndsOn: IsoDate,
    factTrace: z.array(FactTraceEntry).min(1, { error: "Every variant needs a fact-to-phrase trace." }),
    provenance: z.object({
      tool: z.string().min(1), // e.g. "Google AI Studio"
      model: z.string().min(1), // e.g. "gemini-…" exactly as shown in AI Studio
      promptRef: z.string().min(1), // pointer into docs/ai-log.md
      rawOutputRef: z.string().min(1), // file in content/ai-raw/
      generatedAt: z.string().min(1),
      humanEdits: z.string().nullable(), // what the reviewer changed, if anything
    }),
    review: z
      .object({
        approver: z.string().min(2),
        reviewedOn: IsoDate,
        notes: z.string().nullable(),
      })
      .nullable(),
  })
  .superRefine((rec, ctx) => {
    if (rec.offerEndsOn < rec.offerStartsOn) {
      ctx.addIssue({ code: "custom", path: ["offerEndsOn"], message: "Offer end date must be on or after the start date." });
    }
    if ((rec.status === "approved" || rec.status === "rejected") && !rec.review) {
      ctx.addIssue({ code: "custom", path: ["review"], message: `A ${rec.status} record must name an approver and review date.` });
    }
  });
export type PromoCopyRecord = z.infer<typeof PromoCopyRecord>;

export const PromoCopyStore = z.object({ records: z.array(PromoCopyRecord) });

// ---------- Language checks --------------------------------------------------
export type CopyFlag = { kind: "superlative" | "guarantee" | "urgency" | "demographic" | "prohibited" | "unverifiable" | "length" | "trace"; detail: string };

const RULES: { kind: CopyFlag["kind"]; pattern: RegExp }[] = [
  { kind: "superlative", pattern: /\b(best|greatest|finest|top[- ]rated|#1|number one|unbeatable|cheapest|lowest|ultimate|amazing|incredible)\b/i },
  { kind: "guarantee", pattern: /\b(guarantee[sd]?|promise[sd]?|risk[- ]free|100%|always|never)\b/i },
  { kind: "urgency", pattern: /\b(hurry|act now|last chance|limited[- ]time|today only|don'?t miss|ends soon|while supplies last|before it'?s gone|now or never)\b|!/i },
  { kind: "demographic", pattern: /\b(for (men|women|moms|dads|families|kids|seniors|students|millennials|young professionals)|ladies|guys)\b/i },
];

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Normalize so "Dec 31" and "2026-12-31" can be compared against facts loosely. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();

/**
 * Flags language a human reviewer must look at. A clean result does NOT mean
 * approved — every sentence still needs human review.
 */
export function lintCopy(text: string, brief: SponsorBrief, trace: { phrase: string; factId: string }[] = []): CopyFlag[] {
  const flags: CopyFlag[] = [];

  if (text.length > brief.maxCharacters) {
    flags.push({ kind: "length", detail: `${text.length} characters (limit ${brief.maxCharacters}).` });
  }

  for (const rule of RULES) {
    const m = text.match(rule.pattern);
    if (m) flags.push({ kind: rule.kind, detail: `"${m[0]}"` });
  }

  for (const word of brief.prohibitedWording) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(word.toLowerCase())}([^a-z0-9]|$)`, "i");
    if (re.test(text)) flags.push({ kind: "prohibited", detail: `"${word}" is on the brief's prohibited list.` });
  }

  // Numbers (percentages, prices, codes with digits) must appear in some fact.
  const factText = norm(brief.facts.map((f) => f.value).join(" "));
  for (const token of text.match(/\$?\d[\d,.]*%?|\b[A-Z]+\d+\b/g) ?? []) {
    if (!factText.includes(norm(token))) {
      flags.push({ kind: "unverifiable", detail: `"${token}" does not appear in any approved fact.` });
    }
  }

  // Fact trace: each traced phrase must be in the text and point at a real fact.
  const factIds = new Set(brief.facts.map((f) => f.id));
  for (const t of trace) {
    if (!factIds.has(t.factId)) flags.push({ kind: "trace", detail: `${t.factId} is not a fact in ${brief.briefId}.` });
    if (!text.toLowerCase().includes(t.phrase.toLowerCase())) {
      flags.push({ kind: "trace", detail: `Traced phrase "${t.phrase}" is not in the copy.` });
    }
  }
  // The business name must always be traced (F1) so the ad is attributable.
  if (trace.length > 0 && !trace.some((t) => t.factId === "F1")) {
    flags.push({ kind: "trace", detail: "No phrase is traced to F1 (business name)." });
  }

  return flags;
}

// ---------- Status + display -------------------------------------------------
/** Today's date as YYYY-MM-DD in Los Angeles time (campaign dates are local). */
export function todayInLA(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}

/**
 * Scheduled expiration (extension): an approved record automatically becomes
 * "expired" the day after offerEndsOn and is "scheduled" before offerStartsOn.
 * No cron job is needed — status is computed at read time.
 */
export function effectiveStatus(rec: Pick<PromoCopyRecord, "status" | "offerStartsOn" | "offerEndsOn">, today: string): EffectiveStatus {
  if (rec.status !== "approved") return rec.status;
  if (today > rec.offerEndsOn) return "expired";
  if (today < rec.offerStartsOn) return "scheduled";
  return "approved";
}

/** What the UI is allowed to see: text + the facts it came from + approval stamp. */
export type DisplayableCopy = {
  id: string;
  text: string;
  sourceFactIds: string[];
  approvedBy: string;
  approvedOn: string;
  offerEndsOn: string;
};

/** The ONLY function the app uses to read copy. Drafts, rejected, scheduled and expired never leave here. */
export function getDisplayableCopy(records: PromoCopyRecord[], sponsorId: string, today: string): DisplayableCopy | null {
  const live = records
    .filter((r) => r.sponsorId === sponsorId && r.review && effectiveStatus(r, today) === "approved")
    .sort((a, b) => (b.review!.reviewedOn.localeCompare(a.review!.reviewedOn)) || a.id.localeCompare(b.id));
  const r = live[0];
  if (!r) return null;
  return {
    id: r.id,
    text: r.text,
    sourceFactIds: [...new Set(r.factTrace.map((t) => t.factId))].sort(),
    approvedBy: r.review!.approver,
    approvedOn: r.review!.reviewedOn,
    offerEndsOn: r.offerEndsOn,
  };
}

// ---------- Draft submission (server + UI share this) -----------------------
export const DraftSubmission = z
  .object({
    sponsorId: z.string().min(1),
    text: z
      .string()
      .trim()
      .min(1, { error: "Copy cannot be empty." })
      .max(MAX_COPY_LENGTH, { error: `Copy must be ${MAX_COPY_LENGTH} characters or fewer.` }),
    offerStartsOn: IsoDate,
    offerEndsOn: IsoDate,
  })
  .superRefine((d, ctx) => {
    if (d.offerEndsOn < d.offerStartsOn) {
      ctx.addIssue({ code: "custom", path: ["offerEndsOn"], message: "Offer end date must be on or after the start date." });
    }
  });
export type DraftSubmission = z.infer<typeof DraftSubmission>;

/**
 * Server-side validation for a new draft. Re-checks everything the form checks
 * (never trust the browser), plus: end date not in the past, dates inside the
 * sponsor's approved offer window, and language flags from lintCopy.
 */
export function validateDraftSubmission(body: unknown, brief: SponsorBrief, today: string) {
  const parsed = DraftSubmission.safeParse(body);
  const issues: { path: string; message: string }[] = parsed.success
    ? []
    : parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));

  if (parsed.success) {
    const d = parsed.data;
    if (d.sponsorId !== brief.sponsorId) issues.push({ path: "sponsorId", message: "Unknown sponsor." });
    if (d.offerEndsOn < today) issues.push({ path: "offerEndsOn", message: "Offer end date is in the past." });
    if (d.offerStartsOn < brief.offer.startsOn || d.offerEndsOn > brief.offer.endsOn) {
      issues.push({
        path: "offerEndsOn",
        message: `Dates must fall inside the approved offer window (${brief.offer.startsOn} to ${brief.offer.endsOn}).`,
      });
    }
  }

  if (issues.length) {
    return { ok: false as const, status: 400, body: { error: { code: "VALIDATION_FAILED", message: "Draft copy failed validation.", issues } } };
  }

  const flags = lintCopy(parsed.data!.text, brief);
  // Drafts are always stored as "draft"; a human approves later. Flags are returned so the reviewer sees them.
  return { ok: true as const, status: 201, body: { status: "draft" as const, draft: parsed.data!, flags } };
}
