/** Minimal valid TwiML. Static text only: caller-supplied data is never echoed back. */
export function voiceResponse(): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thanks for calling the Neighborhood Listing Platform class project. Goodbye.</Say><Hangup/></Response>`;
}
export const emptyResponse = () => `<?xml version="1.0" encoding="UTF-8"?><Response/>`;

/** Played to the caller when something fails internally, so they never hear an error tone. */
export function fallbackResponse(): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say>Sorry, we are having trouble right now. Please try your call again later. Goodbye.</Say><Hangup/></Response>`;
}
