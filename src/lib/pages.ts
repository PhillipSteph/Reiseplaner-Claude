export const PAGES = [
  "dashboard",
  "expenses",
  "events",
  "notes",
  "settings",
] as const;

export type Page = (typeof PAGES)[number];
