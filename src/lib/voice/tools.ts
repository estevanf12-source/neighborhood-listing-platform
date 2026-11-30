import { FOLLOWUP_REASONS, SPONSOR_CATEGORIES } from "./schemas";

/**
 * Gemini function declarations (standard JSON Schema via parametersJsonSchema).
 * These mirror the Zod schemas in schemas.ts; Zod is the enforcement point, these steer the model.
 */
export const functionDeclarations = [
  {
    name: "get_property_details",
    description:
      "Look up one listed property by property_id OR street address (exactly one). Returns rent, bedrooms, bathrooms, and availability from the listing database. Call this for any price, bedroom, or availability question.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        property_id: { type: "string", pattern: "^prop-[0-9]{3}$", description: "Listing id, e.g. prop-001" },
        address: { type: "string", minLength: 5, maxLength: 120, description: "Street address as the caller said it" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_nearby_sponsors",
    description:
      "List paid local sponsors near a ZIP code. Every result is sponsored and must be disclosed as sponsored to the caller.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        zip: { type: "string", pattern: "^[0-9]{5}$", description: "Exactly 5 digits" },
        category: { type: "string", enum: [...SPONSOR_CATEGORIES], description: "Optional business category" },
      },
      required: ["zip"],
      additionalProperties: false,
    },
  },
  {
    name: "request_agent_followup",
    description:
      "Ask a human listing agent to call the caller back. Only call after the caller clearly consents to be contacted. Not executed in testing.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        consent_to_contact: { type: "boolean", description: "true only if the caller explicitly agreed to be contacted" },
        reason: { type: "string", enum: [...FOLLOWUP_REASONS] },
        first_name: { type: "string", minLength: 1, maxLength: 40 },
        callback_phone: { type: "string", description: "Caller's callback number" },
      },
      required: ["consent_to_contact", "reason", "first_name", "callback_phone"],
      additionalProperties: false,
    },
  },
] as const;
