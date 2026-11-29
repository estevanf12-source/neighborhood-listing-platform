# Lab 7 — Media Pipeline and AI-Assisted Marketing Copy

**Team B — Beacon** · Branch `feature/media-pipeline` (based on `feature/sponsor-selection`)



## Roles (rotation)

| Role | Student | Attributable evidence |
|---|---|---|
| Facilitator | Estevan Figueroa (solo) | This PR |
| Developer | Estevan Figueroa | Commits on `feature/media-pipeline` |
| Test / accessibility lead | Estevan Figueroa (solo) | tests, evidence screenshots |
| Documentation / release lead | Estevan Figueroa (solo) | docs/lab7-media-pipeline.md, docs/ai-log.md |

## 1. What was built

| File | Purpose |
|---|---|
| `content/asset-inventory.json` | Inventory: source, license/permission, owner, alt-text purpose, expiration for every public media file |
| `scripts/make-source-image.py` | Generates the original storefront illustration (own work, CC0) into `assets-src/` |
| `scripts/optimize-images.mjs` | sharp pipeline: crops to 16:9 (1280, 640) and 1:1 (400), exports WebP + AVIF, writes `docs/evidence/lab7-image-sizes.json` |
| `.gitignore` | `/assets-src/` (originals) and `/public/_baseline/` never committed |
| `next.config.ts` | `images.formats` AVIF/WebP, required `qualities` allowlist, `localPatterns` limited to `/media/**` |
| `src/components/SponsorImage.tsx` | `next/image` with explicit `width`/`height`, responsive `sizes`, `preload` (Next 16 replacement for `priority`), same-ratio fallback on error |
| `content/sponsor-brief.json` | Facts-only brief (F1–F7), offer window, 120-char limit, prohibited wording |
| `content/ai-raw/` | Raw model output, pasted verbatim. **The app never imports this folder.** |
| `content/promo-copy.json` | Reviewed records (draft / approved / rejected / expired) with fact trace, provenance, approver + date |
| `src/lib/promoCopy.ts` | Zod contract, `lintCopy` (superlative / guarantee / urgency / demographic / prohibited / unverifiable number / trace), `effectiveStatus` (scheduled expiration), `getDisplayableCopy` (approved + in-window only), `validateDraftSubmission` |
| `src/lib/promoCopyStore.ts` | Server-only loader; parses the store at load time |
| `scripts/copy-import.ts` / `copy-review.ts` | Raw run → drafts; human approve / reject / expire with approver + date (refuses to approve flagged copy) |
| `src/app/api/promo-copy/route.ts` | `GET` approved copy only; `POST` validates a draft on the server |
| `src/components/PromoCopyForm.tsx` | UI validation: `maxLength`, live character count, date `min`/`max`, inline errors |
| `src/app/sponsors/page.tsx` | Demo page. `?image=missing` = missing-image state, `?baseline=1` = unoptimized "before" state |
| `docs/content-correction.md` | Correction procedure and who can unpublish |

## 2. Asset pipeline

1. Original: `assets-src/sponsors/el-sereno-coffee-storefront.png`, 3600×2400, lossless PNG, **3,389,319 bytes**. Gitignored, never in `public/`.
2. `npm run media:optimize` → derivatives (from `docs/evidence/lab7-image-sizes.json`):

| Derivative | Size | WebP | AVIF |
|---|---|---|---|
| 16:9 banner | 1280×720 | 16,672 B | 13,095 B |
| 16:9 banner | 640×360 | 8,060 B | 6,161 B |
| 1:1 thumb | 400×400 | 6,010 B | 4,693 B |

Crops use `fit: "cover"` (never stretched), so every derivative is exactly 16:9 or 1:1; `tests/media-inventory.test.ts` enforces that, plus a 200 KB cap per committed file and an inventory entry for every file in `public/media/`. sharp drops EXIF/GPS metadata by default.

**Alt text:** the storefront is informative, so its alt names the business and what the picture shows ("Illustrated storefront of El Sereno Coffee Co. with a red-and-white striped awning"). It does not repeat the offer. The awning divider is decorative, so it has `alt=""`.

## 3. Performance (before vs after)

Page weight measured with `npm run media:measure` against `next start` (`docs/evidence/lab7-page-weight.json`):

| State | URL | Image bytes | HTML bytes |
|---|---|---|---|
| Before: original PNG, plain `<img>`, no dimensions | `/sponsors?baseline=1` | 3,389,646 | 10,804 |
| After: optimized derivative via `next/image` (served as AVIF) | `/sponsors` | 13,961 | 14,232 |

Image weight dropped by **~99.6%** (3.39 MB → 14 KB). The HTML is about 3 KB bigger because `next/image` writes `srcset`/`sizes` and a preload link.

**LCP / CLS (Lighthouse, mobile, *verify*):** run `npm run media:baseline && npm run build && npm start`, then Lighthouse on both URLs.

| State | LCP | CLS | Performance score | Screenshot |
|---|---|---|---|---|
| Before (`?baseline=1`) | See screenshot | See screenshot | See screenshot | `docs/evidence/lab7-lighthouse-before.png` |
| After (`/sponsors`) | See screenshot | See screenshot | See screenshot | `docs/evidence/lab7-lighthouse-after.png` |

## 4. Copy workflow

```
sponsor-brief.json ──► AI Studio (3 variants, ≤120 chars, fact trace)
                         │ paste verbatim
                         ▼
               content/ai-raw/<run>.json      (never read by the app)
                         │ npm run copy:import
                         ▼
               content/promo-copy.json  status=draft
                         │ ChatGPT flag check + Gemini fidelity check + lintCopy
                         │ human reviews EVERY sentence
                         ▼
        npm run copy:review -- <id> approved|rejected "<Name>"
                         │
                         ▼
     getDisplayableCopy(): approved AND start ≤ today ≤ end  ──► SponsorCard
```

- Status values: `draft`, `approved`, `rejected`, `expired`. **Extension:** approved copy is shown as `scheduled` before the start date and becomes `expired` automatically the day after `offerEndsOn` (computed at request time, so no cron job and no redeploy).
- The card shows the approval line ("Copy approved by … on …") and carries `data-source-facts` with the fact IDs behind the copy.

### Review table (*fill in after the AI Studio run*)

| Record id | Text | Chars | Automated flags | ChatGPT flags | Gemini fidelity | Decision | Approver / date |
|---|---|---|---|---|---|---|---|
| run1-v1 | El Sereno Coffee Co.: 10% off any drink, 2026-12-01 to 2026-12-31. Show code NEIGHBOR10 at the register. | 104 | None | None | All traced (F1 F2 F3 F5 F6) | Approved | Estevan Figueroa / 2026-11-28 |
| run1-v2 | El Sereno Coffee Co.: 10% off any drink. Show code NEIGHBOR10 at the register. https://elserenocoffee.example | 109 | None | .example URL unverifiable | All traced | Rejected (no offer dates) | Estevan Figueroa / 2026-11-28 |
| run1-v3 | El Sereno Coffee Co., 4821 Alhambra Ave, Los Angeles, CA 90032: 10% off any drink. Show code NEIGHBOR10 at the register | 119 | None | Address not independently verified | All traced | Rejected (no offer dates) | Estevan Figueroa / 2026-11-28 |

## 5. Validation

| Check | UI (`PromoCopyForm`) | Server (`/api/promo-copy`) |
|---|---|---|
| Max 120 chars | `maxLength`, live count, Zod | Zod → 400 `text` |
| End ≥ start | Zod | Zod → 400 `offerEndsOn` |
| End not in the past | `min` + check | 400 `offerEndsOn` |
| Inside offer window | `max` | 400 `offerEndsOn` |
| Unsupported language | Shows flags after submit | Returned as `flags`, stored as draft only |

Server responses captured from `next start`:

```text
POST "The best coffee, hurry!"  -> 201 {"status":"draft", "flags":[superlative "best", urgency "hurry", prohibited x2]}
POST 130-char text              -> 400 {"error":{"code":"VALIDATION_FAILED","issues":[{"path":"text","message":"Copy must be 120 characters or fewer."}]}}
GET  ?sponsorId=spon-el-sereno-coffee (no approved copy yet) -> 404 NOT_FOUND
```

## 6. Testing

`npm test` → 26/26 pass (all files). Lab 7 tests:

- `tests/promo-copy.test.ts`: clean copy has no flags; bad copy hits all flag kinds; fact trace validation; schema rejects >120 chars, end-before-start, and approval without an approver; scheduled → approved → expired transitions; only approved in-window copy is displayable; server validation cases; committed store has no flagged approved record.
- `tests/media-inventory.test.ts`: inventory covers every public media file; size cap; originals gitignored; aspect ratios.
- `tests/sponsor-image.test.tsx`: explicit width/height + `sizes`; missing image → same-ratio fallback with the alt meaning kept; decorative fallback is `aria-hidden`; card shows approval status + source facts with the disclosure first.

**Slow network:** not captured for this submission; fallback and fixed dimensions covered by tests/sponsor-image.test.tsx.
**Missing image:** screenshot not captured; reproducible at `/sponsors?image=missing` and covered by tests/sponsor-image.test.tsx.

`npm run lint` is clean. `npm run build` passes. (In the cloud sandbox I had to stub Google Fonts because it is offline. *Verify* the normal build on your machine.)
