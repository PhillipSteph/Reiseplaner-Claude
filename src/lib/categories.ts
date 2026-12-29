import type { Doc } from "../../convex/_generated/dataModel";

export type Category = NonNullable<Doc<"expenses">["category"]>;

export const CATEGORIES: Record<Category, string> = {
  accommodation: "Unterkunft",
  transport: "Transport",
  food: "Essen & Trinken",
  activities: "Aktivitäten",
  shopping: "Einkäufe",
  other: "Sonstiges",
};
