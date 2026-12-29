import { useMutation, useQuery } from "convex/react";
import { Pencil, Plus, Receipt } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { DeleteButton } from "../components/DeleteButton";
import { Modal } from "../components/Modal";
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Loading,
  Pane,
  PageHeader,
  Tabs,
} from "../components/ui";
import { CATEGORIES } from "../lib/categories";
import { formatCents, formatDate } from "../lib/format";
import { useGroup } from "../lib/group";
import { Balances } from "./Balances";
import { ExpenseForm } from "./ExpenseForm";

export function Expenses() {
  const { memberId, nameOf } = useGroup();
  const expenses = useQuery(api.expenses.list, { memberId });
  const remove = useMutation(api.expenses.remove);
  const [tab, setTab] = useState<"list" | "balances">("list");
  // `null` closes the form, "new" opens an empty one.
  const [editing, setEditing] = useState<Doc<"expenses"> | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="Ausgaben"
        action={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Ausgabe
          </Button>
        }
      />
      <Tabs
        tabs={[
          { id: "list", label: "Ausgaben" },
          { id: "balances", label: "Abrechnung" },
        ]}
        active={tab}
        onChange={setTab}
      />

      <Pane active={tab === "list"}>
        {expenses === undefined ? (
          <Loading />
        ) : expenses.length === 0 ? (
          <EmptyState icon={Receipt} title="Noch keine Ausgaben">
            Erfasse die erste gemeinsame Ausgabe.
          </EmptyState>
        ) : (
          expenses.map((expense) => (
            <Card key={expense._id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{expense.title}</p>
                  <p className="text-sm text-slate-500">
                    {formatDate(expense.date)}
                    {expense.category && ` · ${CATEGORIES[expense.category]}`}
                  </p>
                </div>
                <p className="text-lg font-bold whitespace-nowrap">
                  {formatCents(expense.amountCents)}
                </p>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <p className="text-sm">
                  <span className="font-medium">{nameOf(expense.paidBy)}</span>{" "}
                  hat bezahlt · für{" "}
                  {expense.shares
                    ? expense.shares
                        .map(
                          (s) =>
                            `${nameOf(s.memberId)} ${formatCents(s.cents)}`,
                        )
                        .join(", ")
                    : expense.participantIds.map(nameOf).join(", ")}
                </p>
                <div className="flex">
                  <IconButton
                    label="Ausgabe bearbeiten"
                    icon={Pencil}
                    onClick={() => setEditing(expense)}
                  />
                  <DeleteButton
                    label="Löschen"
                    question={`„${expense.title}“ wirklich löschen?`}
                    success="Ausgabe gelöscht"
                    onConfirm={() =>
                      remove({ memberId, expenseId: expense._id })
                    }
                  />
                </div>
              </div>
            </Card>
          ))
        )}
      </Pane>
      <Pane active={tab === "balances"}>
        <Balances />
      </Pane>

      {editing && (
        <Modal
          title={editing === "new" ? "Neue Ausgabe" : "Ausgabe bearbeiten"}
          onClose={() => setEditing(null)}
        >
          <ExpenseForm
            expense={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}
