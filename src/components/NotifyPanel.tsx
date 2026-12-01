"use client";
import { BellRing, ChevronDown, CheckCircle2, ExternalLink, Mail, MessageCircle, Send, Smartphone, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDateTime } from "@/lib/format";

export type Recipient = { id: string; name: string; isAdmin: boolean; push: boolean; phone: string | null; email: string | null };
export type LogRow = {
  id: string;
  userName: string;
  channel: string;
  status: string;
  trigger: string;
  createdAt: string;
  detail: string | null;
};

const CH = {
  PUSH: { label: "התראה בטלפון", Icon: Smartphone, cls: "text-il bg-info-bg" },
  WHATSAPP: { label: "וואטסאפ", Icon: MessageCircle, cls: "text-[#128c4a] bg-ok-bg" },
  EMAIL: { label: "אימייל", Icon: Mail, cls: "text-warn bg-warn-bg" },
  NONE: { label: "לא נשלח", Icon: XCircle, cls: "text-bad bg-bad-bg" },
} as const;

function expectedChannel(r: Recipient): keyof typeof CH {
  if (r.push) return "PUSH";
  if (r.phone) return "WHATSAPP";
  if (r.email) return "EMAIL";
  return "NONE";
}

export function NotifyPanel({ vehicleId, recipients, logs }: { vehicleId: string; recipients: Recipient[]; logs: LogRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [justSent, setJustSent] = useState(false);

  return (
    <section className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
      <h2 className="font-display text-lg font-bold">מי מקבל את ההתראה</h2>
      <p className="mb-3 text-sm text-muted">סדר הניסיונות: קודם התראה בטלפון, אחר כך וואטסאפ, ואם לא אז אימייל.</p>
      <ol className="mb-3 flex flex-wrap items-center gap-1 text-xs font-medium" aria-label="סדר ערוצים">
        {(["PUSH", "WHATSAPP", "EMAIL"] as const).map((c, i) => {
          const m = CH[c];
          return (
            <li key={c} className="flex items-center gap-1">
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${m.cls}`}>
                <span className="tabular">{i + 1}.</span>
                <m.Icon className="size-3.5" /> {m.label}
              </span>
              {i < 2 && <span className="text-muted">←</span>}
            </li>
          );
        })}
      </ol>
      <ul className="divide-y divide-line rounded-2xl bg-paper">
        {recipients.map((r) => {
          const c = CH[expectedChannel(r)];
          return (
            <li key={r.id} className="flex min-h-14 items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <div className="font-semibold">
                  {r.name} {r.isAdmin && <span className="text-xs font-normal text-muted">· בעלת הרכב</span>}
                </div>
                <div className="truncate text-xs text-muted">
                  {[r.push && "Push פעיל", r.phone, r.email].filter(Boolean).join(" · ")}
                </div>
              </div>
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${c.cls}`}>
                <c.Icon className="size-3.5" /> {c.label}
              </span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await fetch(`/api/vehicles/${vehicleId}/notify`, { method: "POST" });
            setJustSent(true);
            router.refresh();
          })
        }
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-white transition hover:bg-ink-soft disabled:opacity-60"
      >
        <Send className="size-4" /> {pending ? "שולח..." : "שליחת התראת בדיקה עכשיו"}
      </button>
      {justSent && !pending && <p className="rise mt-2 text-center text-sm text-ok">נשלח. התוצאה מופיעה ביומן השליחה.</p>}

      <details className="group/log mt-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl bg-paper px-3 font-display font-bold [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <BellRing className="size-4" /> יומן שליחה
            <span className="tabular rounded-full bg-card px-1.5 text-xs font-medium text-muted ring-1 ring-line">{logs.length}</span>
          </span>
          <ChevronDown className="size-5 text-muted transition group-open/log:rotate-180" aria-hidden />
        </summary>
        {logs.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-paper px-4 py-6 text-center text-sm text-muted">עדיין לא נשלחו התראות לרכב הזה.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {logs.map((l) => (
              <LogItem key={l.id} l={l} />
            ))}
          </ul>
        )}
      </details>
    </section>
  );
}

function LogItem({ l }: { l: LogRow }) {
  const c = CH[(l.channel as keyof typeof CH) ?? "NONE"] ?? CH.NONE;
  const attempts: { channel: string; ok: boolean; simulated?: boolean; info: string }[] = l.detail ? JSON.parse(l.detail) : [];
  const wa = attempts.find((a) => a.channel === "WHATSAPP" && a.ok)?.info;
  return (
    <li className="rounded-2xl bg-paper px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`grid size-8 shrink-0 place-items-center rounded-full ${c.cls}`}>
            <c.Icon className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">
              {l.userName} · {c.label}
            </div>
            <div className="tabular text-xs text-muted">
              {formatDateTime(l.createdAt)} · {l.trigger === "SCHEDULED" ? "אוטומטי" : "ידני"}
            </div>
          </div>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
            l.status === "FAILED" ? "bg-bad-bg text-bad" : l.status === "SIMULATED" ? "bg-card text-muted ring-1 ring-line" : "bg-ok-bg text-ok"
          }`}
        >
          {l.status === "FAILED" ? <XCircle className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
          {l.status === "FAILED" ? "נכשל" : l.status === "SIMULATED" ? "הדגמה" : "נשלח"}
        </span>
      </div>
      {attempts.length > 1 && (
        <p className="mt-1.5 text-xs text-muted">
          {attempts
            .filter((a) => !a.ok)
            .map((a) => `${CH[a.channel as keyof typeof CH]?.label}: ${a.info}`)
            .join(" · ")}
        </p>
      )}
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-xs font-medium text-[#128c4a] underline-offset-2 hover:underline">
          <ExternalLink className="size-3.5" /> פתיחת ההודעה בוואטסאפ
        </a>
      )}
    </li>
  );
}
