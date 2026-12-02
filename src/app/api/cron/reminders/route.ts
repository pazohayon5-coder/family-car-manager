import { prisma } from "@/lib/db";
import { dispatchTestReminder } from "@/lib/notify";
import { reminderDate } from "@/lib/reminders";
import { startOfDay } from "@/lib/format";

/**
 * Call once a day (cron / Vercel Cron / GitHub Action):
 *   GET /api/cron/reminders?key=$CRON_SECRET
 * Sends every reminder whose date has arrived and that wasn't sent yet for the current test date.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const key = new URL(req.url).searchParams.get("key") || req.headers.get("authorization")?.replace("Bearer ", "");
  // Without a CRON_SECRET anyone on the internet could trigger the reminders, so only allow that on a dev machine.
  if (secret ? key !== secret : process.env.NODE_ENV === "production") return new Response("Unauthorized", { status: 401 });

  const today = startOfDay(new Date());
  const vehicles = await prisma.vehicle.findMany({ include: { reminder: true } });
  const sent: string[] = [];
  for (const v of vehicles) {
    const due = reminderDate(v.testExpiry, v.reminder);
    const already = v.reminder?.lastSentFor && v.reminder.lastSentFor.getTime() === v.testExpiry.getTime();
    if (due <= today && !already) {
      await dispatchTestReminder(v.id, "SCHEDULED");
      await prisma.reminderRule.upsert({
        where: { vehicleId: v.id },
        create: { vehicleId: v.id, lastSentFor: v.testExpiry },
        update: { lastSentFor: v.testExpiry },
      });
      sent.push(v.plate);
    }
  }
  return Response.json({ checked: vehicles.length, sent });
}
