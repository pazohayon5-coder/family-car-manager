"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { formatPlate } from "@/lib/format";

/** Israeli-style yellow plate with the blue IL strip; tap to copy. */
export function Plate({ plate, size = "md", copy = true }: { plate: string; size?: "sm" | "md" | "lg"; copy?: boolean }) {
  const [copied, setCopied] = useState(false);
  const text = formatPlate(plate);
  const sz = {
    sm: "h-8 text-base",
    md: "h-11 text-xl",
    lg: "h-14 text-[1.7rem]",
  }[size];

  async function onCopy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text.replace(/-/g, ""));
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  const body = (
    <span dir="ltr" className={`inline-flex items-stretch overflow-hidden rounded-lg border-2 border-ink/85 bg-plate shadow-[inset_0_-3px_0_rgb(0_0_0/0.08)] ${sz}`}>
      <span className="flex w-6 flex-col items-center justify-center bg-il text-[0.55rem] font-bold leading-none text-white">
        <span>IL</span>
        <span className="mt-0.5 text-[0.5rem] opacity-80">ישראל</span>
      </span>
      <span className="tabular flex items-center px-3 font-display font-extrabold tracking-wider whitespace-nowrap text-ink">{text}</span>
      {copy && (
        <span className="flex items-center border-l border-ink/20 px-2 text-ink/70">
          {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}
        </span>
      )}
    </span>
  );

  if (!copy) return body;
  return (
    <button type="button" onClick={onCopy} aria-label={`העתקת מספר רכב ${text}`} title="העתקה" className="relative inline-flex min-h-11 items-center">
      {body}
      {copied && (
        <span className="rise absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-0.5 text-xs text-white">הועתק</span>
      )}
    </button>
  );
}
