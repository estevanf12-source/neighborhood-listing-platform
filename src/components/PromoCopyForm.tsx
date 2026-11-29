"use client";

import { useId, useState } from "react";
import { DraftSubmission, MAX_COPY_LENGTH, type CopyFlag } from "@/lib/promoCopy";

type Props = { sponsorId: string; offerStartsOn: string; offerEndsOn: string; today: string };
type Issue = { path: string; message: string };

/**
 * Submit a DRAFT blurb for human review. The browser checks length and dates
 * for fast feedback; /api/promo-copy re-checks everything on the server.
 */
export default function PromoCopyForm({ sponsorId, offerStartsOn, offerEndsOn, today }: Props) {
  const id = useId();
  const [text, setText] = useState("");
  const [endsOn, setEndsOn] = useState(offerEndsOn);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [flags, setFlags] = useState<CopyFlag[] | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "saved" | "error">("idle");

  const remaining = MAX_COPY_LENGTH - text.length;
  const errorFor = (p: string) => issues.find((i) => i.path === p)?.message;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFlags(null);
    const payload = { sponsorId, text, offerStartsOn, offerEndsOn: endsOn };

    // UI validation (same Zod schema as the server).
    const local = DraftSubmission.safeParse(payload);
    const localIssues: Issue[] = local.success ? [] : local.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    if (endsOn < today) localIssues.push({ path: "offerEndsOn", message: "Offer end date is in the past." });
    if (localIssues.length) {
      setIssues(localIssues);
      setState("error");
      return;
    }

    setState("sending");
    try {
      const res = await fetch("/api/promo-copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        setIssues(body.error?.issues ?? [{ path: "form", message: "Something went wrong. Try again." }]);
        setState("error");
        return;
      }
      setIssues([]);
      setFlags(body.flags);
      setState("saved");
    } catch {
      setIssues([{ path: "form", message: "Network error — your draft was not sent." }]);
      setState("error");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-xl border border-gray-200 p-4">
      <div>
        <label htmlFor={`${id}-text`} className="block text-sm font-medium text-gray-900">
          Draft sponsor blurb
        </label>
        <textarea
          id={`${id}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_COPY_LENGTH}
          rows={3}
          aria-describedby={`${id}-count ${id}-text-err`}
          aria-invalid={Boolean(errorFor("text"))}
          className="mt-1 w-full rounded-md border border-gray-300 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        />
        <p id={`${id}-count`} aria-live="polite" className={`text-xs ${remaining < 10 ? "text-red-700" : "text-gray-600"}`}>
          {remaining} of {MAX_COPY_LENGTH} characters left
        </p>
        {errorFor("text") && <p id={`${id}-text-err`} className="text-sm text-red-700">{errorFor("text")}</p>}
      </div>

      <div>
        <label htmlFor={`${id}-end`} className="block text-sm font-medium text-gray-900">
          Offer end date
        </label>
        <input
          id={`${id}-end`}
          type="date"
          value={endsOn}
          min={today > offerStartsOn ? today : offerStartsOn}
          max={offerEndsOn}
          onChange={(e) => setEndsOn(e.target.value)}
          aria-describedby={`${id}-end-err`}
          aria-invalid={Boolean(errorFor("offerEndsOn"))}
          className="mt-1 rounded-md border border-gray-300 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        />
        {errorFor("offerEndsOn") && <p id={`${id}-end-err`} className="text-sm text-red-700">{errorFor("offerEndsOn")}</p>}
      </div>

      <button
        type="submit"
        disabled={state === "sending"}
        className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
      >
        {state === "sending" ? "Checking…" : "Submit draft for review"}
      </button>

      <div role="status" aria-live="polite" className="text-sm">
        {errorFor("form") && <p className="text-red-700">{errorFor("form")}</p>}
        {state === "saved" && flags && (
          <div>
            <p className="text-gray-900">Saved as <strong>draft</strong>. It will not appear on the site until a reviewer approves it.</p>
            {flags.length > 0 ? (
              <ul className="mt-1 list-disc pl-5 text-amber-900">
                {flags.map((f, i) => (
                  <li key={i}>{f.kind}: {f.detail}</li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-700">No automated flags. A human still reviews every sentence.</p>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
