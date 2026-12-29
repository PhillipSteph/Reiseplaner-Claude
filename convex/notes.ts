import { ConvexError, v, type Infer } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { findMember, requireInGroup, requireMember } from "./model/access";
import { optionalText, requireText } from "./model/validation";
import type { checklistItem } from "./schema";

const MAX_ITEMS = 200;

type Item = Infer<typeof checklistItem>;

function createItem(text: string): Item {
  return {
    id: Math.random().toString(36).slice(2, 12),
    text: requireText(text, "Der Listenpunkt", 300),
    done: false,
  };
}

function requireItemLimit(items: Item[]) {
  if (items.length > MAX_ITEMS) {
    throw new ConvexError(
      `Eine Liste kann höchstens ${MAX_ITEMS} Punkte enthalten.`,
    );
  }
  return items;
}

async function requireNote(
  ctx: MutationCtx,
  memberId: Id<"members">,
  noteId: Id<"notes">,
) {
  const me = await requireMember(ctx, memberId);
  return requireInGroup(await ctx.db.get("notes", noteId), me);
}

/**
 * Changes a single checklist item. Mutations are transactions, so people
 * ticking off items at the same time don't overwrite each other.
 */
async function changeItem(
  ctx: MutationCtx,
  args: { memberId: Id<"members">; noteId: Id<"notes">; itemId: string },
  change: Partial<Item>,
) {
  const note = await requireNote(ctx, args.memberId, args.noteId);
  if (!note.items.some((item) => item.id === args.itemId)) {
    throw new ConvexError("Der Listenpunkt wurde nicht gefunden.");
  }
  await ctx.db.patch("notes", note._id, {
    items: note.items.map((item) =>
      item.id === args.itemId ? { ...item, ...change } : item,
    ),
  });
}

export const list = query({
  args: { memberId: v.string() },
  handler: async (ctx, args) => {
    const me = await findMember(ctx, args.memberId);
    if (me === null) return [];
    return await ctx.db
      .query("notes")
      .withIndex("by_groupId", (q) => q.eq("groupId", me.groupId))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: {
    memberId: v.id("members"),
    title: v.string(),
    content: v.optional(v.string()),
    items: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    return await ctx.db.insert("notes", {
      groupId: me.groupId,
      title: requireText(args.title, "Der Titel"),
      content: optionalText(args.content, "Der Text", 10_000),
      items: requireItemLimit(args.items.map(createItem)),
    });
  },
});

/** Title and text only; checklist items have their own mutations. */
export const update = mutation({
  args: {
    memberId: v.id("members"),
    noteId: v.id("notes"),
    title: v.string(),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const note = await requireNote(ctx, args.memberId, args.noteId);
    await ctx.db.patch("notes", note._id, {
      title: requireText(args.title, "Der Titel"),
      content: optionalText(args.content, "Der Text", 10_000),
    });
  },
});

export const remove = mutation({
  args: { memberId: v.id("members"), noteId: v.id("notes") },
  handler: async (ctx, args) => {
    const note = await requireNote(ctx, args.memberId, args.noteId);
    await ctx.db.delete("notes", note._id);
  },
});

export const addItem = mutation({
  args: { memberId: v.id("members"), noteId: v.id("notes"), text: v.string() },
  handler: async (ctx, args) => {
    const note = await requireNote(ctx, args.memberId, args.noteId);
    await ctx.db.patch("notes", note._id, {
      items: requireItemLimit([...note.items, createItem(args.text)]),
    });
  },
});

export const updateItem = mutation({
  args: {
    memberId: v.id("members"),
    noteId: v.id("notes"),
    itemId: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    await changeItem(ctx, args, {
      text: requireText(args.text, "Der Listenpunkt", 300),
    });
  },
});

// Sets the value instead of toggling, so two clicks on stale data don't cancel.
export const setItemDone = mutation({
  args: {
    memberId: v.id("members"),
    noteId: v.id("notes"),
    itemId: v.string(),
    done: v.boolean(),
  },
  handler: async (ctx, args) => {
    await changeItem(ctx, args, { done: args.done });
  },
});

export const removeItem = mutation({
  args: {
    memberId: v.id("members"),
    noteId: v.id("notes"),
    itemId: v.string(),
  },
  handler: async (ctx, args) => {
    const note = await requireNote(ctx, args.memberId, args.noteId);
    await ctx.db.patch("notes", note._id, {
      items: note.items.filter((item) => item.id !== args.itemId),
    });
  },
});
