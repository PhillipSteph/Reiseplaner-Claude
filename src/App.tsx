import { useAuthActions } from "@convex-dev/auth/react";
import {
  Authenticated,
  AuthLoading,
  Unauthenticated,
  useConvexConnectionState,
  useQuery,
} from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { Layout } from "./components/Layout";
import { Loading, Pane } from "./components/ui";
import { useColorScheme } from "./lib/colorScheme";
import { GroupContext } from "./lib/group";
import { PAGES, type Page } from "./lib/pages";
import { useActiveMember } from "./lib/session";
import { Dashboard } from "./views/Dashboard";
import { Events } from "./views/Events";
import { Expenses } from "./views/Expenses";
import { Notes } from "./views/Notes";
import { Onboarding } from "./views/Onboarding";
import { Settings } from "./views/Settings";
import { SignIn } from "./views/SignIn";

const pageFromHash = (): Page =>
  PAGES.find((p) => `#${p}` === location.hash) ?? "dashboard";

// The hash keeps the page across reloads and makes the back button work.
function usePage() {
  const [page, setPage] = useState(pageFromHash);
  useEffect(() => {
    const onChange = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const go = (next: Page) => {
    location.hash = next;
    window.scrollTo(0, 0);
  };
  return [page, go] as const;
}

export default function App() {
  const invited = new URLSearchParams(location.search).has("join");
  const viewer = useQuery(api.users.viewer);
  useColorScheme(viewer?.colorScheme ?? "light");
  return (
    <>
      <AuthLoading>
        <FullPageLoading />
      </AuthLoading>
      <Unauthenticated>
        <SignIn invited={invited} />
      </Unauthenticated>
      <Authenticated>
        <Planner />
      </Authenticated>
    </>
  );
}

function Planner() {
  const { signOut } = useAuthActions();
  const [activeId, select] = useActiveMember();
  const [page, go] = usePage();
  const [inviteCode, setInviteCode] = useState(() =>
    new URLSearchParams(location.search).get("join"),
  );
  const [adding, setAdding] = useState(false);
  const viewer = useQuery(api.users.viewer);
  const groups = useQuery(api.groups.listMine);
  const accent = viewer?.accent;

  useEffect(() => {
    document.documentElement.dataset.accent = accent ?? "teal";
  }, [accent]);

  if (groups === undefined || !viewer) return <FullPageLoading />;

  const active = groups.find((g) => g.memberId === activeId) ?? groups[0];
  const logOut = () => void signOut();

  if (!active || adding || inviteCode) {
    const close = () => {
      setAdding(false);
      setInviteCode(null);
      history.replaceState(null, "", location.pathname + location.hash);
    };
    return (
      <Onboarding
        username={viewer.username ?? ""}
        inviteCode={inviteCode}
        onDone={(memberId) => {
          select(memberId);
          close();
          go("dashboard");
        }}
        onCancel={active ? close : undefined}
        onSignOut={logOut}
      />
    );
  }

  return (
    <Layout
      page={page}
      go={go}
      groups={groups.map((g) => ({
        memberId: g.memberId,
        label: `${g.group.name} · ${g.memberName}`,
      }))}
      activeId={active.memberId}
      onSwitch={select}
      backgroundImage={viewer.backgroundImage}
    >
      {/* The key resets all view state when switching groups. */}
      <GroupViews
        key={active.memberId}
        memberId={active.memberId}
        page={page}
        go={go}
        onAddGroup={() => setAdding(true)}
        onSignOut={logOut}
      />
    </Layout>
  );
}

function GroupViews({
  memberId,
  page,
  go,
  onAddGroup,
  onSignOut,
}: {
  memberId: string;
  page: Page;
  go: (page: Page) => void;
  onAddGroup: () => void;
  onSignOut: () => void;
}) {
  const data = useQuery(api.groups.get, { memberId });
  // `null` only occurs briefly, until the group list has caught up.
  if (!data) return <Loading />;

  // All pages stay mounted and only the active one is shown. Their data stays
  // loaded and live, so switching pages shows the content at once.
  return (
    <GroupContext.Provider value={data}>
      <Pane active={page === "dashboard"}>
        <Dashboard go={go} />
      </Pane>
      <Pane active={page === "expenses"}>
        <Expenses />
      </Pane>
      <Pane active={page === "events"}>
        <Events />
      </Pane>
      <Pane active={page === "notes"}>
        <Notes />
      </Pane>
      <Pane active={page === "settings"}>
        <Settings onAddGroup={onAddGroup} onSignOut={onSignOut} />
      </Pane>
    </GroupContext.Provider>
  );
}

function FullPageLoading() {
  const connection = useConvexConnectionState();
  const unreachable =
    !connection.isWebSocketConnected && connection.connectionRetries > 0;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 p-4 pt-10">
      {unreachable && (
        <p role="status" className="text-center font-semibold">
          Keine Verbindung zum Server. Es wird weiter versucht …
        </p>
      )}
      <Loading />
    </div>
  );
}
