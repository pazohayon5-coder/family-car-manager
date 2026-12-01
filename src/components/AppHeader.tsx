import Link from "next/link";
import { prisma } from "@/lib/db";
import { getActiveUser } from "@/lib/session";
import { UserSwitcher } from "./UserSwitcher";

export async function AppHeader({ children }: { children?: React.ReactNode }) {
  const [active, users] = await Promise.all([
    getActiveUser(),
    prisma.user.findMany({ include: { household: true }, orderBy: { createdAt: "asc" } }),
  ]);
  return (
    <header className="road text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-5 pb-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-10 rounded-xl ring-1 ring-white/20" />
          <span className="leading-tight">
            <span className="block font-display text-xl font-extrabold tracking-tight sm:text-2xl">הצי של דפנה</span>
            <span className="block text-xs text-white/65">כל רכבי המשפחה רשומים על שם דפנה כהן</span>
          </span>
        </Link>
        {active && (
          <UserSwitcher
            activeId={active.id}
            users={users.map((u) => ({ id: u.id, name: u.name, role: u.role, household: u.household?.name ?? null }))}
          />
        )}
      </div>
      {children}
    </header>
  );
}
