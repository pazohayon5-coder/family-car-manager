"use client";
import { KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    const res = await fetch("/api/login", { method: "POST", body: JSON.stringify({ password }) });
    if (res.ok) {
      const next = new URLSearchParams(location.search).get("next") || "/";
      location.href = next.startsWith("/") ? next : "/";
    } else {
      setBusy(false);
      setError(true);
    }
  }

  return (
    <main className="road grid min-h-dvh place-items-center px-4 text-white">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[var(--radius-card)] bg-card p-6 text-ink shadow-[var(--shadow-card)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="mx-auto size-16 rounded-2xl" />
        <h1 className="mt-4 text-center font-display text-2xl font-extrabold">הצי של דפנה</h1>
        <p className="mt-1 text-center text-sm text-muted">כניסה עם הסיסמה המשפחתית</p>
        <label className="mt-6 block">
          <span className="sr-only">סיסמה</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="סיסמה"
            className="min-h-12 w-full rounded-xl border border-line bg-paper px-3 text-lg"
          />
        </label>
        {error && <p className="mt-2 text-sm text-bad">הסיסמה לא נכונה</p>}
        <button disabled={busy || !password} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-white disabled:opacity-50">
          {busy ? <Loader2 className="size-5 animate-spin" /> : <KeyRound className="size-5" />} כניסה
        </button>
      </form>
    </main>
  );
}
