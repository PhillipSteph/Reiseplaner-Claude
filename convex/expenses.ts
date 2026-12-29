import { ConvexError, v, type Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import {
  findMember,
  listMembers,
  requireInGroup,
  requireMember,
} from "./model/access";
import { requireAmount, requireDate, requireText } from "./model/validation";
import { expenseCategory } from "./schema";

const expenseFields = {
  title: v.string(),
  amountCents: v.number(),
  date: v.string(),
  category: v.optional(expenseCategory),
  paidBy: v.id("members"),
  participantIds: v.array(v.id("members")),
};

type ExpenseInput = {
  title: string;
  amountCents: number;
  date: string;
  category?: Infer<typeof expenseCategory>;
  paidBy: Id<"members">;
  participantIds: Id<"members">[];
};

/**
 * Removed members can't be added to an expense, but may stay on one they are
 * already part of.
 */
async function validateExpense(
  ctx: QueryCtx,
  groupId: Id<"groups">,
  args: ExpenseInput,
  previous?: Doc<"expenses">,
) {
  const { amountCents, paidBy } = args;
  requireAmount(amountCents);
  const participantIds = [...new Set(args.participantIds)];
  if (participantIds.length === 0) {
    throw new ConvexError("Wähle mindestens eine beteiligte Person aus.");
  }
  const allowed = new Set(
    (await listMembers(ctx, groupId))
      .filter((m) => m.removedAt === undefined)
      .map((m) => m._id),
  );
  if (previous !== undefined) {
    allowed.add(previous.paidBy);
    previous.participantIds.forEach((id) => allowed.add(id));
  }
  if (![paidBy, ...participantIds].every((id) => allowed.has(id))) {
    throw new ConvexError("Eine ausgewählte Person ist nicht in der Gruppe.");
  }
  return {
    title: requireText(args.title, "Der Titel"),
    amountCents,
    date: requireDate(args.date, "Das Datum"),
    category: args.category,
    paidBy,
    participantIds,
  };
}

/** All expenses of the group, newest first. Balances need the complete list. */
export const list = query({
  args: { memberId: v.string() },
  handler: async (ctx, args) => {
    const me = await findMember(ctx, args.memberId);
    if (me === null) return [];
    return await ctx.db
      .query("expenses")
      .withIndex("by_groupId_and_date", (q) => q.eq("groupId", me.groupId))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: { memberId: v.id("members"), ...expenseFields },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    return await ctx.db.insert("expenses", {
      groupId: me.groupId,
      ...(await validateExpense(ctx, me.groupId, args)),
    });
  },
});

export const update = mutation({
  args: {
    memberId: v.id("members"),
    expenseId: v.id("expenses"),
    ...expenseFields,
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const expense = requireInGroup(
      await ctx.db.get("expenses", args.expenseId),
      me,
    );
    await ctx.db.patch(
      "expenses",
      expense._id,
      await validateExpense(ctx, me.groupId, args, expense),
    );
  },
});

export const remove = mutation({
  args: { memberId: v.id("members"), expenseId: v.id("expenses") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const expense = requireInGroup(
      await ctx.db.get("expenses", args.expenseId),
      me,
    );
    await ctx.db.delete("expenses", expense._id);
  },
});
