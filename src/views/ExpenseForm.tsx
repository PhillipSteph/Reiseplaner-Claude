import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { Form } from "../components/Form";
import { Field, Input, inputClass } from "../components/ui";
import { CATEGORIES, type Category } from "../lib/categories";
import { centsToInput, parseEuro, toDateString } from "../lib/format";
import { useGroup } from "../lib/group";
import { useSubmit } from "../lib/useSubmit";

export function ExpenseForm({
  expense,
  onDone,
}: {
  expense?: Doc<"expenses">;
  onDone: () => void;
}) {
  const { members, memberId } = useGroup();
  const create = useMutation(api.expenses.create);
  const update = useMutation(api.expenses.update);
  const { run, pending, error } = useSubmit();

  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(
    expense ? centsToInput(expense.amountCents) : "",
  );
  const [date, setDate] = useState(expense?.date ?? toDateString(new Date()));
  const [category, setCategory] = useState<Category | "">(
    expense?.category ?? "",
  );
  const [paidBy, setPaidBy] = useState<Id<"members">>(
    expense?.paidBy ?? memberId,
  );
  const [participants, setParticipants] = useState(
    () =>
      new Set(
        expense?.participantIds ??
          members.filter((m) => !m.removed).map((m) => m._id),
      ),
  );

  // Removed members stay selectable only on expenses they are already part of.
  const choices = members.filter(
    (m) =>
      !m.removed ||
      m._id === expense?.paidBy ||
      expense?.participantIds.includes(m._id),
  );

  const toggle = (id: Id<"members">) => {
    const next = new Set(participants);
    if (!next.delete(id)) next.add(id);
    setParticipants(next);
  };

  const submit = async () => {
    const amountCents = parseEuro(amount);
    const ok = await run(
      async () => {
        const values = {
          memberId,
          title,
          // An invalid amount is rejected by the server with a message.
          amountCents: amountCents ?? 0,
          date,
          category: category || undefined,
          paidBy,
          participantIds: [...participants],
        };
        if (expense) await update({ ...values, expenseId: expense._id });
        else await create(values);
      },
      expense ? "Ausgabe gespeichert" : "Ausgabe hinzugefügt",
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
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Betrag (€)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="0,00"
          required
        />
        <Input
          label="Datum"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </div>
      <Field label="Kategorie (optional)">
        <select
          className={inputClass}
          value={category}
          onChange={(e) => setCategory(e.target.value as Category | "")}
        >
          <option value="">Keine</option>
          {Object.entries(CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Wer hat bezahlt?">
        <select
          className={inputClass}
          value={paidBy}
          onChange={(e) => setPaidBy(e.target.value as Id<"members">)}
        >
          {choices.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Beteiligte</legend>
        <div className="grid grid-cols-2 gap-x-3">
          {choices.map((m) => (
            <label key={m._id} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-teal-700"
                checked={participants.has(m._id)}
                onChange={() => toggle(m._id)}
              />
              {m.name}
            </label>
          ))}
        </div>
      </fieldset>
    </Form>
  );
}
