# Content Correction & Unpublish Procedure (Lab 7)

Applies to sponsor copy in `content/promo-copy.json` and sponsor media in `public/media/`.

## Who can do what

| Action | Who | How |
|---|---|---|
| Report a wrong or unsupported claim | Anyone (team member, sponsor, user via instructor) | GitHub issue labeled `content-correction` |
| **Unpublish** a claim (emergency) | Documentation/release lead **or** facilitator on duty (TODO: names) | `npm run copy:review -- <id> expired "<Name>" "unpublished: <reason>"`, PR, merge to `main` |
| Approve corrected copy | A reviewer who did **not** write the correction | `npm run copy:review -- <newId> approved "<Name>"` |
| Remove an image / revoke permission | Asset owner listed in `content/asset-inventory.json` or the release lead | Delete derivative(s) + inventory entry, PR |

## Steps

1. **Triage (same day).** Confirm the claim against `content/sponsor-brief.json`. If the claim is not in the brief, is discriminatory, makes a guarantee, or the offer has changed, treat it as **unpublish now**.
2. **Unpublish.** Set the record to `expired` with the reason. Because `getDisplayableCopy` only returns `approved` records, the card falls back to the business name on the next request (`/sponsors` is `force-dynamic`, so this takes effect once Vercel deploys `main`, with no cache purge).
3. **Record.** Never delete the record or the raw output. History is the audit trail. Add a note in the issue with the commit SHA.
4. **Correct.** If the sponsor confirms new facts, bump `version` in the brief first. Then write a new record id (do not reuse the old one), run the lint/review flow, and have it approved by a second person.
5. **Images.** If an asset's permission is withdrawn or it passes `expiresOn`, remove the derivatives from `public/media/`, remove its inventory entry, and merge. The `media-inventory` test fails if they get out of sync.
6. **Close.** Link the PR, the expired record id, and the replacement id (if any) in the issue.

## Time targets

- Discriminatory, false, or guarantee language: unpublished within **1 hour** of report.
- Changed offer details: within **1 business day**.
- Expired campaign: automatic (scheduled expiration), no action needed.
