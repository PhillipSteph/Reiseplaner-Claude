import { CheckCircle2, CircleAlert } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { ToastContext, type ShowToast } from "../lib/toast";

type Toast = { id: number; message: string; kind: "success" | "error" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const show = useCallback<ShowToast>((message, kind = "success") => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-1), { id, message, kind }]);
    setTimeout(
      () => setToasts((list) => list.filter((t) => t.id !== id)),
      kind === "error" ? 6000 : 3000,
    );
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
              t.kind === "error" ? "bg-red-600" : "bg-slate-800"
            }`}
          >
            {t.kind === "error" ? (
              <CircleAlert className="size-5 shrink-0" />
            ) : (
              <CheckCircle2 className="size-5 shrink-0 text-emerald-400" />
            )}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
