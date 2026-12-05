"use client";
import { useEffect } from "react";

/** Sends one impression per render of a placement. Body holds page context only. */
export default function SponsorImpression(props: {
  sponsorId: string;
  placement: string;
  pageKind: string;
  zip: string;
}) {
  const { sponsorId, placement, pageKind, zip } = props;
  useEffect(() => {
    fetch("/api/sponsors/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sponsorId, placement, pageKind, zip }),
      keepalive: true,
      credentials: "omit", // no cookies ride along with telemetry
    }).catch(() => {});
  }, [sponsorId, placement, pageKind, zip]);
  return null;
}
