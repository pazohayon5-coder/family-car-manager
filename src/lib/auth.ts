// Simple shared family password (APP_PASSWORD). Works in both the edge middleware and Node routes.
export const AUTH_COOKIE = "fleet_auth";

export async function passwordToken(password: string) {
  const data = new TextEncoder().encode(`fleet:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
