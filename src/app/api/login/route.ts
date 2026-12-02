import { cookies } from "next/headers";
import { AUTH_COOKIE, normalizePassword, passwordToken } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = ((await req.json().catch(() => ({}))) ?? {}) as { password?: unknown };
  const expected = process.env.APP_PASSWORD;
  if (!expected || typeof password !== "string" || normalizePassword(password) !== normalizePassword(expected)) {
    // A short pause after a wrong password makes guessing it by trying many passwords very slow.
    await new Promise((r) => setTimeout(r, 1500));
    return Response.json({ ok: false }, { status: 401 });
  }
  (await cookies()).set(AUTH_COOKIE, await passwordToken(expected), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
  return Response.json({ ok: true });
}
