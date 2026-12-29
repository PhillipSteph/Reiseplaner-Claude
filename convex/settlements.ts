import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  findMember,
  listMembers,
  requireInGroup,
  requireMember,
} from "./model/access";
import { requireAmount, requireDate } from "./model/validation";

/** Recorded repayments, newest first. */
export const list = query({
  args: { memberId: v.string() },
  handler: async (ctx, args) => {
    const me = await findMember(ctx, args.memberId);
    if (me === null) return [];
    return await ctx.db
      .query("settlements")
      .withIndex("by_groupId_and_date", (q) => q.eq("groupId", me.groupId))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: {
    memberId: v.id("members"),
    fromId: v.id("members"),
    toId: v.id("members"),
    amountCents: v.number(),
    date: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const { fromId, toId } = args;
    if (fromId === toId) {
      throw new ConvexError("Zahler und Empfänger müssen verschieden sein.");
    }
    // Removed members are allowed: their debts still have to be settled.
    const ids = new Set((await listMembers(ctx, me.groupId)).map((m) => m._id));
    if (!ids.has(fromId) || !ids.has(toId)) {
      throw new ConvexError("Eine ausgewählte Person ist nicht in der Gruppe.");
    }
    return await ctx.db.insert("settlements", {
      groupId: me.groupId,
      fromId,
      toId,
      amountCents: requireAmount(args.amountCents),
      date: requireDate(args.date, "Das Datum"),
    });
  },
});

export const remove = mutation({
  args: { memberId: v.id("members"), settlementId: v.id("settlements") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const settlement = requireInGroup(
      await ctx.db.get("settlements", args.settlementId),
      me,
    );
    await ctx.db.delete("settlements", settlement._id);
  },
});
