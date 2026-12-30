import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./ui";

// The native dialog handles focus trapping and the Escape key.
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="animate-sheet-up m-0 mt-auto max-h-[92dvh] w-full overflow-y-auto max-w-none rounded-t-3xl bg-white p-5 text-inherit backdrop:bg-black/50 md:m-auto md:max-w-lg md:rounded-3xl dark:bg-slate-900"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <IconButton label="Schließen" icon={X} onClick={onClose} />
      </div>
      {children}
    </dialog>
  );
}
