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

export function parseOcrText(testText: string, insuranceText: string): ExtractedFields {
  const out: ExtractedFields = {};
  const plate = (testText + " " + insuranceText).match(/\b(\d{2,3})[- ]?(\d{2,3})[- ]?(\d{2,3})\b/);
  if (plate) {
    const d = digitsOnly(plate[0]);
    if (d.length === 7 || d.length === 8) out.plate = d;
  }
  const make = MAKES.find(([, re]) => re.test(testText + insuranceText));
  if (make) out.make = make[0];
  const model = testText.match(/דגם\s+([^\s\d][^\s]*)/);
  if (model) out.model = model[1];
  const year = testText.match(/\b(20[0-3]\d|19[89]\d)\b/);
  if (year) out.year = Number(year[1]);
  const testDates = allDates(testText);
  if (testDates.length) out.testExpiry = testDates[testDates.length - 1];
  const insDates = allDates(insuranceText);
  if (insDates.length >= 2) {
    out.insuranceStart = insDates[0];
    out.insuranceEnd = insDates[insDates.length - 1];
  }
  const insurer = INSURERS.find((n) => insuranceText.includes(n));
  if (insurer) out.insuranceCompany = insurer;
  const policy = insuranceText.match(/(?:פוליסה|policy)[^\d]{0,15}(\d{6,12})/i);
  if (policy) out.insurancePolicyNo = policy[1];
  const t = insuranceText;
  const comp = /מקיף/.test(t), third = /צד\s?ג|צד שלישי/.test(t), mand = /חובה/.test(t);
  if (comp || third || mand) out.insuranceType = [mand && "חובה", comp ? "מקיף" : third ? "צד ג׳" : null].filter(Boolean).join(" + ") || undefined;
  if (out.insuranceType === "חובה") out.insuranceType = "חובה בלבד";
  const age = t.match(/(?:מגיל|גיל(?:\s+(?:הנהג|נהג))?(?:\s+(?:הצעיר|המינימלי|מינימלי))?)[^\d]{0,12}(1[7-9]|[2-7]\d)/);
  if (age) out.driverMinAge = age[1];
  const who = /כל נהג/.test(t) ? "כל נהג" : /נהגים? נקוב/.test(t) ? "נהגים נקובים בפוליסה" : /בני (?:ה)?משפחה/.test(t) ? "בעל הרכב ובני משפחה" : undefined;
  const seniority = t.match(/ותק[^\d]{0,12}(\d{1,2})/);
  if (who || seniority) out.allowedDrivers = [who, seniority && `ותק ${seniority[1]} שנים ומעלה`].filter(Boolean).join(", ");
  const ph = phones(insuranceText);
  if (ph[0]) out.insurancePhone = ph[0];
  if (ph[1]) out.roadsidePhone = ph[1];
  if (ph[2]) out.claimsPhone = ph[2];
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
}): Promise<ExtractionResult> {
  const uploads: Upload[] = [];
  if (opts.test) uploads.push({ file: opts.test, kind: "TEST" });
  if (opts.insurance) uploads.push({ file: opts.insurance, kind: "INSURANCE" });

  if (process.env.ANTHROPIC_API_KEY && uploads.length) {
    try {
      const fields = await extractWithClaude(uploads);
      return { fields, autoFields: keys(fields), source: "claude" };
    } catch (e) {
      console.error("Claude extraction failed, falling back:", e);
    }
  }

  // SVG / text-based documents carry their text directly; use it alongside any browser OCR text
  const embedded = async (f?: File | null) =>
    f && /svg|text/.test(f.type) ? (await f.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") : "";
  const parsed = parseOcrText(
    `${opts.testText || ""} ${await embedded(opts.test)}`,
    `${opts.insuranceText || ""} ${await embedded(opts.insurance)}`,
  );
  if (Object.keys(parsed).length >= 3) {
    return { fields: parsed, autoFields: keys(parsed), source: "ocr", note: "הפרטים זוהו מהטקסט שבמסמכים. כדאי לעבור עליהם רגע לפני השמירה." };
  }

  const seed = uploads.map((u) => `${u.file.name}:${u.file.size}`).join("|") || String(Date.now());
  const fields = { ...demoFields(seed), ...parsed };
  return {
    fields,
    autoFields: keys(fields),
    source: "demo",
    note: "מצב הדגמה: לא הוגדר מפתח API ולא זוהה טקסט במסמכים, לכן נוצרו פרטים לדוגמה. אפשר לערוך כל שדה.",
  };
}

function keys(f: ExtractedFields) {
  return Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] != null) as (keyof ExtractedFields)[];
}
