import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { NewVehicleWizard } from "@/components/NewVehicleWizard";
import { prisma } from "@/lib/db";
import { getActiveUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NewVehiclePage() {
  const [households, user] = await Promise.all([
    prisma.household.findMany({ include: { users: true }, orderBy: { createdAt: "asc" } }),
    getActiveUser(),
  ]);
  return (
    <>
      <AppHeader>
        <div className="mx-auto max-w-3xl px-4 pb-6 sm:px-6">
          <Link href="/" className="mb-2 inline-flex min-h-10 items-center gap-1 text-sm text-white/75 hover:text-white">
            <ArrowRight className="size-4" /> ביטול
          </Link>
          <h1 className="font-display text-3xl font-extrabold">רכב חדש</h1>
          <p className="text-white/75">בוחרים מי נוהג ומצלמים טסט וביטוח. את כל השאר האפליקציה ממלאת לבד.</p>
        </div>
      </AppHeader>
      <main className="mx-auto max-w-3xl px-4 pt-5 pb-16 sm:px-6">
        <NewVehicleWizard
          households={households.map((h) => ({ id: h.id, name: h.name, fullName: h.fullName, color: h.color, members: h.users.map((u) => u.name) }))}
          defaultHousehold={user?.role === "SUPER_ADMIN" ? undefined : user?.householdId ?? undefined}
        />
      </main>
    </>
  );
}
