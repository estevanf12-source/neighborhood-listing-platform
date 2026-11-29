// Copies the ORIGINAL source image into public/_baseline/ (gitignored) so
// /sponsors?baseline=1 can be measured as the "before" state in Lighthouse.
import { mkdir, copyFile } from "node:fs/promises";
await mkdir("public/_baseline", { recursive: true });
await copyFile("assets-src/sponsors/el-sereno-coffee-storefront.png", "public/_baseline/el-sereno-coffee-storefront.png");
console.log("Baseline image ready: /_baseline/el-sereno-coffee-storefront.png (not committed)");
