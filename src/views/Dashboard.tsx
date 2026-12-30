import { useQuery } from "convex/react";
import { ArrowRight, CalendarDays, MapPin, PlaneTakeoff } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { DEFAULT_TIME_ZONE, wallTime } from "../../convex/model/time";
import { Card, Loading, PageHeader } from "../components/ui";
import { storageUrl } from "../lib/appearance";
import {
  daysBetween,
  formatCents,
  formatDate,
  formatEventDays,
  formatEventTime,
} from "../lib/format";
import { useGroup } from "../lib/group";
import { useKeepPrevious, useNow } from "../lib/hooks";
import type { Page } from "../lib/pages";

function countdown(today: string, start: string, end: string) {
  if (today > end) return "Reise beendet";
  if (today >= start) {
    return `Tag ${daysBetween(start, today) + 1} von ${daysBetween(start, end) + 1}`;
  }
  const days = daysBetween(today, start);
  return `Noch ${days} ${days === 1 ? "Tag" : "Tage"} bis zur Reise`;
}

export function Dashboard({ go }: { go: (page: Page) => void }) {
  const { group, me, memberId, nameOf } = useGroup();
  const now = useNow();
  const balances = useQuery(api.balances.get, { memberId });
  const events = useKeepPrevious(
    useQuery(api.events.list, { memberId, now: now.getTime() }),
  );

  if (!balances || !events) return <Loading />;

  const net = balances.myNetCents;
  const mine = balances.transfers.filter(
    (t) => t.fromId === memberId || t.toId === memberId,
  );
  const next = events.upcoming[0];
  const total = events.upcoming.length + events.past.length;
  // The trip's days count in the destination's time zone.
  const zone = group.timeZone ?? DEFAULT_TIME_ZONE;
  const today = wallTime(now.getTime(), zone).slice(0, 10);

  return (
    <>
      <PageHeader title={`Hallo ${me.name}`} />

      <Card className="relative overflow-hidden bg-linear-to-br from-teal-700 to-sky-700 text-white dark:bg-transparent">
        {group.backgroundImage && (
          <>
            <div
              aria-hidden
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url("${storageUrl(group.backgroundImage)}")`,
              }}
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-linear-to-br from-teal-700/80 to-sky-700/80"
            />
          </>
        )}
        <div className="relative">
          <p className="flex items-center gap-2 text-sm opacity-90">
            <PlaneTakeoff className="size-4" />
            {group.destination}
          </p>
          <p className="mt-2 text-2xl font-bold">
            {countdown(today, group.startDate, group.endDate)}
          </p>
          <p className="mt-1 text-sm opacity-90">
            {formatDate(group.startDate)} – {formatDate(group.endDate)}
          </p>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-2">
          <p className="text-sm text-slate-500">Dein Saldo</p>
          <p
            className={`text-4xl font-bold ${
              net > 0 ? "text-emerald-600" : net < 0 ? "text-red-600" : ""
            }`}
          >
            {net > 0 && "+"}
            {formatCents(net)}
          </p>
          <p className="text-sm">
            {net > 0
              ? "Du bekommst Geld zurück."
              : net < 0
                ? "Du hast noch Schulden."
                : "Alles ausgeglichen."}
          </p>
          <ul className="text-sm text-slate-600 dark:text-slate-400">
            {mine.map((t) => (
              <li key={`${t.fromId}-${t.toId}`}>
                {t.fromId === memberId
                  ? `Du zahlst ${formatCents(t.amountCents)} an ${nameOf(t.toId)}`
                  : `${nameOf(t.fromId)} zahlt dir ${formatCents(t.amountCents)}`}
              </li>
            ))}
          </ul>
          <LinkButton onClick={() => go("expenses")}>
            Zu den Ausgaben
          </LinkButton>
          <p className="text-xs text-slate-500">
            Gruppenausgaben gesamt: {formatCents(balances.totalCents)}
          </p>
        </Card>

        <Card className="flex flex-col gap-2">
          <p className="text-sm text-slate-500">Events</p>
          <p className="text-4xl font-bold">{events.upcoming.length}</p>
          <p className="text-sm">bevorstehend, {total} insgesamt geplant</p>
          {next ? (
            <div className="rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">
              <p className="font-semibold">{next.title}</p>
              <p className="flex items-center gap-1.5">
                <CalendarDays className="size-4 shrink-0" />
                {next.endsAt &&
                next.endsAt.slice(0, 10) !== next.startsAt.slice(0, 10)
                  ? formatEventDays(next.startsAt, next.endsAt)
                  : formatEventTime(next, group.timeZone)}
              </p>
              {next.location && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="size-4 shrink-0" />
                  {next.location}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Kein Event steht an.</p>
          )}
          <LinkButton onClick={() => go("events")}>Zu den Events</LinkButton>
        </Card>
      </div>
    </>
  );
}

function LinkButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-10 cursor-pointer items-center gap-1 self-start text-sm font-semibold text-teal-700 dark:text-teal-400"
    >
      {children}
      <ArrowRight className="size-4" />
    </button>
  );
}
