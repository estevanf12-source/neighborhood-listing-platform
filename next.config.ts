import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Serve modern formats; AVIF first, WebP fallback.
    formats: ["image/avif", "image/webp"],
    // Required allowlist in Next 16: only these qualities can be requested.
    qualities: [75],
    // Only optimize our own media folder (blocks arbitrary local paths).
    localPatterns: [{ pathname: "/media/**", search: "" }],
    deviceSizes: [640, 828, 1080, 1280],
    imageSizes: [96, 256, 384],
    // .svg sources are served as-is (next/image sets unoptimized automatically); dangerouslyAllowSVG stays off.
  },
};

export default nextConfig;
