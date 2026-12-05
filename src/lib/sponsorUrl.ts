import { z } from "zod";

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const BLOCKED_HOSTS = new Set(["localhost", "0.0.0.0"]);

/**
 * Sponsor destination URL: https only, real public hostname,
 * no raw IPs, no embedded credentials, no script schemes.
 */
export const SponsorDestinationUrl = z
  .string({ error: "Destination URL is required." })
  .trim()
  .min(1, { error: "Destination URL is required." })
  .max(2048, { error: "Destination URL must be 2048 characters or fewer." })
  .superRefine((raw, ctx) => {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      ctx.addIssue({ code: "custom", message: "Destination URL is not a valid absolute URL." });
      return;
    }

    if (url.protocol !== "https:") {
      ctx.addIssue({
        code: "custom",
        message: `Protocol "${url.protocol}" is not allowed. Sponsor links must use https://.`,
      });
      return;
    }

    if (url.username || url.password) {
      ctx.addIssue({ code: "custom", message: "URLs with embedded credentials are not allowed." });
    }

    const host = url.hostname.toLowerCase();
    if (IPV4.test(host) || host.startsWith("[")) {
      ctx.addIssue({
        code: "custom",
        message: "Raw IP addresses are not allowed. Use the sponsor's public domain name.",
      });
    } else if (BLOCKED_HOSTS.has(host) || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) {
      ctx.addIssue({ code: "custom", message: "Destination must be a public domain name." });
    }
  });

export const SponsorSubmission = z.object({
  businessName: z.string().trim().min(2).max(120),
  destinationUrl: SponsorDestinationUrl,
});

export type SponsorSubmission = z.infer<typeof SponsorSubmission>;

/** Shape returned to the client by POST /api/sponsors on a validation failure (HTTP 400). */
export function validateSponsorSubmission(body: unknown) {
  const result = SponsorSubmission.safeParse(body);
  if (result.success) return { ok: true as const, data: result.data };

  return {
    ok: false as const,
    status: 400,
    body: {
      error: {
        code: "VALIDATION_FAILED",
        message: "Sponsor submission failed validation.",
        issues: result.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
    },
  };
}
