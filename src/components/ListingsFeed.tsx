"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicListing } from "@/lib/db/listing-schemas";

type FeedState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; listings: PublicListing[] };

const price = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function ListingsFeed({ city }: { city?: string }) {
  const [state, setState] = useState<FeedState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const qs = city ? `?city=${encodeURIComponent(city)}` : "";
    fetch(`/api/listings${qs}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { listings: PublicListing[] };
        setState({ kind: "ready", listings: body.listings });
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setState({ kind: "error" });
      });
    return () => controller.abort();
  }, [city, attempt]);

  if (state.kind === "loading") {
    return (
      <div role="status" aria-live="polite" aria-busy="true" className="py-8 text-gray-700">
        Loading listings…
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-red-900">
        <p className="font-medium">We couldn&apos;t load listings right now.</p>
        <button
          type="button"
          onClick={retry}
          className="mt-3 rounded-md bg-red-700 px-4 py-2 text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
        >
          Try again
        </button>
      </div>
    );
  }

  if (state.listings.length === 0) {
    return (
      <p role="status" className="py-8 text-gray-700">
        No approved listings yet{city ? ` in ${city}` : ""}. Check back soon.
      </p>
    );
  }

  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Approved listings">
      {state.listings.map((l) => (
        <li key={l.id}>
          <article className="h-full rounded-lg border border-gray-200 p-4 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-900">{l.title}</h3>
            <p className="mt-1 text-xl font-bold text-gray-900">{price.format(l.priceCents / 100)}</p>
            <p className="mt-1 text-gray-700">
              {l.city}, {l.state} {l.zip}
            </p>
            <p className="mt-1 text-gray-700">
              {l.bedrooms} bd · {l.bathrooms} ba{l.sqft ? ` · ${l.sqft.toLocaleString()} sq ft` : ""}
            </p>
            {l.sponsors.length > 0 && (
              <p className="mt-3 text-sm text-gray-600">
                Local sponsors: {l.sponsors.map((s) => s.name).join(", ")}
              </p>
            )}
          </article>
        </li>
      ))}
    </ul>
  );
}
