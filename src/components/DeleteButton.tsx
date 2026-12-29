import { Trash2, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useSubmit } from "../lib/useSubmit";
import { Modal } from "./Modal";
import { Button, ErrorText, IconButton } from "./ui";

/** An icon button that asks for confirmation before running `onConfirm`. */
export function DeleteButton({
  label,
  question,
  success,
  onConfirm,
  icon = Trash2,
}: {
  label: string;
  question: string;
  success: string;
  onConfirm: () => Promise<unknown>;
  icon?: LucideIcon;
}) {
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useSubmit();

  return (
    <>
      <IconButton label={label} icon={icon} onClick={() => setOpen(true)} />
      {open && (
        <Modal title={label} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-4">
            <p>{question}</p>
            <ErrorText>{error}</ErrorText>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Abbrechen
              </Button>
              <Button
                variant="danger"
                pending={pending}
                onClick={() => {
                  void run(onConfirm, success).then((ok) => {
                    if (ok) setOpen(false);
                  });
                }}
              >
                {label}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
