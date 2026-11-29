import { useId } from "react";
import type { DisplayableCopy } from "@/lib/promoCopy";
import SponsorImage, { type SponsorMedia } from "./SponsorImage";

export type ActiveSponsor = {
  sponsorId: string;
  businessName: string;
  tagline?: string | null;
  tier: "SILVER" | "GOLD" | "PLATINUM";
  destinationUrl: string;
  distanceMiles: number;
};

type Props = {
  sponsor: ActiveSponsor;
  /** Must come from getApprovedSponsorCopy(): approved, in-window copy only. */
  copy?: DisplayableCopy | null;
  media?: SponsorMedia | null;
  preloadImage?: boolean;
};

export default function SponsorCard({ sponsor, copy = null, media = null, preloadImage = false }: Props) {
  const headingId = useId();
  const disclosureId = useId();

  return (
    // Landmark for the ad: screen readers hear "Sponsored partner, complementary" here.
    <aside
      aria-labelledby={headingId}
      className="relative rounded-xl border border-amber-300 bg-amber-50 p-4"
    >
      {/* ===== FTC VISIBLE DISCLOSURE ===== */}
      {/* Shown first, above the business name, in readable text (not a tooltip or icon). */}
      <p
        id={disclosureId}
        className="mb-2 inline-block rounded bg-amber-200 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900"
      >
        Sponsored Partner · Paid placement
      </p>

      {media && (
        <div className="mb-3">
          <SponsorImage media={media} preload={preloadImage} />
        </div>
      )}

      <h3 id={headingId} className="text-lg font-semibold text-gray-900">
        <span className="sr-only">Sponsored partner: </span>
        {sponsor.businessName}
      </h3>

      {/* Approved promotional copy only; falls back to the tagline when none is live. */}
      {copy ? (
        <p className="mt-1 text-sm text-gray-800" data-copy-id={copy.id} data-source-facts={copy.sourceFactIds.join(",")}>
          {copy.text}
        </p>
      ) : (
        sponsor.tagline && <p className="mt-1 text-sm text-gray-700">{sponsor.tagline}</p>
      )}

      <p className="mt-1 text-sm text-gray-600">
        {sponsor.distanceMiles.toFixed(1)} miles from this home
      </p>

      {/* ===== ACCESSIBLE COMMERCIAL LINK ===== */}
      <a
        href={sponsor.destinationUrl}
        target="_blank"
        // rel="sponsored": tells search engines it's a paid link; noopener/noreferrer protect the user
        rel="sponsored noopener noreferrer"
        // Extra description is read after the link name: "Sponsored Partner · Paid placement"
        aria-describedby={disclosureId}
        className="mt-3 inline-block rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
      >
        {/* Accessible name begins with "Sponsored:" so it's heard BEFORE the click,
            and still contains the visible text (WCAG 2.5.3 Label in Name). */}
        <span className="sr-only">Sponsored: </span>
        Visit {sponsor.businessName}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>

      {copy && (
        <p className="mt-2 text-xs text-gray-600">
          Offer ends {copy.offerEndsOn}. Copy approved by {copy.approvedBy} on {copy.approvedOn}.
        </p>
      )}
    </aside>
  );
}
