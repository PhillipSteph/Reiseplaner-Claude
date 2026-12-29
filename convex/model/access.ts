import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export async function requireUserId(ctx: QueryCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("Bitte melde dich an.");
  return userId;
}

/**
 * Resolves the member a request acts as, and only if it belongs to the signed-in
 * account. Every function derives the group from this member, so callers can
 * only reach data of their own groups.
 */
export async function findMember(
  ctx: QueryCtx,
  memberId: string,
): Promise<Doc<"members"> | null> {
  const userId = await getAuthUserId(ctx);
  const id = ctx.db.normalizeId("members", memberId);
  if (userId === null || id === null) return null;
  const member = await ctx.db.get("members", id);
  return member?.userId === userId && member.removedAt === undefined
    ? member
    : null;
}

export async function requireMember(
  ctx: QueryCtx,
  memberId: Id<"members">,
): Promise<Doc<"members">> {
  const member = await findMember(ctx, memberId);
  if (member === null) {
    throw new ConvexError("Du bist kein Mitglied dieser Gruppe mehr.");
  }
  return member;
}

export function requireInGroup<T extends { groupId: Id<"groups"> }>(
  doc: T | null,
  member: Doc<"members">,
): T {
  if (doc === null || doc.groupId !== member.groupId) {
    throw new ConvexError("Der Eintrag wurde nicht gefunden.");
  }
  return doc;
}

export async function listMembers(ctx: QueryCtx, groupId: Id<"groups">) {
  return await ctx.db
    .query("members")
    .withIndex("by_groupId", (q) => q.eq("groupId", groupId))
    .collect();
}
