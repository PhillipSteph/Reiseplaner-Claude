import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { splitCents } from "../../convex/model/balances";
import { Form } from "../components/Form";
import { Field, Input, inputClass, Tabs } from "../components/ui";
import { CATEGORIES, type Category } from "../lib/categories";
import {
  centsToInput,
  formatCents,
  parseEuro,
  toDateString,
} from "../lib/format";
import { useGroup } from "../lib/group";
import { useSubmit } from "../lib/useSubmit";

type Split = "equal" | "custom";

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
  const [split, setSplit] = useState<Split>(
    expense?.shares ? "custom" : "equal",
  );
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        (expense?.shares ?? []).map((s) => [s.memberId, centsToInput(s.cents)]),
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

  // Switching to individual amounts starts from the equal split.
  const changeSplit = (next: Split) => {
    const total = parseEuro(amount);
    if (next === "custom" && split === "equal" && total && participants.size) {
      const shares = splitCents(total, [...participants], "");
      setCustomAmounts(
        Object.fromEntries(
          [...shares].map(([id, cents]) => [id, centsToInput(cents)]),
        ),
      );
    }
    setSplit(next);
  };

  const selected = choices.filter((m) => participants.has(m._id));
  const total = parseEuro(amount) ?? 0;
  const parsed = selected.map((m) => parseEuro(customAmounts[m._id] ?? ""));
  const sum = parsed.reduce<number>((acc, cents) => acc + (cents ?? 0), 0);
  const matches = sum === total;

  const submit = async () => {
    const amountCents = parseEuro(amount);
    const ok = await run(
      async () => {
        let shares;
        if (split === "custom") {
          if (parsed.some((cents) => cents === null)) {
            throw new ConvexError(
              "Bitte gib für jede beteiligte Person einen gültigen Betrag ein.",
            );
          }
          shares = selected.map((m, i) => ({
            memberId: m._id,
            cents: parsed[i]!,
          }));
        }
        const values = {
          memberId,
          title,
          // An invalid amount is rejected by the server with a message.
          amountCents: amountCents ?? 0,
          date,
          category: category || undefined,
          paidBy,
          participantIds: [...participants],
          shares,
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
      <Tabs<Split>
        tabs={[
          { id: "equal", label: "Gleichmäßig" },
          { id: "custom", label: "Individuell" },
        ]}
        active={split}
        onChange={changeSplit}
      />
      {split === "custom" && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium">Anteile</legend>
          {selected.map((m) => (
            <Input
              key={m._id}
              label={m.name}
              inputMode="decimal"
              placeholder="0,00"
              value={customAmounts[m._id] ?? ""}
              onChange={(e) =>
                setCustomAmounts({
                  ...customAmounts,
                  [m._id]: e.target.value,
                })
              }
            />
          ))}
          <p
            className={`text-sm ${matches ? "text-slate-500" : "font-semibold text-red-600"}`}
          >
            Summe {formatCents(sum)} von {formatCents(total)}
          </p>
        </fieldset>
      )}
    </Form>
  );
}
