import { ConvexError } from "convex/values";

export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError && typeof error.data === "string") {
    return error.data;
  }
  console.error(error);
  return "Das hat nicht geklappt. Bitte versuche es noch einmal.";
}
