"use client";
import { Cake, Check, Copy, Headset, Phone, ShieldCheck, Siren, Truck, UsersRound } from "lucide-react";
import { useState } from "react";
import { telHref } from "@/lib/format";

type Row = { label: string; phone: string | null; Icon: typeof Phone; emphasis?: boolean };

export function ContactCard(props: {
  company: string | null;
  policyNo: string | null;
  insurancePhone: string | null;
  roadsidePhone: string | null;
  claimsPhone: string | null;
  insuranceType?: string | null;
  driverMinAge?: string | null;
  allowedDrivers?: string | null;
  auto: boolean;
}) {
  const facts = [
    { label: "סוג ביטוח", value: props.insuranceType, Icon: ShieldCheck },
    { label: "גיל נהג", value: props.driverMinAge ? `מגיל ${props.driverMinAge}` : null, Icon: Cake },
    { label: "מי רשאי לנהוג", value: props.allowedDrivers, Icon: UsersRound },
  ];
  const rows: Row[] = [
    { label: "תאונה / תביעות", phone: props.claimsPhone, Icon: Siren, emphasis: true },
    { label: "גרירה ושירותי דרך", phone: props.roadsidePhone, Icon: Truck },
    { label: "שירות לקוחות", phone: props.insurancePhone, Icon: Headset },
  ];
  return (
    <section className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">הביטוח</h2>
          <p className="text-sm text-muted">
            {props.company ?? "חברת ביטוח לא הוזנה"}
            {props.policyNo && <> · פוליסה <span className="tabular">{props.policyNo}</span></>}
          </p>
        </div>
        {props.auto && <AutoBadge />}
      </div>
      <dl className="mb-4 grid grid-cols-3 gap-2">
        {facts.map((f) => (
          <div key={f.label} className="min-w-0 rounded-xl bg-info-bg/70 px-2.5 py-2 ring-1 ring-il/15">
            <dt className="flex items-center gap-1 text-[0.7rem] text-muted">
              <f.Icon className="size-3.5 shrink-0 text-il" aria-hidden /> {f.label}
            </dt>
            <dd className={`mt-0.5 text-sm leading-snug font-bold ${f.value ? "" : "font-normal text-muted"}`}>{f.value || "לא הוזן"}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 text-sm font-bold text-muted">טלפונים לשעת חירום</h3>
      <ul className="space-y-2">
        {rows.map((r) => (
          <PhoneRow key={r.label} {...r} />
        ))}
      </ul>
    </section>
  );
}

function PhoneRow({ label, phone, Icon, emphasis }: Row) {
  const [copied, setCopied] = useState(false);
  if (!phone) {
    return (
      <li className="flex min-h-14 items-center gap-3 rounded-xl bg-paper px-3 text-muted">
        <Icon className="size-5" aria-hidden /> {label}: לא הוזן
      </li>
    );
  }
  return (
    <li className={`flex min-h-14 items-center gap-2 rounded-xl px-2 ps-3 ${emphasis ? "bg-bad-bg" : "bg-paper"}`}>
      <Icon className={`size-5 shrink-0 ${emphasis ? "text-bad" : "text-ink-soft"}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted">{label}</div>
        <div dir="ltr" className="tabular text-end font-display text-lg font-bold">{phone}</div>
      </div>
      <button
        type="button"
        onClick={async () => {
          try { await navigator.clipboard.writeText(phone); } catch {}
          setCopied(true);
          setTimeout(() => setCopied(false), 1300);
        }}
        className="grid size-11 place-items-center rounded-full text-ink-soft hover:bg-white"
        aria-label={`העתקת ${label}`}
      >
        {copied ? <Check className="size-5 text-ok" /> : <Copy className="size-5" />}
      </button>
      <a
        href={telHref(phone)}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-medium text-white ${emphasis ? "bg-bad" : "bg-ink"}`}
      >
        <Phone className="size-4" aria-hidden /> חיוג
      </a>
    </li>
  );
}

export function AutoBadge({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-l from-violet-100 to-sky-100 font-medium text-violet-800 ring-1 ring-violet-200 ${
        small ? "px-1.5 py-0.5 text-[0.65rem]" : "px-2.5 py-1 text-xs"
      }`}
      title="נוצר אוטומטית מהמסמכים"
    >
      ✨ {small ? "אוטומטי" : "נוצר אוטומטית מהמסמכים"}
    </span>
  );
}
