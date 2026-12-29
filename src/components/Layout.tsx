import { useConvexConnectionState } from "convex/react";
import {
  CalendarDays,
  House,
  NotebookPen,
  Plane,
  Receipt,
  Users,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Id } from "../../convex/_generated/dataModel";
import { storageUrl } from "../lib/appearance";
import type { Page } from "../lib/pages";
import { inputClass } from "./ui";

const NAV: Record<Page, { label: string; icon: LucideIcon }> = {
  dashboard: { label: "Übersicht", icon: House },
  expenses: { label: "Ausgaben", icon: Receipt },
  events: { label: "Events", icon: CalendarDays },
  notes: { label: "Notizen", icon: NotebookPen },
  settings: { label: "Gruppe", icon: Users },
};

export function Layout({
  page,
  go,
  groups,
  activeId,
  onSwitch,
  backgroundImage,
  children,
}: {
  page: Page;
  go: (page: Page) => void;
  groups: { memberId: string; label: string }[];
  activeId: string;
  onSwitch: (memberId: string) => void;
  backgroundImage: Id<"_storage"> | null;
  children: ReactNode;
}) {
  const connection = useConvexConnectionState();
  const offline =
    connection.hasEverConnected && !connection.isWebSocketConnected;

  const switcher = (
    <select
      aria-label="Reisegruppe wechseln"
      className={`${inputClass} font-semibold`}
      value={activeId}
      onChange={(e) => onSwitch(e.target.value)}
    >
      {groups.map((g) => (
        <option key={g.memberId} value={g.memberId}>
          {g.label}
        </option>
      ))}
    </select>
  );

  const links = (className: string) =>
    Object.entries(NAV).map(([id, { label, icon: Icon }]) => (
      <a
        key={id}
        href={`#${id}`}
        aria-current={page === id ? "page" : undefined}
        onClick={(e) => {
          e.preventDefault();
          go(id as Page);
        }}
        className={`${className} ${
          page === id
            ? "text-teal-700 md:bg-teal-50 dark:text-teal-400 dark:md:bg-teal-950"
            : "text-slate-500"
        }`}
      >
        <Icon className="size-5" />
        {label}
      </a>
    ));

  return (
    <div className="min-h-dvh md:flex">
      {backgroundImage && (
        <div
          aria-hidden
          className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url("${storageUrl(backgroundImage)}")` }}
        >
          <div className="absolute inset-0 bg-slate-100/75 dark:bg-slate-950/80" />
        </div>
      )}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-4 border-r border-slate-200 bg-white p-4 md:flex dark:border-slate-800 dark:bg-slate-900">
        <p className="flex items-center gap-2 text-xl font-bold">
          <Plane className="size-6 text-teal-700 dark:text-teal-400" />
          Reiseplaner
        </p>
        {switcher}
        <nav className="flex flex-col gap-1">
          {links(
            "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold",
          )}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Keeps the content below the fixed header. Same height as the header. */}
        <div
          aria-hidden
          className="h-[calc(max(0.5rem,env(safe-area-inset-top))+53px)] md:hidden"
        />
        <header className="fixed inset-x-0 top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <Plane className="size-6 shrink-0 text-teal-700 dark:text-teal-400" />
          {switcher}
        </header>
        {offline && (
          <p
            role="status"
            className="flex items-center justify-center gap-2 bg-amber-200 p-2 text-sm text-amber-950"
          >
            <WifiOff className="size-4" />
            Keine Verbindung. Änderungen werden noch nicht gespeichert.
          </p>
        )}
        <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4 pb-28 md:p-8">
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-slate-800 dark:bg-slate-900">
        {links(
          "flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium",
        )}
      </nav>
    </div>
  );
}
