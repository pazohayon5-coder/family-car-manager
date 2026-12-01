import { dispatchTestReminder } from "@/lib/notify";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const logs = await dispatchTestReminder((await params).id, "MANUAL");
  return Response.json({ logs });
}
