import type { MouseEvent } from "react";

/** Runs `open` when a card itself is tapped, not its buttons, inputs or dialogs. */
export function onCardTap(open: () => void) {
  return (e: MouseEvent<HTMLElement>) => {
    if ((e.target as Element).closest("button, input, label, form, dialog")) {
      return;
    }
    open();
  };
}
