// Simple shared family password (APP_PASSWORD). Works in both the edge middleware and Node routes.
export const AUTH_COOKIE = "fleet_auth";

/**
 * Makes typed and configured passwords comparable: Unicode NFC, no invisible direction marks
 * (WhatsApp/Hebrew text often carries U+200E/U+200F when copied), no surrounding spaces.
 */
export function normalizePassword(p: string) {
  return p.normalize("NFC").toLowerCase().replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "").trim();
}

export async function passwordToken(password: string) {
  const data = new TextEncoder().encode(`fleet:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
