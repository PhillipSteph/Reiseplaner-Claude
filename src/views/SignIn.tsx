import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import {
  type SignInWithUsernamePasswordResult,
  type SignUpWithUsernamePasswordResult,
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { Plane } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { Button, Card, ErrorText, Input, Tabs } from "../components/ui";

type UserError = Extract<
  SignInWithUsernamePasswordResult | SignUpWithUsernamePasswordResult,
  { status: "error" }
>["userError"];

function signInError(error: UserError): string {
  switch (error.error) {
    case "USER_NOT_FOUND":
    case "INVALID_CREDENTIALS":
      return "Benutzername oder Passwort ist falsch.";
    case "RATE_LIMITED":
      return `Zu viele Versuche. Probiere es in ${Math.ceil(error.retryAfterMs / 1000)} Sekunden noch einmal.`;
    case "USERNAME_TAKEN":
      return "Dieser Benutzername ist schon vergeben.";
    case "USERNAME_TOO_SHORT":
      return `Der Benutzername braucht mindestens ${error.minimumLength} Zeichen.`;
    case "USERNAME_TOO_LONG":
      return `Der Benutzername darf höchstens ${error.maximumLength} Zeichen haben.`;
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "Der Benutzername darf nicht mit Leerzeichen beginnen oder enden.";
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "Der Benutzername enthält nicht erlaubte Zeichen.";
    case "PASSWORD_TOO_SHORT":
      return `Das Passwort braucht mindestens ${error.minimumLength} Zeichen.`;
    case "PASSWORD_TOO_LONG":
      return `Das Passwort darf höchstens ${error.maximumLength} Zeichen haben.`;
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Das Passwort darf nicht mit Leerzeichen beginnen oder enden.";
    case "PASSWORD_TOO_COMMON":
      return "Dieses Passwort ist zu verbreitet. Wähle bitte ein anderes.";
    default:
      console.error(error);
      return "Das hat nicht geklappt. Bitte versuche es noch einmal.";
  }
}

export function SignIn({ invited }: { invited: boolean }) {
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(
    api.auth,
  );
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(
    api.auth,
  );
  const [flow, setFlow] = useState<"signIn" | "signUp">("signIn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      const result = await (flow === "signIn" ? signIn : signUp)({
        username,
        password,
      });
      if (result.status !== "complete") {
        setError(signInError(result.userError));
      }
    } catch (caught) {
      console.error(caught);
      setError("Keine Verbindung zum Server.");
    }
  };

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 p-4 py-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <Plane className="size-12 text-teal-700 dark:text-teal-400" />
        <h1 className="text-3xl font-bold">Reiseplaner</h1>
        <p className="text-slate-500">
          {invited
            ? "Du wurdest eingeladen. Melde dich an, um beizutreten."
            : "Gemeinsam planen, fair abrechnen."}
        </p>
      </div>
      <Tabs
        tabs={[
          { id: "signIn", label: "Anmelden" },
          { id: "signUp", label: "Konto erstellen" },
        ]}
        active={flow}
        onChange={(next) => {
          setFlow(next);
          setError(null);
        }}
      />
      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Input
            label="Benutzername"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <Input
            label="Passwort"
            name="password"
            type="password"
            autoComplete={
              flow === "signIn" ? "current-password" : "new-password"
            }
            minLength={
              flow === "signUp" ? DEFAULT_MIN_PASSWORD_LENGTH : undefined
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" pending={signingIn || signingUp}>
            {flow === "signIn" ? "Anmelden" : "Konto erstellen"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
