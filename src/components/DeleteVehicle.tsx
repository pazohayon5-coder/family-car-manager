"use client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Two-step delete: a quiet link, then an inline confirmation (no browser pop-up). */
export function DeleteVehicle({ vehicleId, name }: { vehicleId: string; name: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="mx-auto flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-bad transition hover:bg-bad-bg"
      >
        <Trash2 className="size-4" aria-hidden /> מחיקת הרכב
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="אישור מחיקה" className="rise rounded-[var(--radius-card)] bg-bad-bg p-4 ring-1 ring-bad/25">
      <p className="font-display font-bold text-bad">למחוק את {name}?</p>
      <p className="mt-1 text-sm text-ink-soft">גם המסמכים, התזכורת ויומן השליחה של הרכב יימחקו. אי אפשר לבטל את זה.</p>
      {error && <p className="mt-2 text-sm font-medium text-bad">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await fetch(`/api/vehicles/${vehicleId}`, { method: "DELETE" });
              if (!res.ok) return setError("המחיקה לא הצליחה. נסו שוב.");
              router.push("/");
              router.refresh();
            })
          }
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-bad font-medium text-white disabled:opacity-60"
        >
          <Trash2 className="size-4" aria-hidden /> {pending ? "מוחק..." : "כן, למחוק"}
        </button>
        <button type="button" onClick={() => setAsking(false)} className="min-h-11 rounded-full bg-card px-5 font-medium ring-1 ring-line">
          ביטול
        </button>
      </div>
    </div>
  );
}
