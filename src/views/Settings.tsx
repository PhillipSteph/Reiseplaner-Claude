import { useMutation, useQuery } from "convex/react";
import { Copy, ImagePlus, LogOut, Plus, Share2, UserMinus } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { DeleteButton } from "../components/DeleteButton";
import { Form } from "../components/Form";
import { GroupForm } from "../components/GroupForm";
import {
  Button,
  Card,
  ErrorText,
  Input,
  PageHeader,
  Tabs,
} from "../components/ui";
import { ACCENTS, shrinkImage, uploadImage } from "../lib/appearance";
import { COLOR_SCHEMES } from "../lib/colorScheme";
import { copyText } from "../lib/clipboard";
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
  const viewer = useQuery(api.users.viewer);
  const update = useMutation(api.groups.update);
  const addMember = useMutation(api.groups.addMember);
  const removeMember = useMutation(api.groups.removeMember);
  const setAccent = useMutation(api.users.setAccent);
  const setColorScheme = useMutation(api.users.setColorScheme);
  const generateUploadUrl = useMutation(api.groups.generateBackgroundUploadUrl);
  const setBackground = useMutation(api.groups.setBackground);
  const removeBackground = useMutation(api.groups.removeBackground);
  const { run, pending, error } = useSubmit();
  const theme = useSubmit();
  const background = useSubmit();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const link = `${location.origin}/?join=${group.inviteCode}`;

  const copy = async (text: string, success: string) => {
    if (await copyText(text)) {
      toast(success);
    } else {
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
        <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <span className="text-sm font-medium">
            Hintergrundbild für die Übersicht
          </span>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              void background.run(async () => {
                const blob = await shrinkImage(file);
                const storageId = await uploadImage(blob, () =>
                  generateUploadUrl({ memberId }),
                );
                await setBackground({ memberId, storageId });
              }, "Hintergrund gespeichert");
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              pending={background.pending}
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus className="size-4" />
              {group.backgroundImage ? "Bild ersetzen" : "Bild wählen"}
            </Button>
            {group.backgroundImage && (
              <Button
                variant="secondary"
                className="flex-1"
                disabled={background.pending}
                onClick={() =>
                  void background.run(
                    () => removeBackground({ memberId }),
                    "Hintergrund entfernt",
                  )
                }
              >
                Entfernen
              </Button>
            )}
          </div>
          <ErrorText>{background.error}</ErrorText>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Darstellung</h2>
        <p className="text-sm text-slate-500">
          Gilt für dein Konto auf allen Geräten.
        </p>
        <Tabs
          tabs={COLOR_SCHEMES}
          active={viewer?.colorScheme ?? "light"}
          onChange={(scheme) =>
            void theme.run(
              () => setColorScheme({ colorScheme: scheme }),
              "Design gespeichert",
            )
          }
        />
        <div className="grid grid-cols-3 gap-2">
          {ACCENTS.map((a) => (
            <Button
              key={a.id}
              variant="secondary"
              aria-pressed={viewer?.accent === a.id}
              className={
                viewer?.accent === a.id
                  ? "ring-2 ring-teal-700 ring-offset-2"
                  : ""
              }
              disabled={theme.pending}
              onClick={() =>
                void theme.run(
                  () => setAccent({ accent: a.id }),
                  "Farbe gespeichert",
                )
              }
            >
              <span className={`size-4 rounded-full ${a.swatch}`} />
              {a.label}
            </Button>
          ))}
        </div>
        <ErrorText>{theme.error}</ErrorText>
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
