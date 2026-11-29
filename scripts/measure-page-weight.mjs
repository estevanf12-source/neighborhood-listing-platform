// Measures transferred bytes for a page and every image it references.
//   npm run build && npm start   (in another terminal)
//   node scripts/measure-page-weight.mjs "http://localhost:3000/sponsors?baseline=1" "http://localhost:3000/sponsors"
// LCP still comes from Lighthouse (Chrome DevTools); this script covers page weight.
const urls = process.argv.slice(2);
const results = [];
for (const pageUrl of urls) {
  const res = await fetch(pageUrl);
  const html = await res.text();
  const base = new URL(pageUrl);
  const imgSrcs = new Set();
  // next/image puts the chosen candidate in src and the rest in srcset; the browser downloads ONE.
  for (const m of html.matchAll(/<img[^>]*?\ssrc="([^"]+)"/g)) imgSrcs.add(m[1].replaceAll("&amp;", "&"));
  let imageBytes = 0;
  const images = [];
  for (const src of imgSrcs) {
    const r = await fetch(new URL(src, base), { headers: { Accept: "image/avif,image/webp,*/*" } });
    const bytes = (await r.arrayBuffer()).byteLength;
    imageBytes += bytes;
    images.push({ src, status: r.status, type: r.headers.get("content-type"), bytes });
  }
  results.push({ page: pageUrl, htmlBytes: Buffer.byteLength(html), imageBytes, images });
}
console.log(JSON.stringify(results, null, 2));
