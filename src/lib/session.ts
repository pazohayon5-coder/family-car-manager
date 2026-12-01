import { cookies } from "next/headers";
import { prisma } from "./db";

export const ACTIVE_USER_COOKIE = "activeUserId";

/** The demo "logged-in" user, chosen with the switcher in the header. Defaults to Dafna. */
export async function getActiveUser() {
  const id = (await cookies()).get(ACTIVE_USER_COOKIE)?.value;
  const user = id ? await prisma.user.findUnique({ where: { id }, include: { household: true } }) : null;
  if (user) return user;
  return prisma.user.findFirst({ where: { role: "SUPER_ADMIN" }, include: { household: true } });
}

export function canSeeVehicle(
  user: { role: string; householdId: string | null } | null,
  vehicle: { householdId: string | null },
) {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN") return true;
  return !!vehicle.householdId && vehicle.householdId === user.householdId;
}
