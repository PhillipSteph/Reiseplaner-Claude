import { useMutation, useQuery } from "convex/react";
import { Check, NotebookPen, Pencil, Plus, X } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { DeleteButton } from "../components/DeleteButton";
import { Form } from "../components/Form";
import { Modal } from "../components/Modal";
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
} from "../components/ui";
import { onCardTap } from "../lib/cardTap";
import { errorMessage } from "../lib/errors";
import { useGroup } from "../lib/group";
import { useToast } from "../lib/toast";
import { useSubmit } from "../lib/useSubmit";

/** Accepts plain lines as well as Markdown checklist lines. */
const toItems = (text: string) =>
  text
    .split("\n")
    .map((line) => line.replace(/^\s*[-*]\s*(\[[ xX]?\]\s*)?/, "").trim())
    .filter(Boolean);

export function Notes() {
  const { memberId } = useGroup();
  const notes = useQuery(api.notes.list, { memberId });
  const [editing, setEditing] = useState<Doc<"notes"> | "new" | null>(null);
  const [shown, setShown] = useState<Doc<"notes">["_id"] | null>(null);
  const shownNote = notes?.find((note) => note._id === shown);

  return (
    <>
      <PageHeader
        title="Notizen"
        action={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Notiz
          </Button>
        }
      />
      {notes === undefined ? (
        <Loading />
      ) : notes.length === 0 ? (
        <EmptyState icon={NotebookPen} title="Noch keine Notizen">
          Zum Beispiel eine Packliste, Buchungsinfos oder Restaurants.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {notes.map((note) => (
            <NoteCard
              key={note._id}
              note={note}
              onOpen={() => setShown(note._id)}
              onEdit={() => setEditing(note)}
            />
          ))}
        </div>
      )}
      {shownNote && (
        <Modal title={shownNote.title} onClose={() => setShown(null)}>
          <NoteDetail
            note={shownNote}
            onEdit={() => {
              setShown(null);
              setEditing(shownNote);
            }}
          />
        </Modal>
      )}
      {editing && (
        <Modal
          title={editing === "new" ? "Neue Notiz" : "Notiz bearbeiten"}
          onClose={() => setEditing(null)}
        >
          <NoteForm
            note={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}

function NoteCard({
  note,
  onOpen,
  onEdit,
}: {
  note: Doc<"notes">;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const { memberId } = useGroup();
  const toast = useToast();
  const remove = useMutation(api.notes.remove);
  const addItem = useMutation(api.notes.addItem);
  const [newItem, setNewItem] = useState("");
  const done = note.items.filter((i) => i.done).length;
  const ids = { memberId, noteId: note._id };

  const add = async () => {
    const text = newItem.trim();
    if (!text) return;
    setNewItem("");
    try {
      await addItem({ ...ids, text });
    } catch (error) {
      setNewItem(text);
      toast(errorMessage(error), "error");
    }
  };

  return (
    <Card className="flex flex-col gap-2" onClick={onCardTap(onOpen)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 break-words">
          <h2 className="text-lg font-semibold">{note.title}</h2>
          {note.items.length > 0 && (
            <p className="text-xs text-slate-500">
              {done} von {note.items.length} erledigt
            </p>
          )}
        </div>
        <div className="flex">
          <IconButton label="Notiz bearbeiten" icon={Pencil} onClick={onEdit} />
          <DeleteButton
            label="Löschen"
            question={`Notiz „${note.title}“ wirklich löschen?`}
            success="Notiz gelöscht"
            onConfirm={() => remove(ids)}
          />
        </div>
      </div>
      {note.content && (
        <p className="line-clamp-3 text-sm break-words whitespace-pre-wrap">
          {note.content}
        </p>
      )}
      <ul>
        {note.items.slice(0, 3).map((item) => (
          <ChecklistItem key={item.id} note={note} item={item} />
        ))}
        {note.items.length > 3 && (
          <li className="text-sm font-semibold text-slate-500">…</li>
        )}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <input
          className={inputClass}
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Punkt hinzufügen"
          aria-label="Neuer Listenpunkt"
          maxLength={300}
        />
        <Button type="submit" variant="secondary" aria-label="Hinzufügen">
          <Plus className="size-4" />
        </Button>
      </form>
    </Card>
  );
}

function NoteDetail({
  note,
  onEdit,
}: {
  note: Doc<"notes">;
  onEdit: () => void;
}) {
  const done = note.items.filter((i) => i.done).length;
  return (
    <div className="flex flex-col gap-4">
      {note.content && (
        <p className="text-sm break-words whitespace-pre-wrap">
          {note.content}
        </p>
      )}
      {note.items.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-slate-500">
            {done} von {note.items.length} erledigt
          </p>
          <ul>
            {note.items.map((item) => (
              <ChecklistItem key={item.id} note={note} item={item} />
            ))}
          </ul>
        </div>
      )}
      <Button variant="secondary" onClick={onEdit}>
        <Pencil className="size-4" />
        Bearbeiten
      </Button>
    </div>
  );
}

function ChecklistItem({
  note,
  item,
}: {
  note: Doc<"notes">;
  item: Doc<"notes">["items"][number];
}) {
  const { memberId } = useGroup();
  const toast = useToast();
  const setDone = useMutation(api.notes.setItemDone);
  const updateItem = useMutation(api.notes.updateItem);
  const removeItem = useMutation(api.notes.removeItem);
  // `null` while not editing.
  const [draft, setDraft] = useState<string | null>(null);
  const ids = { memberId, noteId: note._id, itemId: item.id };

  const report = (error: unknown) => toast(errorMessage(error), "error");

  const save = () => {
    if (draft === null) return;
    updateItem({ ...ids, text: draft }).then(() => setDraft(null), report);
  };

  if (draft !== null) {
    return (
      <li>
        <form
          className="flex items-center gap-1 py-1"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            className={inputClass}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Listenpunkt"
            maxLength={300}
            autoFocus
          />
          <IconButton label="Speichern" icon={Check} onClick={save} />
          <IconButton
            label="Abbrechen"
            icon={X}
            onClick={() => setDraft(null)}
          />
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-1">
      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-teal-700"
          checked={item.done}
          onChange={(e) => {
            setDone({ ...ids, done: e.target.checked }).catch(report);
          }}
        />
        <span
          className={`break-words ${item.done ? "text-slate-400 line-through" : ""}`}
        >
          {item.text}
        </span>
      </label>
      <IconButton
        label="Punkt bearbeiten"
        icon={Pencil}
        onClick={() => setDraft(item.text)}
      />
      <IconButton
        label="Punkt löschen"
        icon={X}
        onClick={() => {
          removeItem(ids).catch(report);
        }}
      />
    </li>
  );
}

function NoteForm({
  note,
  onDone,
}: {
  note?: Doc<"notes">;
  onDone: () => void;
}) {
  const { memberId } = useGroup();
  const create = useMutation(api.notes.create);
  const update = useMutation(api.notes.update);
  const { run, pending, error } = useSubmit();
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [list, setList] = useState("");

  const submit = async () => {
    const ok = await run(
      () =>
        note
          ? update({ memberId, noteId: note._id, title, content })
          : create({ memberId, title, content, items: toItems(list) }),
      note ? "Notiz gespeichert" : "Notiz erstellt",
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
        placeholder="z. B. Packliste"
        maxLength={100}
        required
      />
      <Field label="Text (optional)">
        <textarea
          className={inputClass}
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={10_000}
        />
      </Field>
      {!note && (
        <Field label="Checkliste (optional, ein Punkt pro Zeile)">
          <textarea
            className={inputClass}
            rows={4}
            value={list}
            onChange={(e) => setList(e.target.value)}
            placeholder={"Reisepass\nLadekabel"}
          />
        </Field>
      )}
    </Form>
  );
}
