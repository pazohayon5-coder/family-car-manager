import { prisma } from "@/lib/db";
import { getActiveUser } from "@/lib/session";

export async function POST(req: Request) {
  const user = await getActiveUser();
  if (!user) return Response.json({ error: "no user" }, { status: 401 });
  const body = await req.json();
  await prisma.user.update({ where: { id: user.id }, data: { pushSubscription: body ? JSON.stringify(body) : null } });
  return Response.json({ ok: true });
}
