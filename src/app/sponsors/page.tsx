import Image from "next/image";
import SponsorCard from "@/components/SponsorCard";
import PromoCopyForm from "@/components/PromoCopyForm";
import { getApprovedSponsorCopy, sponsorBrief } from "@/lib/promoCopyStore";
import { todayInLA } from "@/lib/promoCopy";
import inventory from "../../../content/asset-inventory.json";

export const metadata = { title: "Neighborhood sponsors | Neighborhood Listing Platform" };
// Re-evaluate on each request so scheduled expiration takes effect without a redeploy.
export const dynamic = "force-dynamic";

const storefront = inventory.assets.find((a) => a.id === "asset-el-sereno-storefront")!;
const fact = (id: string) => sponsorBrief.facts.find((f) => f.id === id)!.value;

type SearchParams = Promise<{ baseline?: string; image?: string }>;

export default async function SponsorsPage({ searchParams }: { searchParams: SearchParams }) {
  const { baseline, image } = await searchParams;
  const copy = getApprovedSponsorCopy(sponsorBrief.sponsorId);

  const sponsor = {
    sponsorId: sponsorBrief.sponsorId,
    businessName: fact("F1"),
    tagline: null,
    tier: "GOLD" as const,
    destinationUrl: fact("F7"),
    distanceMiles: 0.4,
  };

  // ?image=missing demonstrates the missing-image state (Lab 7 step 11).
  const media = {
    src: image === "missing" ? "/media/sponsors/does-not-exist.webp" : "/media/sponsors/el-sereno-coffee-storefront-16x9-1280.webp",
    width: 1280,
    height: 720,
    alt: storefront.alt,
  };

  return (
    <main id="main-content" className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900">Neighborhood sponsors</h1>
      <Image src="/media/decor/awning-divider.svg" alt="" width={320} height={12} className="my-4" />

      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="live-heading">
          <h2 id="live-heading" className="mb-3 text-xl font-semibold text-gray-900">Live sponsor card</h2>
          {baseline === "1" ? (
            // BEFORE measurement only: original PNG, no dimensions, no optimization (causes layout shift on purpose).
            // File comes from `npm run media:baseline` and is gitignored, so it 404s on Vercel.
            <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase text-amber-900">Sponsored Partner · Paid placement</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/_baseline/el-sereno-coffee-storefront.png" alt={storefront.alt} />
              <h3 className="text-lg font-semibold text-gray-900">{sponsor.businessName}</h3>
            </aside>
          ) : (
            <SponsorCard sponsor={sponsor} copy={copy} media={media} preloadImage />
          )}
          {!copy && (
            <p className="mt-3 text-sm text-gray-600">
              No approved promotional copy is live for this sponsor, so only the business name is shown.
            </p>
          )}
        </section>

        <section aria-labelledby="draft-heading">
          <h2 id="draft-heading" className="mb-3 text-xl font-semibold text-gray-900">Submit draft copy</h2>
          <PromoCopyForm
            sponsorId={sponsorBrief.sponsorId}
            offerStartsOn={sponsorBrief.offer.startsOn}
            offerEndsOn={sponsorBrief.offer.endsOn}
            today={todayInLA()}
          />
        </section>
      </div>
    </main>
  );
}
