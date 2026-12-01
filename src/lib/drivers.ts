type HH = { name: string; fullName: string; color: string; users?: { name: string }[] } | null;

export function driversLabel(v: { customDrivers: string | null; household: HH }) {
  if (v.household) return v.household.fullName;
  return v.customDrivers || "לא שויך";
}

export function householdColor(v: { household: HH }) {
  return v.household?.color ?? "#8a92a3";
}
