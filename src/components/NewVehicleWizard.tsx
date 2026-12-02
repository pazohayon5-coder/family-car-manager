"use client";
import {
  Camera,
  Check,
  FileText,
  ImageUp,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ExtractionResult } from "@/lib/extract-types";
import { compressImage, stitchImages } from "@/lib/compress";
import { toInputDate } from "@/lib/format";
import { FieldsForm, type FieldValues } from "./FieldsForm";

type HH = {
  id: string;
  name: string;
  fullName: string;
  color: string;
  members: string[];
};
type Step = 1 | 2;

const EMPTY: FieldValues = {
  plate: "",
  make: "",
  model: "",
  year: "",
  testExpiry: "",
  insuranceCompany: "",
  insurancePolicyNo: "",
  insuranceType: "",
  driverMinAge: "",
  allowedDrivers: "",
  insuranceStart: "",
  insuranceEnd: "",
  insurancePhone: "",
  roadsidePhone: "",
  claimsPhone: "",
};

/** Client-side OCR fallback (only when no vision API is configured on the server). */
async function ocr(
  file: File | null,
  onProgress: (p: number) => void,
): Promise<string> {
  if (!file || !/^image\/(png|jpe?g|webp|bmp)$/.test(file.type)) return "";
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["heb", "eng"], 1, {
    logger: (m: { status: string; progress: number }) =>
      m.status === "recognizing text" && onProgress(m.progress),
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T) {
  return Promise.race([
    p,
    new Promise<T>((r) => setTimeout(() => r(fallback), ms)),
  ]).catch(() => fallback);
}

export function NewVehicleWizard({
  households,
  defaultHousehold,
}: {
  households: HH[];
  defaultHousehold?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [household, setHousehold] = useState<string>(defaultHousehold ?? "");
  const [custom, setCustom] = useState("");
  const [testFile, setTestFile] = useState<File | null>(null);
  const [insFile, setInsFile] = useState<File | null>(null);
  const [phase, setPhase] = useState("");
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [values, setValues] = useState<FieldValues>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const canContinue =
    household &&
    (household !== "custom" || custom.trim()) &&
    (testFile || insFile);

  async function extract() {
    setStep(2);
    setError("");
    setResult(null);
    const readInBrowser = async () => {
      setPhase("מזהה טקסט מהתמונות...");
      const testText = await withTimeout(
        ocr(testFile, (p) =>
          setPhase(`מזהה טקסט מהטסט... ${Math.round(p * 100)}%`),
        ),
        40000,
        "",
      );
      const insuranceText = await withTimeout(
        ocr(insFile, (p) =>
          setPhase(`מזהה טקסט מהביטוח... ${Math.round(p * 100)}%`),
        ),
        40000,
        "",
      );
      setPhase("מסדר את הפרטים...");
      return { testText, insuranceText };
    };
    const send = async (
      texts: {
        testText: string;
        insuranceText: string;
      },
      skipAi = false,
    ): Promise<ExtractionResult | null> => {
      const fd = new FormData();
      if (testFile) fd.set("test", testFile);
      if (insFile) fd.set("insurance", insFile);
      fd.set("testText", texts.testText);
      fd.set("insuranceText", texts.insuranceText);
      if (skipAi) fd.set("skipAi", "1");
      try {
        const res = await fetch("/api/extract", { method: "POST", body: fd });
        return res.ok ? ((await res.json()) as ExtractionResult) : null;
      } catch {
        return null;
      }
    };

    const cfg = await fetch("/api/extract")
      .then((r) => r.json())
      .catch(() => ({ vision: false }));
    let r: ExtractionResult | null = null;
    let problem = "";
    if (cfg.vision) {
      setPhase("קורא את המסמכים בעזרת בינה מלאכותית...");
      r = await send({ testText: "", insuranceText: "" });
      // Smart reading failed: read the photos here in the browser instead, so the family still gets the details.
      if (!r || r.aiProblem) {
        problem = r?.aiProblem || "הקריאה החכמה לא הגיבה.";
        r = await send(await readInBrowser(), true);
      }
    } else {
      r = await send(await readInBrowser());
    }
    if (!r) {
      r = {
        fields: {},
        autoFields: [],
        source: "ocr",
        note: "לא הצלחנו לקרוא את המסמכים כרגע. אפשר למלא את השדות ידנית.",
      };
    }
    if (problem) r = { ...r, note: `${problem} ${r.note ?? ""}`.trim() };
    const v = { ...EMPTY };
    for (const [k, val] of Object.entries(r.fields)) {
      if (val == null) continue;
      (v as Record<string, string>)[k] =
        k.endsWith("Expiry") ||
        k.startsWith("insuranceS") ||
        k === "insuranceEnd"
          ? toInputDate(String(val))
          : String(val);
    }
    setValues(v);
    setResult(r);
    setPhase("");
    setEditing(!v.plate || !v.testExpiry);
  }

  async function save() {
    setSaving(true);
    setError("");
    const fd = new FormData();
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    fd.set("householdId", household);
    fd.set("customDrivers", custom);
    const changed = new Set(result?.autoFields ?? []);
    fd.set("autoFields", JSON.stringify([...changed]));
    if (testFile) fd.set("test", testFile);
    if (insFile) fd.set("insurance", insFile);
    const res = await fetch("/api/vehicles", { method: "POST", body: fd });
    const j = await res.json();
    if (!res.ok) {
      setSaving(false);
      setError(j.error || "שמירה נכשלה");
      setEditing(true);
      return;
    }
    router.push(`/vehicles/${j.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <Stepper step={step} />

      {step === 1 && (
        <>
          <section className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
            <h2 className="mb-1 font-display text-lg font-bold">
              מי נוהג ברכב בפועל?
            </h2>
            <p className="mb-3 text-sm text-muted">
              הרכב יירשם על שם דפנה. ההתראות יישלחו לדפנה ולנהגים שתבחרו.
            </p>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
              {households.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  role="radio"
                  aria-checked={household === h.id}
                  onClick={() => setHousehold(h.id)}
                  className={`flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 text-start ring-2 transition ${household === h.id ? "bg-paper ring-ink" : "bg-card ring-line hover:ring-ink/30"}`}
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full font-display font-bold text-white"
                    style={{ background: h.color }}
                  >
                    {h.name[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{h.fullName}</span>
                    <span className="block truncate text-xs text-muted">
                      {h.members.join(" · ")}
                    </span>
                  </span>
                  {household === h.id && <Check className="size-5 text-ink" />}
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={household === "custom"}
                onClick={() => setHousehold("custom")}
                className={`flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 text-start ring-2 transition ${household === "custom" ? "bg-paper ring-ink" : "bg-card ring-line hover:ring-ink/30"}`}
              >
                <span className="grid size-10 place-items-center rounded-full bg-paper ring-1 ring-line">
                  <UserPlus className="size-5" />
                </span>
                <span className="font-semibold">מישהו אחר</span>
              </button>
            </div>
            {household === "custom" && (
              <input
                autoFocus
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="שם הנהג/ים"
                className="mt-3 min-h-12 w-full rounded-xl border border-line bg-paper px-3"
              />
            )}
          </section>

          <section className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
            <h2 className="mb-1 font-display text-lg font-bold">
              תמונה של הטסט ושל הביטוח
            </h2>
            <p className="mb-3 text-sm text-muted">
              אפשר לצלם, לבחור מהגלריה או להעלות PDF.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <DropSlot
                title="טסט / רישיון רכב"
                Icon={FileText}
                tone="bg-ink"
                file={testFile}
                onFile={setTestFile}
              />
              <DropSlot
                title="ביטוח"
                Icon={ShieldCheck}
                tone="bg-[#b4532a]"
                file={insFile}
                onFile={setInsFile}
                multi
              />
            </div>
          </section>

          <button
            type="button"
            disabled={!canContinue}
            onClick={extract}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-plate font-display text-lg font-bold text-ink ring-2 ring-ink/80 transition enabled:hover:-translate-y-0.5 disabled:opacity-40"
          >
            <Sparkles className="size-5" /> המשך: מילוי אוטומטי מהמסמכים
          </button>
          {!canContinue && (
            <p className="-mt-2 text-center text-sm text-muted">
              צריך לבחור נהג ולהעלות לפחות מסמך אחד
            </p>
          )}
        </>
      )}

      {step === 2 && (
        <section className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
          {!result ? (
            <div className="py-12 text-center" aria-live="polite">
              <div className="relative mx-auto grid size-16 place-items-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-violet-200" />
                <Sparkles className="relative size-8 text-violet-700" />
              </div>
              <p className="mt-5 font-display text-lg font-bold">
                ממלא את הפרטים מהמסמכים
              </p>
              <p className="mt-1 flex items-center justify-center gap-2 text-muted">
                <Loader2 className="size-4 animate-spin" /> {phase}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    בדיקה מהירה ושמירה
                  </h2>
                  <p className="text-sm text-muted">
                    השדות המסומנים ✨ נוצרו אוטומטית מהמסמכים.
                  </p>
                </div>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted ring-1 ring-line">
                  {result.source === "claude"
                    ? "זוהה ע״י Claude"
                    : result.source === "gemini"
                      ? "זוהה ע״י Gemini"
                      : result.source === "ocr"
                        ? "זוהה מטקסט המסמך"
                        : "מצב הדגמה"}
                </span>
              </div>
              {result.note && (
                <p className="mb-4 rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn">
                  {result.note}
                </p>
              )}
              <FieldsForm
                values={values}
                auto={new Set(result.autoFields)}
                editing={editing}
                onToggleEdit={() => setEditing(!editing)}
                onChange={(k, v) => setValues((p) => ({ ...p, [k]: v }))}
              />
              {error && (
                <p className="mt-4 rounded-xl bg-bad-bg px-3 py-2 text-sm text-bad">
                  {error}
                </p>
              )}
              <div className="mt-5 flex gap-2">
                <button
                  onClick={save}
                  disabled={saving || !values.plate || !values.testExpiry}
                  className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-ink font-display text-lg font-bold text-white disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <Check className="size-5" />
                  )}{" "}
                  שמירת הרכב
                </button>
                <button
                  onClick={() => setStep(1)}
                  className="min-h-14 rounded-full bg-paper px-5 font-medium ring-1 ring-line"
                >
                  חזרה
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const items = ["נהג ומסמכים", "פרטים אוטומטיים"];
  return (
    <ol className="flex items-center gap-2 text-sm">
      {items.map((t, i) => {
        const n = (i + 1) as Step;
        const done = step > n;
        const active = step === n;
        return (
          <li key={t} className="flex flex-1 items-center gap-2">
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full font-display font-bold ${active ? "bg-ink text-white" : done ? "bg-ok text-white" : "bg-card text-muted ring-1 ring-line"}`}
            >
              {done ? <Check className="size-4" /> : n}
            </span>
            <span className={active ? "font-semibold" : "text-muted"}>{t}</span>
            {i === 0 && <span className="mx-1 h-px flex-1 bg-line" />}
          </li>
        );
      })}
    </ol>
  );
}

function DropSlot({
  title,
  Icon,
  tone,
  file,
  onFile,
  multi = false,
}: {
  title: string;
  Icon: typeof FileText;
  tone: string;
  file: File | null;
  onFile: (f: File | null) => void;
  multi?: boolean;
}) {
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const [over, setOver] = useState(false);
  const [pages, setPages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  const pick = async (list?: FileList | null) => {
    const picked = [...(list ?? [])];
    if (!picked.length) return;
    setBusy(true);
    try {
      const pdf = picked.find((f) => !f.type.startsWith("image/"));
      // A PDF (or a single-document slot) replaces whatever was there.
      if (pdf || !multi) {
        setPages([]);
        onFile(await compressImage(pdf ?? picked[0]));
        return;
      }
      const next = [
        ...pages,
        ...(await Promise.all(picked.map(compressImage))),
      ];
      setPages(next);
      onFile(await stitchImages(next));
    } catch {
      onFile(picked[0]);
    } finally {
      setBusy(false);
    }
  };
  const clear = () => {
    setPages([]);
    onFile(null);
  };
  const morePages = multi && pages.length > 0;

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) return setPreview(undefined);
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files);
      }}
      className={`overflow-hidden rounded-2xl ring-2 transition ${file ? "ring-ok" : over ? "ring-ink" : "ring-line"}`}
    >
      <div
        className={`flex items-center justify-between px-4 py-2.5 text-white ${tone}`}
      >
        <span className="flex items-center gap-2 font-display font-bold">
          <Icon className="size-5" /> {title}
        </span>
        {file && (
          <button
            type="button"
            onClick={clear}
            className="grid size-9 place-items-center rounded-full hover:bg-white/15"
            aria-label={`הסרת ${title}`}
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="relative grid h-36 place-items-center bg-paper">
        {pages.length > 1 && (
          <span className="absolute top-2 start-2 z-10 rounded-full bg-ink/80 px-2.5 py-0.5 text-xs font-medium text-white">
            {pages.length} עמודים
          </span>
        )}
        {busy ? (
          <Loader2
            className="size-6 animate-spin text-muted"
            aria-label="מעבד"
          />
        ) : file ? (
          preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt={title}
              className="absolute inset-0 h-full w-full object-contain p-2"
            />
          ) : (
            <span className="flex items-center gap-2 text-sm text-ok">
              <Check className="size-4" /> {file.name}
            </span>
          )
        ) : (
          <span className="text-sm text-muted">
            גוררים קובץ לכאן או בוחרים למטה
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 divide-x divide-x-reverse divide-line border-t border-line bg-card text-sm font-medium">
        <button
          type="button"
          onClick={() => cam.current?.click()}
          className="flex min-h-12 items-center justify-center gap-1.5 hover:bg-paper"
        >
          <Camera className="size-4" />{" "}
          {morePages ? "צילום עמוד נוסף" : "צילום"}
        </button>
        <button
          type="button"
          onClick={() => gal.current?.click()}
          className="flex min-h-12 items-center justify-center gap-1.5 hover:bg-paper"
        >
          <ImageUp className="size-4" />{" "}
          {morePages
            ? "עוד תמונות"
            : multi
              ? "גלריה (כמה תמונות) / PDF"
              : "גלריה / PDF"}
        </button>
      </div>
      <input
        ref={cam}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={gal}
        type="file"
        accept="image/*,application/pdf"
        multiple={multi}
        hidden
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
