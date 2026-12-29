import { createContext, useContext } from "react";
import type { Doc, Id } from "../../convex/_generated/dataModel";

export type Member = {
  _id: Id<"members">;
  name: string;
  removed: boolean;
  hasAccount: boolean;
};

export type GroupData = {
  group: Doc<"groups">;
  me: Member;
  members: Member[];
};

export const GroupContext = createContext<GroupData | null>(null);

export function useGroup() {
  const data = useContext(GroupContext);
  if (!data) throw new Error("GroupContext fehlt");
  const nameOf = (id: Id<"members">) =>
    data.members.find((m) => m._id === id)?.name ?? "Unbekannt";
  return { ...data, memberId: data.me._id, nameOf };
}
