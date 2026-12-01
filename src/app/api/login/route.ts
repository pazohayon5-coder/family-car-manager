import { cookies } from "next/headers";
import { AUTH_COOKIE, normalizePassword, passwordToken } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = (await req.json()) as { password?: string };
  const expected = process.env.APP_PASSWORD;
  if (!expected || !password || normalizePassword(password) !== normalizePassword(expected)) {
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
