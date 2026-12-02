import Anthropic from "@anthropic-ai/sdk";
import crypto from "crypto";
import type { ExtractedFields, ExtractionResult } from "./extract-types";
import { digitsOnly } from "./format";

const MODEL = "claude-opus-5-5";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    plate: { type: ["string", "null"], description: "Israeli license plate, digits only (7 or 8 digits)" },
    make: { type: ["string", "null"], description: "Manufacturer in Hebrew if printed in Hebrew, e.g. טויוטה" },
    model: { type: ["string", "null"], description: "Model name, e.g. קורולה" },
    year: { type: ["integer", "null"] },
    testExpiry: { type: ["string", "null"], description: "Vehicle license (test) validity end date, YYYY-MM-DD" },
    insuranceCompany: { type: ["string", "null"], description: "Insurer name in Hebrew" },
    insurancePolicyNo: { type: ["string", "null"] },
    insuranceType: { type: ["string", "null"], description: "Coverage type in short Hebrew, e.g. 'חובה + מקיף', 'חובה + צד ג׳', 'חובה בלבד'" },
    driverMinAge: { type: ["string", "null"], description: "Youngest driver age the policy allows, digits only, e.g. '24'" },
    allowedDrivers: { type: ["string", "null"], description: "Who may drive, short Hebrew, e.g. 'כל נהג', 'נהגים נקובים: …', 'כל נהג מעל ותק 2 שנים'" },
    insuranceStart: { type: ["string", "null"], description: "YYYY-MM-DD" },
    insuranceEnd: { type: ["string", "null"], description: "YYYY-MM-DD" },
    insurancePhone: { type: ["string", "null"], description: "Customer service phone as printed" },
    roadsidePhone: { type: ["string", "null"], description: "Towing / roadside assistance phone as printed" },
    claimsPhone: { type: ["string", "null"], description: "Accident / claims hotline phone as printed" },
  },
  required: [
    "plate", "make", "model", "year", "testExpiry", "insuranceCompany", "insurancePolicyNo",
    "insuranceType", "driverMinAge", "allowedDrivers", "insuranceStart", "insuranceEnd", "insurancePhone", "roadsidePhone", "claimsPhone",
  ],
} as const;

type Upload = { file: File; kind: "TEST" | "INSURANCE" };

async function toBlock(u: Upload): Promise<Anthropic.ContentBlockParam | null> {
  const data = Buffer.from(await u.file.arrayBuffer()).toString("base64");
  if (u.file.type === "application/pdf") {
    return { type: "document", source: { type: "base64", media_type: "application/pdf", data } };
  }
  const mt = u.file.type as "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mt)) return null;
  return { type: "image", source: { type: "base64", media_type: mt, data } };
}

async function extractWithClaude(uploads: Upload[]): Promise<ExtractedFields> {
  const client = new Anthropic();
  const content: Anthropic.ContentBlockParam[] = [];
  for (const u of uploads) {
    const block = await toBlock(u);
    if (!block) continue;
    content.push({ type: "text", text: u.kind === "TEST" ? "מסמך 1: רישיון רכב (טסט)" : "מסמך 2: פוליסת ביטוח רכב" });
    content.push(block);
  }
  content.push({
    type: "text",
    text:
      "Extract the vehicle details from these Israeli vehicle documents (רישיון רכב and car insurance policy). " +
      "Return only what is actually printed; use null for anything not present. Dates as YYYY-MM-DD.",
  });

  const params = {
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content }],
  } as unknown as Anthropic.MessageCreateParamsNonStreaming;

  const res = await client.messages.create(params);
  if (res.stop_reason === "refusal") throw new Error("Extraction declined");
  const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "{}";
  const raw = JSON.parse(text) as Record<string, unknown>;
  const out: ExtractedFields = {};
  for (const [k, v] of Object.entries(raw)) if (v !== null && v !== "") (out as Record<string, unknown>)[k] = v;
  if (out.plate) out.plate = digitsOnly(out.plate);
  return out;
}

// ---------- Google Gemini (free tier from Google AI Studio: GEMINI_API_KEY) ----------

const GEMINI_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];

/** Phones and browsers sometimes send an empty or generic type: recognise the file from its first bytes. */
function sniffType(buf: Buffer, declared: string) {
  if (GEMINI_TYPES.includes(declared)) return declared;
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.subarray(0, 4).toString("hex") === "89504e47") return "image/png";
  if (buf.subarray(0, 4).toString() === "%PDF") return "application/pdf";
  if (buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (/ftyp(heic|heix|mif1|msf1)/.test(buf.subarray(4, 12).toString())) return "image/heic";
  return undefined;
}

const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"];
let modelCache: { at: number; names: string[] } | undefined;

/** Asks Google which models this key can use right now (models get retired), best first. */
async function geminiModels(): Promise<string[]> {
  if (modelCache && Date.now() - modelCache.at < 6 * 3600_000) return modelCache.names;
  let found: string[] = [];
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": geminiKey() } });
    if (res.ok) {
      const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
      found = (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => m.name.replace(/^models\//, ""))
        .filter((n) => /flash/.test(n) && !/image|tts|audio|live|thinking|embed|8b|exp/.test(n));
      const version = (n: string) => Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
      const rank = (n: string) =>
        (n.endsWith("-latest") ? 1000 : 0) + version(n) * 10 - (/lite/.test(n) ? 5 : 0) - (/preview/.test(n) ? 3 : 0);
      found.sort((a, b) => rank(b) - rank(a));
    }
  } catch (e) {
    console.warn("Could not list Gemini models", e);
  }
  // Keep a lite model in the mix: it is usually the least busy.
  const lite = found.find((n) => /lite/.test(n));
  const names = [...new Set([process.env.GEMINI_MODEL, ...found.slice(0, 2), lite, ...FALLBACK_MODELS].filter(Boolean) as string[])].slice(0, 4);
  if (found.length) modelCache = { at: Date.now(), names };
  return names;
}
const geminiKey = () => (process.env.GEMINI_API_KEY || "").trim().replace(/^["']|["']$/g, "");

export class GeminiError extends Error {
  constructor(public status: number, public detail: string) {
    super(`Gemini ${status}: ${detail}`);
  }
  /** Plain Hebrew explanation for the family. */
  get hebrew() {
    const d = this.detail;
    if (/API_KEY_INVALID|API key not valid/i.test(d)) return "המפתח של Gemini לא תקין. כדאי להעתיק אותו שוב מגוגל ולהדביק ב-Vercel.";
    if (this.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(d)) return "הגענו למכסה החינמית של Gemini להיום. נסו שוב מאוחר יותר.";
    if (/location is not supported|FAILED_PRECONDITION/i.test(d)) return "גוגל לא מאפשרת את Gemini החינמי מהשרת הזה.";
    if (this.status === 503 || this.status === 500 || /high demand|overloaded|UNAVAILABLE/i.test(d)) return "השרתים של Gemini עמוסים כרגע. נסו שוב בעוד כמה דקות.";
    if (this.status === 403) return "גוגל דחתה את המפתח של Gemini (אין הרשאה).";
    return `Gemini לא הצליח לקרוא את המסמך הפעם (קוד: ${this.code}).`;
  }
  /** Short technical code shown to the family, so a screenshot is enough to diagnose. */
  get code() {
    const msg = this.detail.match(/"message":\s*"([^"]{0,70})/)?.[1] ?? this.detail.slice(0, 70);
    return `${this.status} ${msg}`.trim();
  }
}

function problemText(e: unknown) {
  if (e instanceof GeminiError) return e.hebrew;
  const m = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return `Gemini לא הצליח לקרוא את המסמך הפעם (קוד: ${m.slice(0, 80)}).`;
}

/** Calls Gemini, moving on to the next model when one is missing, busy or out of quota. */
async function callGemini(body: unknown): Promise<string> {
  const errors: GeminiError[] = [];
  for (const model of await geminiModels()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey() },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        return data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") || "";
      }
      const err = new GeminiError(res.status, (await res.text()).slice(0, 400));
      errors.push(err);
      console.warn(`Gemini ${model} failed:`, err.message);
      // Busy: wait a moment and try the same model once more.
      if (res.status === 503 && attempt === 0) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      break;
    }
    const last = errors[errors.length - 1];
    // Model missing, busy or out of its own free quota: the next model usually works.
    if (![404, 429, 500, 503].includes(last.status)) throw last;
  }
  // Report the most telling problem (a retired model is the least interesting one).
  throw errors.find((e) => e.status !== 404) ?? errors[0] ?? new GeminiError(0, "no model");
}

/** Quick health check, used by GET /api/extract?check=1. */
export async function checkGemini(): Promise<{ ok: boolean; message: string }> {
  if (!geminiKey()) return { ok: false, message: "לא נמצא GEMINI_API_KEY בהגדרות של Vercel (או שלא נעשה Redeploy אחרי שהוספת אותו)." };
  try {
    await callGemini({ contents: [{ role: "user", parts: [{ text: "Reply with the word ok" }] }] });
    return { ok: true, message: "Gemini מחובר ועובד." };
  } catch (e) {
    console.error("Gemini check failed:", e);
    return { ok: false, message: problemText(e) };
  }
}

async function extractWithGemini(uploads: Upload[]): Promise<ExtractedFields> {
  const parts: Record<string, unknown>[] = [];
  for (const u of uploads) {
    const buf = Buffer.from(await u.file.arrayBuffer());
    const type = sniffType(buf, u.file.type);
    if (!type) continue;
    parts.push({ text: u.kind === "TEST" ? "מסמך 1: רישיון רכב (טסט)" : "מסמך 2: פוליסת ביטוח רכב" });
    parts.push({ inline_data: { mime_type: type, data: buf.toString("base64") } });
  }
  if (!parts.length) throw new GeminiError(0, "No document type Gemini can read");
  parts.push({
    text:
      "Extract the vehicle details from these Israeli vehicle documents (רישיון רכב and car insurance policy). " +
      "Return only what is actually printed; use null for anything not present. Dates as YYYY-MM-DD. " +
      "model = the commercial model name (כינוי מסחרי, e.g. קורולה), never the engine model (דגם מנוע). " +
      "year = production year (שנת ייצור), never a year taken from the licence validity date.",
  });
  const properties: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(SCHEMA.properties)) {
    properties[k] = { type: k === "year" ? "INTEGER" : "STRING", nullable: true, description: (v as { description?: string }).description };
  }
  const parse = (text: string) => {
    const t = text.replace(/^[^{]*/, "").replace(/[^}]*$/, "");
    return JSON.parse(t || "{}") as Record<string, unknown>;
  };
  let raw: Record<string, unknown>;
  try {
    raw = parse(
      await callGemini({
        contents: [{ role: "user", parts }],
        generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties } },
      }),
    );
  } catch (e) {
    // A wrong key or quota won't get better on retry; anything else (e.g. a newer model rejecting the schema): retry plainly.
    if (e instanceof GeminiError && (e.status === 429 || e.status === 403 || /API_KEY|quota|RESOURCE_EXHAUSTED/i.test(e.detail))) throw e;
    console.warn("Gemini structured call failed, retrying without schema:", e);
    const keys = Object.entries(SCHEMA.properties)
      .map(([k, v]) => `${k}: ${(v as { description?: string }).description ?? ""}`)
      .join("\n");
    raw = parse(
      await callGemini({
        contents: [{ role: "user", parts: [...parts, { text: `Answer with one JSON object only, with exactly these keys (null when missing):\n${keys}` }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      }),
    );
  }
  const out: ExtractedFields = {};
  for (const [k, v] of Object.entries(raw)) if (v !== null && v !== "" && k in SCHEMA.properties) (out as Record<string, unknown>)[k] = v;
  if (out.plate) out.plate = digitsOnly(String(out.plate));
  if (out.year) out.year = Number(out.year) || undefined;
  return out;
}

// ---------- OCR text parser (text recognised in the browser by Tesseract) ----------

export const INSURERS = [
  "הראל", "מגדל", "הפניקס", "כלל", "מנורה", "איילון", "ביטוח ישיר", "AIG", "שירביט", "שומרה", "ליברה", "הכשרה", "9 מיליון", "וויס",
];

const MAKES: [string, RegExp][] = [
  ["טויוטה", /טויוטה|toyota/i], ["יונדאי", /יונדאי|hyundai/i], ["קיה", /קיה|kia/i], ["מאזדה", /מאזדה|mazda/i],
  ["סקודה", /סקודה|skoda/i], ["פולקסווגן", /פולקסווגן|volkswagen|vw/i], ["סוזוקי", /סוזוקי|suzuki/i],
  ["מיצובישי", /מיצובישי|mitsubishi/i], ["ניסאן", /ניסאן|nissan/i], ["שברולט", /שברולט|chevrolet/i],
  ["טסלה", /טסלה|tesla/i], ["סיאט", /סיאט|seat/i], ["רנו", /רנו|renault/i], ["פיג'ו", /פיג.?ו|peugeot/i],
  ["הונדה", /הונדה|honda/i], ["BYD", /byd/i], ["MG", /\bmg\b/i],
];

function toIso(d: string) {
  const m = d.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (!m) return undefined;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function allDates(text: string) {
  return [...text.matchAll(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g)].map((m) => toIso(m[0])!).filter(Boolean).sort();
}

function phones(text: string) {
  return [...text.matchAll(/\*\d{4}|1-?[78]00-?\d{3}-?\d{3}|0\d{1,2}-?\d{3}-?\d{4}/g)].map((m) => m[0]);
}

/** Value printed right after a label (same line or the next ~40 characters). */
function after(text: string, label: RegExp, value: RegExp): string | undefined {
  const re = new RegExp(`(?:${label.source})[\\s:.\\-–]{0,6}([^\\n]{0,40})`, "gi");
  for (const m of text.matchAll(re)) {
    const v = m[1].match(value);
    if (v) return v[1] ?? v[0];
  }
  return undefined;
}

const DATE_RE = /(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})/;
const PLATE_RE = /(\d{2,3}[- ]?\d{2,3}[- ]?\d{2,3})/;

export function parseOcrText(testText: string, insuranceText: string): ExtractedFields {
  const out: ExtractedFields = {};
  const all = testText + "\n" + insuranceText;
  // Prefer values printed next to their Hebrew labels, fall back to the first plausible match.
  const labelledPlate = after(all, /מספר\s*(?:רכב|רישוי|הרכב)|מס['׳]?\s*רכב|רכב\s*מס['׳]?/, PLATE_RE);
  const plate = labelledPlate ?? all.match(/\b(\d{2,3})[- ]?(\d{2,3})[- ]?(\d{2,3})\b/)?.[0];
  if (plate) {
    const d = digitsOnly(plate);
    if (d.length === 7 || d.length === 8) out.plate = d;
  }
  const make = MAKES.find(([, re]) => re.test(testText + insuranceText));
  if (make) out.make = make[0];
  // The licence also has "דגם מנוע" (engine model) and "נפח מנוע": never take those as the car model.
  const noEngine = testText.replace(/דגם\s*מנוע[^\n]*/g, " ").replace(/נפח\s*מנוע[^\n]*/g, " ");
  const MODEL_VAL = /([^\s\d:][^\n]{1,24}?)(?=\s{2,}|\s*$|\s+\d)/;
  const model =
    after(noEngine, /כינוי\s*מסחרי|שם\s*(?:ה)?דגם/, MODEL_VAL) ??
    after(noEngine, /(?:ה)?דגם(?!\s*מנוע)/, MODEL_VAL) ??
    noEngine.match(/דגם\s+([^\s\d][^\s]*)/)?.[1];
  if (model) out.model = model.trim();
  // Production year: never a year taken from a date (test expiry, issue date), and never in the future.
  const thisYear = new Date().getFullYear();
  const noDates = testText.replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, " ");
  const okYear = (y?: string) => (y && Number(y) <= thisYear + 1 ? y : undefined);
  const year =
    okYear(after(noDates, /שנת\s*(?:ייצור|יצור|עלייה\s*לכביש)/, /\b(20[0-3]\d|19[89]\d)\b/)) ??
    [...noDates.matchAll(/\b(20[0-3]\d|19[89]\d)\b/g)].map((m) => m[1]).find((y) => okYear(y));
  if (year) out.year = Number(year);
  const labelledExpiry = after(testText, /תוקף(?:\s*ה?רישיון)?|בתוקף\s*עד|תאריך\s*תפוגה|עד\s*תאריך/, DATE_RE);
  const testDates = allDates(testText);
  if (labelledExpiry) out.testExpiry = toIso(labelledExpiry);
  else if (testDates.length) out.testExpiry = testDates[testDates.length - 1];
  const insDates = allDates(insuranceText);
  const insFrom = after(insuranceText, /(?:בתוקף\s*)?מ(?:תאריך)?[־-]?|תחילת\s*(?:ה)?ביטוח|מיום/, DATE_RE);
  const insTo = after(insuranceText, /עד\s*(?:תאריך|יום)?|סיום\s*(?:ה)?ביטוח|תום\s*(?:ה)?ביטוח/, DATE_RE);
  if (insFrom) out.insuranceStart = toIso(insFrom);
  if (insTo) out.insuranceEnd = toIso(insTo);
  if (insDates.length >= 2) {
    out.insuranceStart ??= insDates[0];
    out.insuranceEnd ??= insDates[insDates.length - 1];
  }
  const insurer = INSURERS.find((n) => insuranceText.includes(n));
  if (insurer) out.insuranceCompany = insurer;
  const policy = insuranceText.match(/(?:פוליסה|policy)[^\d]{0,20}(\d[\d-]{5,14}\d)/i);
  if (policy) out.insurancePolicyNo = policy[1].replace(/-/g, "");
  const t = insuranceText;
  const comp = /מקיף/.test(t), third = /צד\s?ג|צד שלישי/.test(t), mand = /חובה/.test(t);
  if (comp || third || mand) out.insuranceType = [mand && "חובה", comp ? "מקיף" : third ? "צד ג׳" : null].filter(Boolean).join(" + ") || undefined;
  if (out.insuranceType === "חובה") out.insuranceType = "חובה בלבד";
  const age = t.match(/(?:מגיל|גיל(?:\s+(?:הנהג|נהג))?(?:\s+(?:הצעיר|המינימלי|מינימלי))?)[^\d]{0,12}(1[7-9]|[2-7]\d)/);
  if (age) out.driverMinAge = age[1];
  const who = /כל נהג/.test(t) ? "כל נהג" : /נהגים? נקוב/.test(t) ? "נהגים נקובים בפוליסה" : /בני (?:ה)?משפחה/.test(t) ? "בעל הרכב ובני משפחה" : undefined;
  const seniority = t.match(/ותק[^\d]{0,12}(\d{1,2})/);
  if (who || seniority) out.allowedDrivers = [who, seniority && `ותק ${seniority[1]} שנים ומעלה`].filter(Boolean).join(", ");
  const PHONE = /(\*\d{4}|1-?[78]00-?\d{3}-?\d{3}|0\d{1,2}-?\d{3}-?\d{4})/;
  out.claimsPhone = after(insuranceText, /תאונ(?:ה|ות)|תביעות|מוקד\s*תביעות/, PHONE);
  out.roadsidePhone = after(insuranceText, /גרירה|שירותי\s*דרך|דרך/, PHONE);
  out.insurancePhone = after(insuranceText, /שירות\s*לקוחות|מוקד\s*שירות|לבירורים/, PHONE);
  const rest = phones(insuranceText).filter((x) => ![out.claimsPhone, out.roadsidePhone, out.insurancePhone].includes(x));
  out.insurancePhone ??= rest.shift();
  out.roadsidePhone ??= rest.shift();
  out.claimsPhone ??= rest.shift();
  for (const k of Object.keys(out) as (keyof ExtractedFields)[]) if (out[k] == null) delete out[k];
  return out;
}

// ---------- Demo generator (no API key and nothing recognised) ----------

const DEMO_CARS: [string, string][] = [
  ["טויוטה", "קורולה"], ["יונדאי", "איוניק 5"], ["קיה", "ספורטאז'"], ["מאזדה", "CX-5"], ["סקודה", "אוקטביה"], ["סוזוקי", "סוויפט"],
];
const DEMO_INSURERS = ["הראל", "מגדל", "הפניקס", "כלל", "מנורה", "איילון"];

function addDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function demoFields(seedSource: string): ExtractedFields {
  const h = crypto.createHash("sha256").update(seedSource).digest();
  const [make, model] = DEMO_CARS[h[0] % DEMO_CARS.length];
  const plate = String(1000000 + ((h.readUInt32BE(1) % 9000000) | 0)).padStart(7, "0").slice(0, 7);
  const insurer = DEMO_INSURERS[h[5] % DEMO_INSURERS.length];
  return {
    plate,
    make,
    model,
    year: 2017 + (h[6] % 8),
    testExpiry: addDays(60 + (h[7] % 280)),
    insuranceCompany: insurer,
    insurancePolicyNo: String(h.readUInt32BE(8)).slice(0, 9),
    insuranceType: ["חובה + מקיף", "חובה + צד ג׳"][h[16] % 2],
    driverMinAge: ["17", "21", "24", "30"][h[17] % 4],
    allowedDrivers: ["כל נהג", "נהגים נקובים בפוליסה", "בעל הרכב ובני משפחה"][h[18] % 3],
    insuranceStart: addDays(-(h[12] % 200)),
    insuranceEnd: addDays(365 - (h[12] % 200)),
    insurancePhone: `03-555-${String(1000 + (h[13] % 9000))}`,
    roadsidePhone: `03-555-${String(1000 + (h[14] % 9000))}`,
    claimsPhone: `03-555-${String(1000 + (h[15] % 9000))}`,
  };
}

export async function extractFromDocuments(opts: {
  test?: File | null;
  insurance?: File | null;
  testText?: string;
  insuranceText?: string;
  skipAi?: boolean;
}): Promise<ExtractionResult> {
  const uploads: Upload[] = [];
  const locked: string[] = [];
  for (const [file, kind] of [[opts.test, "TEST"], [opts.insurance, "INSURANCE"]] as const) {
    if (!file) continue;
    // A password-protected PDF can't be read by anyone, and sending it makes Google reject the other document too.
    if (await isLockedPdf(file)) locked.push(kind === "TEST" ? "הטסט" : "הביטוח");
    else uploads.push({ file, kind });
  }
  const result = await extractUnlocked(uploads, opts);
  if (!locked.length) return result;
  const lockedNote = `קובץ ${locked.join(" ו")} נעול בסיסמה, ולכן לא נקרא. אפשר לצלם צילום מסך של המסמך ולהעלות אותו כתמונה.`;
  return { ...result, note: `${lockedNote} ${result.note ?? ""}`.trim() };
}

async function isLockedPdf(f: File) {
  if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return false;
  const buf = Buffer.from(await f.arrayBuffer());
  return buf.subarray(0, 4).toString() === "%PDF" && buf.includes("/Encrypt");
}

async function extractUnlocked(
  uploads: Upload[],
  opts: { test?: File | null; insurance?: File | null; testText?: string; insuranceText?: string; skipAi?: boolean },
): Promise<ExtractionResult> {

  if (process.env.ANTHROPIC_API_KEY && uploads.length && !opts.skipAi) {
    try {
      const fields = await extractWithClaude(uploads);
      return { fields, autoFields: keys(fields), source: "claude" };
    } catch (e) {
      console.error("Claude extraction failed, falling back:", e);
    }
  }

  let aiProblem = "";
  if (geminiKey() && uploads.length && !opts.skipAi) {
    try {
      const fields = await extractWithGemini(uploads);
      if (Object.keys(fields).length) return { fields, autoFields: keys(fields), source: "gemini" };
      aiProblem = "Gemini לא מצא פרטים במסמך.";
    } catch (e) {
      console.error("Gemini extraction failed, falling back:", e);
      aiProblem = problemText(e);
    }
  }

  // SVG / text-based documents carry their text directly; use it alongside any browser OCR text
  const embedded = async (f?: File | null) => {
    if (!f) return "";
    if (/svg|text/.test(f.type)) return (await f.text()).replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ");
    if (f.type === "application/pdf") {
      // Most insurance policies are digital PDFs with real text inside: read it directly.
      try {
        const { extractText, getDocumentProxy } = await import("unpdf");
        const pdf = await getDocumentProxy(new Uint8Array(await f.arrayBuffer()));
        const { text } = await extractText(pdf, { mergePages: true });
        return text;
      } catch (e) {
        console.warn("PDF text extraction failed", e);
      }
    }
    return "";
  };
  const parsed = parseOcrText(
    `${opts.testText || ""} ${await embedded(uploads.find((u) => u.kind === "TEST")?.file)}`,
    `${opts.insuranceText || ""} ${await embedded(uploads.find((u) => u.kind === "INSURANCE")?.file)}`,
  );
  const found = Object.keys(parsed).length;
  if (found >= 3) {
    return { fields: parsed, autoFields: keys(parsed), source: "ocr", aiProblem: aiProblem || undefined, note: "הפרטים זוהו מהטקסט שבמסמכים. כדאי לעבור עליהם רגע לפני השמירה." };
  }
  // Never invent details for real documents: show what was found and let the family fill in the rest.
  return {
    fields: parsed,
    autoFields: keys(parsed),
    source: "ocr",
    aiProblem: aiProblem || undefined,
    note:
      found === 0
        ? "לא הצלחנו לקרוא פרטים מהמסמכים (אולי התמונה מטושטשת או צולמה בזווית). אפשר למלא את השדות ידנית, או לצלם שוב באור טוב ומלמעלה."
        : "זוהו רק חלק מהפרטים. השלימו את השאר ידנית.",
  };
}

function keys(f: ExtractedFields) {
  return Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] != null) as (keyof ExtractedFields)[];
}
