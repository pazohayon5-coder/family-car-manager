"use client";
import { BellOff, BellPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function urlB64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushToggle({ userName, enabled }: { userName: string; enabled: boolean }) {
  const router = useRouter();
  const [supported, setSupported] = useState(true);
  const [msg, setMsg] = useState("");
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => setSupported("serviceWorker" in navigator && "PushManager" in window), []);

  async function enable() {
    if (!key) return setMsg("כדי להפעיל Push צריך להגדיר מפתחות VAPID (ראו README).");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setMsg("לא ניתנה הרשאה להתראות.");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) });
      await fetch("/api/push/subscribe", { method: "POST", body: JSON.stringify(sub) });
      setMsg("התראות בטלפון הופעלו.");
      router.refresh();
    } catch (e) {
      setMsg(`לא הצלחנו להפעיל: ${(e as Error).message}`);
    }
  }
  async function disable() {
    await fetch("/api/push/subscribe", { method: "POST", body: "null" });
    router.refresh();
  }

  return (
    <div className="rounded-2xl bg-info-bg px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          {enabled ? "✓ " : ""}התראות בטלפון עבור <strong>{userName}</strong> {enabled ? "פעילות" : "כבויות"}
        </span>
        {enabled ? (
          <button onClick={disable} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-card px-3 ring-1 ring-line">
            <BellOff className="size-4" /> כיבוי
          </button>
        ) : (
          <button onClick={enable} disabled={!supported} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-il px-3 font-medium text-white disabled:opacity-50">
            <BellPlus className="size-4" /> הפעלה במכשיר הזה
          </button>
        )}
      </div>
      {msg && <p className="mt-1 text-xs text-muted">{msg}</p>}
    </div>
  );
}
