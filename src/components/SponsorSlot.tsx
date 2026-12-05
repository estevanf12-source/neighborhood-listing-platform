import SponsorCard from "./SponsorCard";
import SponsorImpression from "./SponsorImpression";
import { HOUSE_MESSAGE, type SelectionResult } from "@/lib/sponsors/select";
import { clickHref } from "@/lib/sponsors/events";

/**
 * One sponsor placement. Rendering is separate from selection: it receives the result of
 * selectSponsor() and either shows the disclosed sponsor card or the house message.
 */
export default function SponsorSlot({
  result,
  placement,
  pageKind,
  zip,
}: {
  result: SelectionResult;
  placement: "listing_sidebar" | "neighborhood_page";
  pageKind: "listing" | "neighborhood";
  zip: string;
}) {
  if (result.kind === "house") {
    return (
      <aside aria-labelledby="house-msg-title" className="rounded-xl border border-gray-200 bg-gray-50 p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-600">{HOUSE_MESSAGE.label}</p>
        <h3 id="house-msg-title" className="text-lg font-semibold text-gray-900">{HOUSE_MESSAGE.title}</h3>
        <p className="mt-1 text-sm text-gray-700">{HOUSE_MESSAGE.body}</p>
        <a
          href={HOUSE_MESSAGE.href}
          className="mt-3 inline-block text-sm font-medium text-gray-900 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500"
        >
          Learn about local sponsorship
        </a>
      </aside>
    );
  }

  const s = result.sponsor;
  return (
    <>
      <SponsorCard
        sponsor={{
          sponsorId: s.id,
          businessName: s.businessName,
          tagline: s.tagline,
          tier: s.tier,
          destinationUrl: s.destinationUrl,
          distanceMiles: result.distanceMiles,
        }}
        href={clickHref(s.id, placement, pageKind, zip)}
      />
      <SponsorImpression sponsorId={s.id} placement={placement} pageKind={pageKind} zip={zip} />
    </>
  );
}
