import { useMutation, useQuery } from "convex/react";
import { CalendarDays, MapPin, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { DeleteButton } from "../components/DeleteButton";
import { Form } from "../components/Form";
import { Modal } from "../components/Modal";
import { TimeZoneSelect } from "../components/TimeZoneSelect";
import {
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  inputClass,
  Loading,
  PageHeader,
  Tabs,
} from "../components/ui";
import { onCardTap } from "../lib/cardTap";
import { formatEventDays, formatEventTime } from "../lib/format";
import { useGroup } from "../lib/group";
import { useKeepPrevious, useNow } from "../lib/hooks";
import { zoneCity } from "../lib/timeZones";
import { useSubmit } from "../lib/useSubmit";

function whenOf(event: Doc<"events">, zone: string | undefined) {
  return event.endsAt &&
    event.endsAt.slice(0, 10) !== event.startsAt.slice(0, 10)
    ? formatEventDays(event.startsAt, event.endsAt)
    : formatEventTime(event, zone);
}

export function Events() {
  const { group, memberId } = useGroup();
  const now = useNow();
  const events = useKeepPrevious(
    useQuery(api.events.list, { memberId, now: now.getTime() }),
  );
  const remove = useMutation(api.events.remove);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [editing, setEditing] = useState<Doc<"events"> | "new" | null>(null);
  const [shown, setShown] = useState<Doc<"events">["_id"] | null>(null);
  const shownEvent = events
    ? [...events.upcoming, ...events.past].find((e) => e._id === shown)
    : undefined;

  return (
    <>
      <PageHeader
        title="Events"
        action={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Event
          </Button>
        }
      />
      <Tabs
        tabs={[
          { id: "upcoming", label: "Zukünftige" },
          { id: "past", label: "Vergangene" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {!events ? (
        <Loading />
      ) : events[tab].length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={
            tab === "upcoming"
              ? "Keine anstehenden Events"
              : "Noch keine vergangenen Events"
          }
        />
      ) : (
        events[tab].map((event) => (
          <Card key={event._id} onClick={onCardTap(() => setShown(event._id))}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 break-words">
                <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
                  {whenOf(event, group.timeZone)}
                </p>
                <h2 className="text-lg font-semibold">{event.title}</h2>
                {event.location && (
                  <p className="flex items-center gap-1.5 text-sm text-slate-500">
                    <MapPin className="size-4 shrink-0" />
                    {event.location}
                  </p>
                )}
              </div>
              <div className="flex">
                <IconButton
                  label="Event bearbeiten"
                  icon={Pencil}
                  onClick={() => setEditing(event)}
                />
                <DeleteButton
                  label="Löschen"
                  question={`„${event.title}“ wirklich löschen?`}
                  success="Event gelöscht"
                  onConfirm={() => remove({ memberId, eventId: event._id })}
                />
              </div>
            </div>
            {event.description && (
              <p className="mt-2 line-clamp-3 text-sm break-words whitespace-pre-wrap">
                {event.description}
              </p>
            )}
          </Card>
        ))
      )}

      {shownEvent && (
        <Modal title={shownEvent.title} onClose={() => setShown(null)}>
          <div className="flex flex-col gap-4">
            <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
              {whenOf(shownEvent, group.timeZone)}
            </p>
            {shownEvent.location && (
              <p className="flex items-center gap-1.5 text-sm text-slate-500">
                <MapPin className="size-4 shrink-0" />
                {shownEvent.location}
              </p>
            )}
            {shownEvent.description && (
              <p className="text-sm break-words whitespace-pre-wrap">
                {shownEvent.description}
              </p>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                setShown(null);
                setEditing(shownEvent);
              }}
            >
              <Pencil className="size-4" />
              Bearbeiten
            </Button>
          </div>
        </Modal>
      )}
      {editing && (
        <Modal
          title={editing === "new" ? "Neues Event" : "Event bearbeiten"}
          onClose={() => setEditing(null)}
        >
          <EventForm
            event={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}

function EventForm({
  event,
  onDone,
}: {
  event?: Doc<"events">;
  onDone: () => void;
}) {
  const { group, memberId } = useGroup();
  const create = useMutation(api.events.create);
  const update = useMutation(api.events.update);
  const { run, pending, error } = useSubmit();
  const [title, setTitle] = useState(event?.title ?? "");
  const [startsAt, setStartsAt] = useState(event?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(event?.endsAt ?? "");
  // Empty means the trip's time zone.
  const [timeZone, setTimeZone] = useState(event?.timeZone ?? "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [description, setDescription] = useState(event?.description ?? "");

  const submit = async () => {
    const values = {
      memberId,
      title,
      // Some browsers append seconds.
      startsAt: startsAt.slice(0, 16),
      endsAt: endsAt.slice(0, 16) || undefined,
      timeZone: timeZone || undefined,
      location,
      description,
    };
    const ok = await run(
      () =>
        event ? update({ ...values, eventId: event._id }) : create(values),
      event ? "Event gespeichert" : "Event geplant",
    );
    if (ok) onDone();
  };

  return (
    <Form
      submitLabel="Speichern"
      pending={pending}
      error={error}
      onSubmit={() => void submit()}
    >
      <Input
        label="Titel"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={100}
        required
      />
      <Input
        label="Datum & Uhrzeit (Ortszeit)"
        type="datetime-local"
        value={startsAt}
        onChange={(e) => setStartsAt(e.target.value)}
        required
      />
      <Input
        label="Ende (optional)"
        type="datetime-local"
        value={endsAt}
        min={startsAt}
        onChange={(e) => setEndsAt(e.target.value)}
      />
      <TimeZoneSelect
        label="Zeitzone (optional)"
        value={timeZone}
        onChange={setTimeZone}
        emptyLabel={
          group.timeZone
            ? `Wie die Reise (${zoneCity(group.timeZone)})`
            : "Wie die Reise"
        }
      />
      <Input
        label="Ort"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        maxLength={200}
      />
      <Field label="Beschreibung">
        <textarea
          className={inputClass}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
        />
      </Field>
    </Form>
  );
}
