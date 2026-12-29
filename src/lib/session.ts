import { useState } from "react";

const KEY = "reiseplaner.activeMember";

/** Remembers on this device which group was open last. */
export function useActiveMember() {
  const [activeId, setActiveId] = useState(() => localStorage.getItem(KEY));
  const select = (memberId: string) => {
    localStorage.setItem(KEY, memberId);
    setActiveId(memberId);
  };
  return [activeId, select] as const;
}
