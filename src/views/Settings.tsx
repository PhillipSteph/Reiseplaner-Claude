import { useMutation } from "convex/react";
import { Copy, LogOut, Plus, Share2, UserMinus } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { DeleteButton } from "../components/DeleteButton";
import { Form } from "../components/Form";
import { GroupForm } from "../components/GroupForm";
import { Button, Card, Input, PageHeader } from "../components/ui";
import { useGroup } from "../lib/group";
import { useToast } from "../lib/toast";
import { useSubmit } from "../lib/useSubmit";

export function Settings({
  onAddGroup,
  onSignOut,
}: {
  onAddGroup: () => void;
  onSignOut: () => void;
}) {
  const { group, members, memberId } = useGroup();
  const toast = useToast();
  const update = useMutation(api.groups.update);
  const addMember = useMutation(api.groups.addMember);
  const removeMember = useMutation(api.groups.removeMember);
  const { run, pending, error } = useSubmit();
  const [name, setName] = useState("");
  const link = `${location.origin}/?join=${group.inviteCode}`;

  // The clipboard is unavailable on plain http, except on localhost.
  const copy = async (text: string, success: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(success);
    } catch {
      toast("Kopieren nicht möglich. Bitte markiere den Text.", "error");
    }
  };

  return (
    <>
      <PageHeader title="Gruppe" />

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Einladen</h2>
        <p className="text-center font-mono text-3xl font-bold tracking-widest select-all">
          {group.inviteCode}
        </p>
        <p className="text-center text-xs break-all text-slate-500 select-all">
          {link}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => void copy(group.inviteCode, "Code kopiert")}
          >
            <Copy className="size-4" />
            Code
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => void copy(link, "Link kopiert")}
          >
            <Copy className="size-4" />
            Link
          </Button>
          {"share" in navigator && (
            <Button
              className="flex-1"
              onClick={() => {
                // Rejects when the share sheet is closed, which is fine.
                navigator
                  .share({ title: group.name, url: link })
                  .catch(() => {});
              }}
            >
              <Share2 className="size-4" />
              Teilen
            </Button>
          )}
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Mitglieder</h2>
        <ul>
          {members
            .filter((m) => !m.removed)
            .map((m) => (
              <li
                key={m._id}
                className="flex min-h-11 items-center justify-between"
              >
                <span>
                  {m.name}
                  {m._id === memberId && " (du)"}
                  {!m.hasAccount && (
                    <span className="text-xs text-slate-500">
                      {" "}
                      · noch ohne Konto
                    </span>
                  )}
                </span>
                {m._id !== memberId && (
                  <DeleteButton
                    label="Entfernen"
                    icon={UserMinus}
                    question={`${m.name} aus der Gruppe entfernen? Bisherige Ausgaben bleiben in der Abrechnung.`}
                    success={`${m.name} wurde entfernt`}
                    onConfirm={() =>
                      removeMember({ memberId, targetId: m._id })
                    }
                  />
                )}
              </li>
            ))}
        </ul>
        <Form
          submitLabel="Person hinzufügen"
          pending={pending}
          error={error}
          onSubmit={() =>
            void run(
              () => addMember({ memberId, name }),
              "Person hinzugefügt",
            ).then((ok) => {
              if (ok) setName("");
            })
          }
        >
          <Input
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />
        </Form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Gruppendetails</h2>
        <GroupForm
          key={group._id}
          initial={group}
          submitLabel="Änderungen speichern"
          success="Gruppe gespeichert"
          onSubmit={(values) => update({ memberId, ...values })}
        />
      </Card>

      <Card className="flex flex-col gap-3">
        <Button variant="secondary" onClick={onAddGroup}>
          <Plus className="size-4" />
          Weitere Gruppe erstellen oder beitreten
        </Button>
        <Button variant="secondary" onClick={onSignOut}>
          Abmelden
        </Button>
        <div className="flex items-center justify-between">
          <span className="text-sm">Gruppe verlassen</span>
          <DeleteButton
            label="Verlassen"
            icon={LogOut}
            question={`Möchtest du „${group.name}“ wirklich verlassen?`}
            success="Du hast die Gruppe verlassen"
            onConfirm={() => removeMember({ memberId, targetId: memberId })}
          />
        </div>
      </Card>
    </>
  );
}
