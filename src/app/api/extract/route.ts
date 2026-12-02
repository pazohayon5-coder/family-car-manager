import { checkGemini, extractFromDocuments } from "@/lib/extract";

export const maxDuration = 60;

export async function POST(req: Request) {
  const form = await req.formData();
  const test = form.get("test");
  const insurance = form.get("insurance");
  const result = await extractFromDocuments({
    test: test instanceof File && test.size ? test : null,
    insurance: insurance instanceof File && insurance.size ? insurance : null,
    testText: String(form.get("testText") || ""),
    insuranceText: String(form.get("insuranceText") || ""),
    skipAi: form.get("skipAi") === "1",
  });
  return Response.json(result);
}

export async function GET(req: Request) {
  if (new URL(req.url).searchParams.has("check")) return Response.json(await checkGemini());
  return Response.json({ vision: !!(process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY?.trim()) });
}
