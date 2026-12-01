"use client";
import { Camera, Download, FileText, ImageUp, Maximize2, Share2, ShieldCheck, WifiOff, X, ZoomIn, ZoomOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fileUrl, formatDate, formatPlate } from "@/lib/format";
import { compressImage } from "@/lib/compress";
import { loadDoc, type CachedDoc } from "@/lib/offline";

export type VaultDoc = { id: string; type: "TEST" | "INSURANCE"; fileName: string; mimeType: string; uploadedAt: string };

const META = {
  TEST: { title: "טסט", sub: "רישיון רכב", Icon: FileText, tone: "bg-ink text-white", ring: "ring-ink" },
  INSURANCE: { title: "ביטוח", sub: "פוליסה / תעודת ביטוח", Icon: ShieldCheck, tone: "bg-[#b4532a] text-white", ring: "ring-[#b4532a]" },
} as const;

export function DocumentVault({
  vehicleId,
  plate,
  docs,
  openInitially,
}: {
  vehicleId: string;
  plate: string;
  docs: VaultDoc[];
  openInitially?: "TEST" | "INSURANCE";
}) {
  const [cache, setCache] = useState<Record<string, CachedDoc | undefined>>({});
  const [viewer, setViewer] = useState<"TEST" | "INSURANCE" | null>(openInitially ?? null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    // keep every document of this vehicle available offline
    docs.forEach(async (d) => {
      const c = await loadDoc(`${vehicleId}:${d.type}`, d.id, fileUrl(d.id), d.fileName, d.mimeType);
      setCache((p) => ({ ...p, [d.type]: c }));
    });
  }, [docs, vehicleId]);

  return (
    <section id="vault" className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">מסמכים לחירום</h2>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${offline ? "bg-warn-bg text-warn" : "bg-ok-bg text-ok"}`}>
          <WifiOff className="size-3.5" aria-hidden />
          {offline ? "אין רשת · מוצג מהמכשיר" : "זמין גם בלי אינטרנט"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(["TEST", "INSURANCE"] as const).map((t) => (
          <Slot
            key={t}
            type={t}
            vehicleId={vehicleId}
            plate={plate}
            doc={docs.find((d) => d.type === t)}
            cached={cache[t]?.docId === docs.find((d) => d.type === t)?.id ? cache[t] : undefined}
            onOpen={() => setViewer(t)}
          />
        ))}
      </div>
      {viewer && (
        <Viewer
          title={`${META[viewer].title} · ${formatPlate(plate)}`}
          doc={docs.find((d) => d.type === viewer)}
          cached={cache[viewer]?.docId === docs.find((d) => d.type === viewer)?.id ? cache[viewer] : undefined}
          onClose={() => setViewer(null)}
        />
      )}
    </section>
  );
}

function useObjectUrl(cached?: CachedDoc, fallback?: string) {
  const [url, setUrl] = useState<string | undefined>(fallback);
  useEffect(() => {
    if (!cached) return setUrl(fallback);
    const u = URL.createObjectURL(cached.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [cached, fallback]);
  return url;
}

function Slot({ type, vehicleId, plate, doc, cached, onOpen }: { type: "TEST" | "INSURANCE"; vehicleId: string; plate: string; doc?: VaultDoc; cached?: CachedDoc; onOpen: () => void }) {
  const m = META[type];
  const router = useRouter();
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const preview = useObjectUrl(cached, doc ? fileUrl(doc.id) : undefined);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [preview]);
  const isPdf = doc?.mimeType === "application/pdf";

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setErr("");
    const fd = new FormData();
    fd.set("type", type);
    fd.set("file", await compressImage(file));
    const res = await fetch(`/api/vehicles/${vehicleId}/documents`, { method: "POST", body: fd });
    if (!res.ok) setErr("ההעלאה לא הצליחה. נסו שוב או בחרו קובץ קטן יותר.");
    setBusy(false);
    router.refresh();
  }

  async function share() {
    if (!doc) return;
    const text = `${m.title} לרכב ${plate}`;
    try {
      const blob = cached?.blob ?? (await (await fetch(fileUrl(doc.id))).blob());
      const file = new File([blob], doc.fileName, { type: doc.mimeType });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: text, text });
        return;
      }
    } catch {}
    const link = `${location.origin}${fileUrl(doc.id)}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}: ${link}`)}`, "_blank");
  }

  return (
    <div className={`flex min-w-0 flex-col overflow-hidden rounded-2xl ring-2 ${m.ring}`}>
      <div className={`flex items-center gap-2 px-3 py-2 ${m.tone}`}>
        <m.Icon className="size-5 shrink-0" aria-hidden />
        <div className="min-w-0 leading-tight">
          <div className="font-display text-base font-extrabold">{m.title}</div>
          <div className="truncate text-[0.7rem] opacity-80">{doc ? `עודכן ${formatDate(doc.uploadedAt)}` : m.sub}</div>
        </div>
      </div>

      {doc ? (
        <button type="button" onClick={onOpen} className="group relative block h-32 w-full bg-paper sm:h-44" aria-label={`פתיחת ${m.title} במסך מלא`}>
          {isPdf ? (
            <span className="flex h-full flex-col items-center justify-center gap-1 px-2 text-muted">
              <FileText className="size-10" />
              <span className="text-xs font-bold">PDF</span>
              <span className="max-w-full truncate text-[0.7rem]">{doc.fileName}</span>
            </span>
          ) : (
            broken ? (
              <span className="grid h-full place-items-center px-2 text-center text-xs text-bad">לא הצלחנו לטעון את הקובץ. נסו לרענן.</span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt={`${m.title} של רכב ${plate}`} onError={() => setBroken(true)} className="h-full w-full object-contain p-2" />
            )
          )}
          <span className="absolute bottom-1.5 left-1.5 grid size-8 place-items-center rounded-full bg-ink/85 text-white opacity-90 group-hover:opacity-100" aria-hidden>
            <Maximize2 className="size-4" />
          </span>
        </button>
      ) : (
        <div className="grid h-32 place-items-center bg-paper px-3 text-center text-muted sm:h-44">
          <div>
            <m.Icon className="mx-auto size-8 opacity-40" />
            <p className="mt-1 text-sm">עדיין לא הועלה</p>
          </div>
        </div>
      )}

      <div className="mt-auto grid grid-cols-3 divide-x divide-x-reverse divide-line border-t border-line bg-card text-[0.7rem] sm:text-sm">
        <button type="button" onClick={() => camRef.current?.click()} disabled={busy} className="flex min-h-12 flex-col items-center justify-center gap-0.5 hover:bg-paper">
          <Camera className="size-4" /> מצלמה
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="flex min-h-12 flex-col items-center justify-center gap-0.5 hover:bg-paper">
          <ImageUp className="size-4" /> {busy ? "מעלה..." : doc ? "החלפה" : "העלאה"}
        </button>
        <button type="button" onClick={share} disabled={!doc} className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[#128c4a] hover:bg-paper disabled:opacity-40">
          <Share2 className="size-4" /> וואטסאפ
        </button>
      </div>
      {err && <p className="bg-bad-bg px-3 py-2 text-sm text-bad">{err}</p>}
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => upload(e.target.files?.[0])} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => upload(e.target.files?.[0])} />
    </div>
  );
}

function Viewer({ title, doc, cached, onClose }: { title: string; doc?: VaultDoc; cached?: CachedDoc; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const url = useObjectUrl(cached, doc ? fileUrl(doc.id) : undefined);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  if (!doc || !mounted) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex flex-col bg-[#06080d] text-white">
      <div className="flex items-center justify-between gap-2 p-3">
        <span className="font-display text-lg font-bold">{title}</span>
        <div className="flex items-center gap-1">
          <button className="grid size-11 place-items-center rounded-full hover:bg-white/10" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} aria-label="הגדלה"><ZoomIn /></button>
          <button className="grid size-11 place-items-center rounded-full hover:bg-white/10" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} aria-label="הקטנה"><ZoomOut /></button>
          <a className="grid size-11 place-items-center rounded-full hover:bg-white/10" href={url} download={doc.fileName} aria-label="הורדה"><Download /></a>
          <button className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20" onClick={onClose} aria-label="סגירה"><X /></button>
        </div>
      </div>
      <div className="flex-1 overflow-auto">
        {doc.mimeType === "application/pdf" ? (
          <iframe src={url} title={title} className="h-full w-full bg-white" />
        ) : (
          <div className="grid min-h-full place-items-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={title} style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "56rem" : "none" }} className="h-auto transition-[width]" onDoubleClick={() => setZoom((z) => (z === 1 ? 2 : 1))} />
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
