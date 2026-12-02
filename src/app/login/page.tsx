"use client";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    const res = await fetch("/api/login", { method: "POST", body: JSON.stringify({ password }) });
    if (res.ok) {
      const next = new URLSearchParams(location.search).get("next") || "/";
      // Only our own pages: "//other-site.com" or "/\\other-site.com" would leave the app.
      location.href = /^\/(?![/\\])/.test(next) ? next : "/";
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
        <label className="relative mt-6 block">
          <span className="sr-only">סיסמה</span>
          {/* A plain text field (dots drawn with CSS) instead of type="password": on iPhone a password field
              only allows the English keyboard, so a Hebrew family password could not be typed. */}
          <input
            type="text"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="סיסמה"
            style={show ? undefined : ({ WebkitTextSecurity: "disc" } as React.CSSProperties)}
            className="min-h-12 w-full rounded-xl border border-line bg-paper ps-3 pe-12 text-lg"
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "הסתרת הסיסמה" : "הצגת הסיסמה"}
            className="absolute inset-y-0 end-1 grid w-11 place-items-center text-muted"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </label>
        <p className="mt-2 text-xs text-muted">אפשר להקליד בעברית או באנגלית.</p>
        {error && <p className="mt-2 text-sm text-bad">הסיסמה לא נכונה</p>}
        <button disabled={busy || !password} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-white disabled:opacity-50">
          {busy ? <Loader2 className="size-5 animate-spin" /> : <KeyRound className="size-5" />} כניסה
        </button>
      </form>
    </main>
  );
}
