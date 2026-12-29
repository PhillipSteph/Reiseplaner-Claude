import { useState } from "react";
import { errorMessage } from "./errors";
import { useToast } from "./toast";

/** Runs a mutation with a pending state, an error message and confirmation. */
export function useSubmit() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Resolves to `true` if the action succeeded. */
  async function run(action: () => Promise<unknown>, success?: string) {
    setPending(true);
    setError(null);
    try {
      await action();
      if (success) toast(success);
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    } finally {
      setPending(false);
    }
  }

  return { run, pending, error };
}
