import "server-only";
import briefJson from "../../content/sponsor-brief.json";
import storeJson from "../../content/promo-copy.json";
import { PromoCopyStore, SponsorBrief, getDisplayableCopy, todayInLA } from "./promoCopy";

// Parsed (not just cast) at load time: a malformed record fails the build/request
// instead of silently reaching the page.
export const sponsorBrief = SponsorBrief.parse(briefJson);
const store = PromoCopyStore.parse(storeJson);

/** Approved, in-window copy for a sponsor — or null. Never returns drafts or raw output. */
export function getApprovedSponsorCopy(sponsorId: string, now = new Date()) {
  return getDisplayableCopy(store.records, sponsorId, todayInLA(now));
}
