// Lab 7 media pipeline: source (assets-src/, gitignored) -> optimized derivatives (public/media/).
// Usage: node scripts/optimize-images.mjs
import sharp from "sharp";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const JOBS = [
  {
    source: "assets-src/sponsors/el-sereno-coffee-storefront.png",
    outDir: "public/media/sponsors",
    base: "el-sereno-coffee-storefront",
    // Consistent aspect ratios: 16:9 banner for the sponsor card, 1:1 thumbnail for lists.
    variants: [
      { ratio: "16x9", width: 1280, height: 720 },
      { ratio: "16x9", width: 640, height: 360 },
      { ratio: "1x1", width: 400, height: 400 },
    ],
  },
];

const report = [];
for (const job of JOBS) {
  await mkdir(job.outDir, { recursive: true });
  const srcBytes = (await stat(job.source)).size;
  const meta = await sharp(job.source).metadata();
  for (const v of job.variants) {
    for (const fmt of ["webp", "avif"]) {
      const file = path.join(job.outDir, `${job.base}-${v.ratio}-${v.width}.${fmt}`);
      const pipeline = sharp(job.source)
        .resize(v.width, v.height, { fit: "cover", position: "attention" }) // crop, never stretch
        ; // sharp drops EXIF/GPS metadata by default, so derivatives carry no location data
      await (fmt === "webp" ? pipeline.webp({ quality: 75 }) : pipeline.avif({ quality: 50 })).toFile(file);
      const bytes = (await stat(file)).size;
      report.push({
        source: job.source,
        sourceDimensions: `${meta.width}x${meta.height}`,
        sourceBytes: srcBytes,
        output: file,
        dimensions: `${v.width}x${v.height}`,
        format: fmt,
        bytes,
        savedPercent: Number((100 * (1 - bytes / srcBytes)).toFixed(1)),
      });
    }
  }
}
await writeFile("docs/evidence/lab7-image-sizes.json", JSON.stringify(report, null, 2) + "\n");
console.table(report.map(({ output, dimensions, format, bytes, savedPercent }) => ({ output, dimensions, format, bytes, savedPercent })));
