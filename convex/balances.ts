import { v } from "convex/values";
import { query } from "./_generated/server";
import { findMember, listMembers } from "./model/access";
import { computeBalances, computeTransfers } from "./model/balances";

/** Balance per person and the payments still needed to settle up. */
export const get = query({
  args: { memberId: v.string() },
  handler: async (ctx, args) => {
    const me = await findMember(ctx, args.memberId);
    if (me === null) return null;
    const members = await listMembers(ctx, me.groupId);
    const expenses = await ctx.db
      .query("expenses")
      .withIndex("by_groupId_and_date", (q) => q.eq("groupId", me.groupId))
      .collect();
    const settlements = await ctx.db
      .query("settlements")
      .withIndex("by_groupId_and_date", (q) => q.eq("groupId", me.groupId))
      .collect();

    const balances = computeBalances(
      members.map((m) => m._id),
      expenses,
      settlements,
    );
    const people = members
      .map((m) => ({
        memberId: m._id,
        name: m.name,
        removed: m.removedAt !== undefined,
        ...balances.get(m._id)!,
      }))
      // Removed members only matter as long as something is open.
      .filter((p) => !p.removed || p.netCents !== 0);

    return {
      totalCents: expenses.reduce((sum, e) => sum + e.amountCents, 0),
      myNetCents: balances.get(me._id)!.netCents,
      people,
      transfers: computeTransfers(
        new Map(people.map((p) => [p.memberId, p.netCents])),
      ),
    };
  },
});
