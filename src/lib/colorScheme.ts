import { useEffect } from "react";

export type ColorScheme = "system" | "light" | "dark";

export const COLOR_SCHEMES: { id: ColorScheme; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Hell" },
  { id: "dark", label: "Dunkel" },
];

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Puts the `dark` class on the page. Without a choice, the system setting decides. */
export function useColorScheme(scheme: ColorScheme) {
  useEffect(() => {
    const media = matchMedia(DARK_QUERY);
    const apply = () => {
      const dark = scheme === "dark" || (scheme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    if (scheme !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [scheme]);
}
