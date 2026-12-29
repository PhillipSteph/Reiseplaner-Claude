import type { ReactNode } from "react";
import { Button, ErrorText } from "./ui";

export function Form({
  onSubmit,
  pending,
  error,
  submitLabel,
  children,
}: {
  onSubmit: () => void;
  pending: boolean;
  error: string | null;
  submitLabel: string;
  children: ReactNode;
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" pending={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
