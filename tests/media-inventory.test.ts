import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const inventory = JSON.parse(readFileSync("content/asset-inventory.json", "utf8"));
const MAX_BYTES = 200 * 1024; // "commit assets in sensible sizes"

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test("every public media file is inventoried with source, license, owner and alt purpose", () => {
  const listed = new Set(inventory.assets.flatMap((a: { derivatives: string[] }) => a.derivatives));
  for (const file of walk("public/media")) {
    assert.ok(listed.has(file), `${file} is missing from content/asset-inventory.json`);
  }
  for (const a of inventory.assets) {
    for (const k of ["source", "license", "owner", "altPurpose"]) assert.ok(a[k], `${a.id} missing ${k}`);
    assert.equal(typeof a.alt, "string", `${a.id} alt must be a string ("" if decorative)`);
  }
});

test("committed derivatives are small and originals are not in the public bundle", () => {
  for (const file of walk("public/media")) {
    assert.ok(statSync(file).size <= MAX_BYTES, `${file} is over ${MAX_BYTES} bytes`);
  }
  assert.match(readFileSync(".gitignore", "utf8"), /^\/assets-src\/$/m);
});

test("derivatives keep consistent aspect ratios (16:9 and 1:1)", () => {
  const sizes = JSON.parse(readFileSync("docs/evidence/lab7-image-sizes.json", "utf8"));
  for (const s of sizes) {
    const [w, h] = s.dimensions.split("x").map(Number);
    const ratio = s.output.includes("16x9") ? 16 / 9 : 1;
    assert.ok(Math.abs(w / h - ratio) < 0.01, `${s.output} is ${w}x${h}`);
  }
});
