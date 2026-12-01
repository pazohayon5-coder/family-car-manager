"use client";
import { ChevronDown, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type U = { id: string; name: string; role: string; household: string | null };

export function UserSwitcher({ users, activeId }: { users: U[]; activeId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="relative flex min-h-11 items-center gap-2 rounded-full bg-white/10 py-1 ps-2 pe-3 text-sm text-white ring-1 ring-white/20 transition hover:bg-white/15">
      <span className="grid size-8 place-items-center rounded-full bg-plate text-ink">
        <UserRound className="size-4" aria-hidden />
      </span>
      <span className="sr-only">משתמש פעיל</span>
      <select
        className="cursor-pointer appearance-none bg-transparent pe-5 font-medium outline-none [&>option]:text-ink"
        value={activeId}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            await fetch("/api/active-user", { method: "POST", body: JSON.stringify({ userId: e.target.value }) });
            router.refresh();
          })
        }
      >
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
            {u.role === "SUPER_ADMIN" ? " · מנהלת ראשית" : u.household && u.household !== u.name ? ` · ${u.household}` : ""}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-3 size-4 opacity-70" aria-hidden />
    </label>
  );
}
