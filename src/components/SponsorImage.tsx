"use client";

import Image from "next/image";
import { useState } from "react";

export type SponsorMedia = {
  src: string;
  width: number;
  height: number;
  /** Informative images describe their purpose; decorative images pass "". */
  alt: string;
};

/**
 * Sponsor image with explicit dimensions (no layout shift) and a same-size
 * fallback when the file is missing or fails on a slow/broken network.
 */
export default function SponsorImage({ media, preload = false }: { media: SponsorMedia; preload?: boolean }) {
  const [failed, setFailed] = useState(false);
  const ratio = `${media.width} / ${media.height}`;

  if (failed) {
    return (
      <div
        role={media.alt ? "img" : undefined}
        aria-label={media.alt ? `${media.alt} (image unavailable)` : undefined}
        aria-hidden={media.alt ? undefined : true}
        data-testid="sponsor-image-fallback"
        style={{ aspectRatio: ratio }}
        className="flex w-full items-center justify-center rounded-lg bg-amber-100 text-sm text-amber-900"
      >
        <span aria-hidden="true">Image unavailable</span>
      </div>
    );
  }

  return (
    <Image
      src={media.src}
      width={media.width}
      height={media.height}
      alt={media.alt}
      // Card is full width on phones, ~half on tablets, ~1/3 on desktop.
      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
      preload={preload}
      onError={() => setFailed(true)}
      style={{ aspectRatio: ratio }}
      className="h-auto w-full rounded-lg bg-amber-100 object-cover"
    />
  );
}
