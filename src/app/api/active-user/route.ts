import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { ACTIVE_USER_COOKIE } from "@/lib/session";

export async function POST(req: Request) {
  const { userId } = ((await req.json().catch(() => ({}))) ?? {}) as { userId?: unknown };
  if (typeof userId !== "string" || !(await prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))) {
    return Response.json({ error: "unknown user" }, { status: 400 });
  }
  (await cookies()).set(ACTIVE_USER_COOKIE, userId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return Response.json({ ok: true });
}
