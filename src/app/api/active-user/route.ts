import { cookies } from "next/headers";
import { ACTIVE_USER_COOKIE } from "@/lib/session";

export async function POST(req: Request) {
  const { userId } = (await req.json()) as { userId: string };
  (await cookies()).set(ACTIVE_USER_COOKIE, userId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return Response.json({ ok: true });
}
