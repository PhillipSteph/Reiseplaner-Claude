import { useMutation, useQuery } from "convex/react";
import { ArrowRight, PartyPopper, Undo2 } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { DeleteButton } from "../components/DeleteButton";
import { Form } from "../components/Form";
import { Modal } from "../components/Modal";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  inputClass,
  Loading,
} from "../components/ui";
import {
  centsToInput,
  formatCents,
  formatDate,
  parseEuro,
  toDateString,
} from "../lib/format";
import { useGroup } from "../lib/group";
import { useSubmit } from "../lib/useSubmit";

type Repayment = {
  fromId: Id<"members">;
  toId: Id<"members">;
  amountCents?: number;
};

export function Balances() {
  const { memberId, nameOf } = useGroup();
  const balances = useQuery(api.balances.get, { memberId });
  const settlements = useQuery(api.settlements.list, { memberId });
  const removeSettlement = useMutation(api.settlements.remove);
  const [draft, setDraft] = useState<Repayment | null>(null);

  if (!balances || !settlements) return <Loading />;

  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Salden</h2>
        <Card className="divide-y divide-slate-200 py-1 dark:divide-slate-800">
          {balances.people.map((p) => (
            <div
              key={p.memberId}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium">
                  {p.name}
                  {p.removed && " (entfernt)"}
                </p>
                <p className="text-xs text-slate-500">
                  bezahlt {formatCents(p.paidCents)} · Anteil{" "}
                  {formatCents(p.shareCents)}
                </p>
              </div>
              <p
                className={`font-bold ${
                  p.netCents > 0
                    ? "text-emerald-600"
                    : p.netCents < 0
                      ? "text-red-600"
                      : "text-slate-500"
                }`}
              >
                {p.netCents > 0 && "+"}
                {formatCents(p.netCents)}
              </p>
            </div>
          ))}
        </Card>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Wer schuldet wem?</h2>
        {balances.transfers.length === 0 && (
          <EmptyState icon={PartyPopper} title="Alles ausgeglichen" />
        )}
        {balances.transfers.map((t) => (
          <Card
            key={`${t.fromId}-${t.toId}`}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="flex items-center gap-2 font-medium">
                {nameOf(t.fromId)}
                <ArrowRight className="size-4" aria-label="an" />
                {nameOf(t.toId)}
              </p>
              <p className="text-lg font-bold">{formatCents(t.amountCents)}</p>
            </div>
            <Button variant="secondary" onClick={() => setDraft(t)}>
              Als bezahlt markieren
            </Button>
          </Card>
        ))}
        <Button
          variant="secondary"
          onClick={() => {
            const other = balances.people.find((p) => p.memberId !== memberId);
            setDraft({ fromId: memberId, toId: other?.memberId ?? memberId });
          }}
          disabled={balances.people.length < 2}
        >
          Andere Rückzahlung erfassen
        </Button>
      </section>

      {settlements.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Erfasste Rückzahlungen</h2>
          <Card className="divide-y divide-slate-200 py-1 dark:divide-slate-800">
            {settlements.map((s) => (
              <div key={s._id} className="flex items-center gap-3 py-2">
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {nameOf(s.fromId)} an {nameOf(s.toId)}
                  </p>
                  <p className="text-xs text-slate-500">{formatDate(s.date)}</p>
                </div>
                <p className="font-semibold">{formatCents(s.amountCents)}</p>
                <DeleteButton
                  label="Rückgängig"
                  icon={Undo2}
                  question="Diese Rückzahlung löschen? Der Betrag ist danach wieder offen."
                  success="Rückzahlung gelöscht"
                  onConfirm={() =>
                    removeSettlement({ memberId, settlementId: s._id })
                  }
                />
              </div>
            ))}
          </Card>
        </section>
      )}

      {draft && (
        <Modal title="Rückzahlung erfassen" onClose={() => setDraft(null)}>
          <RepaymentForm initial={draft} onDone={() => setDraft(null)} />
        </Modal>
      )}
    </>
  );
}

function RepaymentForm({
  initial,
  onDone,
}: {
  initial: Repayment;
  onDone: () => void;
}) {
  const { members, memberId } = useGroup();
  const create = useMutation(api.settlements.create);
  const { run, pending, error } = useSubmit();
  const [fromId, setFromId] = useState(initial.fromId);
  const [toId, setToId] = useState(initial.toId);
  const [amount, setAmount] = useState(
    initial.amountCents ? centsToInput(initial.amountCents) : "",
  );
  const [date, setDate] = useState(() => toDateString(new Date()));

  const select = (
    label: string,
    value: Id<"members">,
    onChange: (id: Id<"members">) => void,
  ) => (
    <Field label={label}>
      <select
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value as Id<"members">)}
      >
        {members.map((m) => (
          <option key={m._id} value={m._id}>
            {m.name}
            {m.removed && " (entfernt)"}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <Form
      submitLabel="Rückzahlung speichern"
      pending={pending}
      error={error}
      onSubmit={() =>
        void run(
          () =>
            create({
              memberId,
              fromId,
              toId,
              amountCents: parseEuro(amount) ?? 0,
              date,
            }),
          "Rückzahlung erfasst",
        ).then((ok) => {
          if (ok) onDone();
        })
      }
    >
      {select("Wer zahlt?", fromId, setFromId)}
      {select("An wen?", toId, setToId)}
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
    </Form>
  );
}
