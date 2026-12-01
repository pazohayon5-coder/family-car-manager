import * as webpush from "web-push";
import nodemailer from "nodemailer";
import { prisma } from "./db";
import { daysUntil, formatDate, formatPlate, waNumber } from "./format";

type Recipient = { id: string; name: string; phone: string | null; email: string | null; pushSubscription: string | null };
type Attempt = { channel: "PUSH" | "WHATSAPP" | "EMAIL"; ok: boolean; simulated?: boolean; info: string };

const APP_URL =
  process.env.APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export function buildMessage(v: { plate: string; make: string; model: string; testExpiry: Date }) {
  const days = daysUntil(v.testExpiry);
  const when = days < 0 ? `פג לפני ${-days} ימים` : days === 0 ? "פג היום" : `בעוד ${days} ימים`;
  return `🚗 תזכורת טסט: ${v.make} ${v.model} (${formatPlate(v.plate)}). תוקף הטסט ${when}, בתאריך ${formatDate(v.testExpiry)}. כדאי לקבוע טסט.`;
}

async function tryPush(r: Recipient, title: string, body: string, url: string): Promise<Attempt> {
  if (!r.pushSubscription) return { channel: "PUSH", ok: false, info: "לא הופעלו התראות בטלפון" };
  if (r.pushSubscription === "simulated") {
    return { channel: "PUSH", ok: true, simulated: true, info: "התראת Push (הדגמה)" };
  }
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return { channel: "PUSH", ok: false, info: "מפתחות VAPID לא הוגדרו" };
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
    await webpush.sendNotification(JSON.parse(r.pushSubscription), JSON.stringify({ title, body, url }));
    return { channel: "PUSH", ok: true, info: "נשלחה התראה לטלפון" };
  } catch (e) {
    return { channel: "PUSH", ok: false, info: `Push נכשל: ${(e as Error).message}` };
  }
}

async function tryWhatsApp(r: Recipient, body: string): Promise<Attempt> {
  if (!r.phone) return { channel: "WHATSAPP", ok: false, info: "אין מספר טלפון" };
  const link = `https://wa.me/${waNumber(r.phone)}?text=${encodeURIComponent(body)}`;
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    return { channel: "WHATSAPP", ok: true, simulated: true, info: link };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: waNumber(r.phone), type: "text", text: { body } }),
    });
    if (!res.ok) return { channel: "WHATSAPP", ok: false, info: `WhatsApp API ${res.status}` };
    return { channel: "WHATSAPP", ok: true, info: link };
  } catch (e) {
    return { channel: "WHATSAPP", ok: false, info: `WhatsApp נכשל: ${(e as Error).message}` };
  }
}

async function tryEmail(r: Recipient, subject: string, body: string): Promise<Attempt> {
  if (!r.email) return { channel: "EMAIL", ok: false, info: "אין כתובת אימייל" };
  if (!process.env.SMTP_HOST) {
    return { channel: "EMAIL", ok: true, simulated: true, info: `אימייל אל ${r.email} (הדגמה)` };
  }
  try {
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await t.sendMail({ from: process.env.SMTP_FROM, to: r.email, subject, text: body });
    return { channel: "EMAIL", ok: true, info: `נשלח אל ${r.email}` };
  } catch (e) {
    return { channel: "EMAIL", ok: false, info: `אימייל נכשל: ${(e as Error).message}` };
  }
}

/** Recipients: Dafna (super admin) + every user in the vehicle's household. */
export async function recipientsFor(vehicleId: string) {
  const v = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
  const users = await prisma.user.findMany({
    where: { OR: [{ role: "SUPER_ADMIN" }, ...(v.householdId ? [{ householdId: v.householdId }] : [])] },
    orderBy: { createdAt: "asc" },
  });
  return users;
}

/**
 * Sends a test reminder for one vehicle. For each recipient the channels are tried in order
 * Push -> WhatsApp -> Email, stopping at the first that succeeds. Every recipient gets one log row.
 */
export async function dispatchTestReminder(vehicleId: string, trigger: "MANUAL" | "SCHEDULED" = "MANUAL") {
  const v = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
  const message = buildMessage(v);
  const url = `${APP_URL}/vehicles/${v.id}`;
  const recipients = await recipientsFor(vehicleId);
  const results = [];

  for (const r of recipients) {
    const attempts: Attempt[] = [];
    const push = await tryPush(r, "תזכורת טסט", message, url);
    attempts.push(push);
    let final: Attempt | undefined = push.ok ? push : undefined;
    if (!final) {
      const wa = await tryWhatsApp(r, `${message}\n${url}`);
      attempts.push(wa);
      if (wa.ok) final = wa;
    }
    if (!final) {
      const em = await tryEmail(r, `תזכורת טסט – ${v.make} ${v.model} ${formatPlate(v.plate)}`, `${message}\n\n${url}`);
      attempts.push(em);
      if (em.ok) final = em;
    }
    const log = await prisma.notificationLog.create({
      data: {
        vehicleId: v.id,
        userId: r.id,
        channel: final?.channel ?? "NONE",
        status: final ? (final.simulated ? "SIMULATED" : "SENT") : "FAILED",
        trigger,
        message,
        detail: JSON.stringify(attempts),
      },
    });
    results.push(log);
  }
  return results;
}
