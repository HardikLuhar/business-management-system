import crypto from "crypto";

/**
 * Returns the user's trimmed document number if entered;
 * if left blank, returns a unique temporary placeholder so SQLite's
 * UNIQUE constraint allows saving without forcing the user to pick a number.
 */
export function resolveOptionalDocNumber(raw: unknown, prefix = "DRAFT"): string {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (trimmed) return trimmed;
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}
