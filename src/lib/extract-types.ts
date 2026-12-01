export type ExtractedFields = {
  plate?: string;
  make?: string;
  model?: string;
  year?: number;
  testExpiry?: string; // yyyy-mm-dd
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  insuranceType?: string;
  driverMinAge?: string;
  allowedDrivers?: string;
  insuranceStart?: string;
  insuranceEnd?: string;
  insurancePhone?: string;
  roadsidePhone?: string;
  claimsPhone?: string;
};

export type ExtractionSource = "claude" | "gemini" | "ocr" | "demo";

export type ExtractionResult = {
  fields: ExtractedFields;
  autoFields: (keyof ExtractedFields)[];
  source: ExtractionSource;
  note?: string;
};

export const FIELD_LABELS: Record<keyof ExtractedFields, string> = {
  plate: "מספר רכב",
  make: "יצרן",
  model: "דגם",
  year: "שנת ייצור",
  testExpiry: "תוקף טסט",
  insuranceCompany: "חברת ביטוח",
  insurancePolicyNo: "מספר פוליסה",
  insuranceType: "סוג ביטוח",
  driverMinAge: "גיל נהג מינימלי",
  allowedDrivers: "מי רשאי לנהוג",
  insuranceStart: "ביטוח בתוקף מ־",
  insuranceEnd: "ביטוח בתוקף עד",
  insurancePhone: "שירות לקוחות",
  roadsidePhone: "גרירה ושירותי דרך",
  claimsPhone: "מוקד תאונות ותביעות",
};
