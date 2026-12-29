import { useMutation, useQuery } from "convex/react";
import { Plane } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Form } from "../components/Form";
import { GroupForm } from "../components/GroupForm";
import {
  Button,
  Card,
  ErrorText,
  Input,
  Loading,
  Tabs,
} from "../components/ui";
import { formatDate } from "../lib/format";
import { useSubmit } from "../lib/useSubmit";

/** Create a group or join one. Shown without a group and via "add group". */
export function Onboarding({
  username,
  inviteCode,
  onDone,
  onCancel,
  onSignOut,
}: {
  username: string;
  inviteCode: string | null;
  onDone: (memberId: string) => void;
  onCancel?: () => void;
  onSignOut: () => void;
}) {
  const [tab, setTab] = useState<"create" | "join">(
    inviteCode ? "join" : "create",
  );
  const create = useMutation(api.groups.create);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 p-4 py-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <Plane className="size-12 text-teal-700 dark:text-teal-400" />
        <h1 className="text-3xl font-bold">Reiseplaner</h1>
        <p className="text-slate-500">Angemeldet als {username}</p>
      </div>
      <Tabs
        tabs={[
          { id: "create", label: "Neue Gruppe" },
          { id: "join", label: "Beitreten" },
        ]}
        active={tab}
        onChange={setTab}
      />
      <Card>
        {tab === "create" ? (
          <GroupForm
            defaultName={username}
            submitLabel="Gruppe erstellen"
            success="Gruppe erstellt"
            onSubmit={async (values, memberName) => {
              const { memberId } = await create({ ...values, memberName });
              onDone(memberId);
            }}
          />
        ) : (
          <JoinForm
            username={username}
            initialCode={inviteCode ?? ""}
            onJoined={onDone}
          />
        )}
      </Card>
      {onCancel ? (
        <Button variant="secondary" onClick={onCancel}>
          Zurück
        </Button>
      ) : (
        <Button variant="secondary" onClick={onSignOut}>
          Abmelden
        </Button>
      )}
    </main>
  );
}

function JoinForm({
  username,
  initialCode,
  onJoined,
}: {
  username: string;
  initialCode: string;
  onJoined: (memberId: string) => void;
}) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(username);
  const join = useMutation(api.groups.join);
  const { run, pending, error } = useSubmit();
  const complete = code.replace(/[\s-]/g, "").length === 8;
  const preview = useQuery(
    api.groups.previewByInvite,
    complete ? { inviteCode: code } : "skip",
  );

  const enter = (who: { memberName?: string; claimMemberId?: Id<"members"> }) =>
    void run(async () => {
      const result = await join({ inviteCode: code, ...who });
      onJoined(result.memberId);
    }, "Willkommen in der Gruppe!");

  return (
    <div className="flex flex-col gap-4">
      <Input
        label="Einladungs-Code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="8 Zeichen"
        autoCapitalize="characters"
        autoComplete="off"
      />
      {complete && preview === undefined && <Loading />}
      {preview === null && (
        <ErrorText>
          Auf {location.host} gibt es keine Gruppe mit diesem Code. Codes gelten
          nur dort, wo die Gruppe erstellt wurde.
        </ErrorText>
      )}
      {preview && (
        <>
          <div className="rounded-xl bg-teal-50 p-3 dark:bg-teal-950">
            <p className="font-semibold">{preview.name}</p>
            <p className="text-sm">
              {preview.destination} · {formatDate(preview.startDate)} –{" "}
              {formatDate(preview.endDate)}
            </p>
          </div>
          {preview.myMemberId ? (
            <Button onClick={() => onJoined(preview.myMemberId!)}>
              Du bist schon dabei – Gruppe öffnen
            </Button>
          ) : preview.returning ? (
            <>
              <ErrorText>{error}</ErrorText>
              <Button pending={pending} onClick={() => enter({})}>
                Wieder beitreten
              </Button>
            </>
          ) : (
            <>
              {preview.unclaimed.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">
                    Wurdest du schon eingetragen?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {preview.unclaimed.map((member) => (
                      <Button
                        key={member._id}
                        variant="secondary"
                        disabled={pending}
                        onClick={() => enter({ claimMemberId: member._id })}
                      >
                        Ich bin {member.name}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              <Form
                submitLabel="Als neue Person beitreten"
                pending={pending}
                error={error}
                onSubmit={() => enter({ memberName: name })}
              >
                <Input
                  label="Dein Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  required
                />
              </Form>
            </>
          )}
        </>
      )}
    </div>
  );
}
