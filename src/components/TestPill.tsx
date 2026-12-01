import { AlertTriangle, CalendarClock, CheckCircle2, XCircle } from "lucide-react";
import { testLabel, testState } from "@/lib/format";

const STYLE = {
  overdue: { cls: "bg-bad-bg text-bad ring-bad/25", Icon: XCircle, title: "טסט פג" },
  soon: { cls: "bg-warn-bg text-warn ring-warn/25", Icon: AlertTriangle, title: "טסט בקרוב" },
  upcoming: { cls: "bg-info-bg text-il ring-il/20", Icon: CalendarClock, title: "טסט מתקרב" },
  valid: { cls: "bg-ok-bg text-ok ring-ok/20", Icon: CheckCircle2, title: "טסט בתוקף" },
};

export function TestPill({ expiry, large = false }: { expiry: Date | string; large?: boolean }) {
  const s = STYLE[testState(expiry)];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ${s.cls} ${large ? "px-3.5 py-1.5 text-base" : "px-2.5 py-1 text-sm"}`}>
      <s.Icon className={large ? "size-5" : "size-4"} aria-hidden />
      <span>
        <span className="sr-only">{s.title}: </span>
        {testLabel(expiry)}
      </span>
    </span>
  );
}
