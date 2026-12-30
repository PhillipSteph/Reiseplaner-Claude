import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import {
  findMember,
  listMembers,
  requireMember,
  requireUserId,
} from "./model/access";
import { requireDate, requireText, requireTimeZone } from "./model/validation";

const groupFields = {
  name: v.string(),
  destination: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  timeZone: v.string(),
};

function validateGroup(args: {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  timeZone: string;
}) {
  const startDate = requireDate(args.startDate, "Das Startdatum");
  const endDate = requireDate(args.endDate, "Das Enddatum");
  if (endDate < startDate) {
    throw new ConvexError("Das Enddatum darf nicht vor dem Startdatum liegen.");
  }
  return {
    name: requireText(args.name, "Der Gruppenname"),
    destination: requireText(args.destination, "Das Reiseziel"),
    startDate,
    endDate,
    timeZone: requireTimeZone(args.timeZone),
  };
}

// Without 0/O and 1/I/L, so that codes can be read aloud and typed.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

function normalizeCode(code: string) {
  return code.replace(/[\s-]/g, "").toUpperCase();
}

async function findGroupByCode(ctx: QueryCtx, inviteCode: string) {
  return await ctx.db
    .query("groups")
    .withIndex("by_inviteCode", (q) =>
      q.eq("inviteCode", normalizeCode(inviteCode)),
    )
    .unique();
}

async function createInviteCode(ctx: MutationCtx): Promise<string> {
  let code: string;
  do {
    code = Array.from(
      { length: CODE_LENGTH },
      () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join("");
  } while ((await findGroupByCode(ctx, code)) !== null);
  return code;
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Adds a person by name, or brings back a removed member of that name. With a
 * `userId` the member belongs to that account, otherwise it can be claimed.
 */
async function insertMember(
  ctx: MutationCtx,
  groupId: Id<"groups">,
  rawName: string,
  userId?: Id<"users">,
): Promise<Id<"members">> {
  const name = requireText(rawName, "Der Name", 40);
  const existing = (await listMembers(ctx, groupId)).find((m) =>
    sameName(m.name, name),
  );
  if (existing === undefined) {
    return await ctx.db.insert("members", { groupId, name, userId });
  }
  // Someone else's history must not be taken over by reusing their name.
  if (existing.removedAt === undefined || (userId && existing.userId)) {
    throw new ConvexError(`Der Name ${existing.name} ist schon vergeben.`);
  }
  await ctx.db.patch("members", existing._id, {
    removedAt: undefined,
    userId: userId ?? existing.userId,
  });
  return existing._id;
}

async function findOwnMember(
  ctx: QueryCtx,
  groupId: Id<"groups">,
  userId: Id<"users">,
) {
  return await ctx.db
    .query("members")
    .withIndex("by_userId_and_groupId", (q) =>
      q.eq("userId", userId).eq("groupId", groupId),
    )
    .unique();
}

function toMember(member: Doc<"members">) {
  return {
    _id: member._id,
    name: member.name,
    removed: member.removedAt !== undefined,
    hasAccount: member.userId !== undefined,
  };
}

/** The group of a member, or `null` if it is not the caller's membership. */
export const get = query({
  args: { memberId: v.string() },
  handler: async (ctx, args) => {
    const me = await findMember(ctx, args.memberId);
    if (me === null) return null;
    const group = await ctx.db.get("groups", me.groupId);
    if (group === null) return null;
    const members = await listMembers(ctx, group._id);
    return { group, me: toMember(me), members: members.map(toMember) };
  },
});

/** All groups of the signed-in account. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const memberships = await ctx.db
      .query("members")
      .withIndex("by_userId_and_groupId", (q) => q.eq("userId", userId))
      .collect();
    const entries = await Promise.all(
      memberships
        .filter((m) => m.removedAt === undefined)
        .map(async (me) => {
          const group = await ctx.db.get("groups", me.groupId);
          if (group === null) return null;
          return { memberId: me._id, memberName: me.name, group };
        }),
    );
    return entries.filter((entry) => entry !== null);
  },
});

/** What someone with the invite code sees before joining. */
export const previewByInvite = query({
  args: { inviteCode: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const group = await findGroupByCode(ctx, args.inviteCode);
    if (group === null) return null;
    const own = await findOwnMember(ctx, group._id, userId);
    const members = await listMembers(ctx, group._id);
    return {
      name: group.name,
      destination: group.destination,
      startDate: group.startDate,
      endDate: group.endDate,
      myMemberId: own && own.removedAt === undefined ? own._id : null,
      // A former member gets their old membership back.
      returning: own?.removedAt !== undefined,
      unclaimed: members
        .filter((m) => m.removedAt === undefined && m.userId === undefined)
        .map((m) => ({ _id: m._id, name: m.name })),
    };
  },
});

export const create = mutation({
  args: { ...groupFields, memberName: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const groupId = await ctx.db.insert("groups", {
      ...validateGroup(args),
      inviteCode: await createInviteCode(ctx),
    });
    const memberId = await insertMember(ctx, groupId, args.memberName, userId);
    return { groupId, memberId };
  },
});

/**
 * Joins with the signed-in account: either by claiming a person who was added by
 * name (`claimMemberId`) or as a new member (`memberName`).
 */
export const join = mutation({
  args: {
    inviteCode: v.string(),
    memberName: v.optional(v.string()),
    claimMemberId: v.optional(v.id("members")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const group = await findGroupByCode(ctx, args.inviteCode);
    if (group === null) {
      throw new ConvexError("Dieser Einladungs-Code ist ungültig.");
    }
    const groupId = group._id;

    const own = await findOwnMember(ctx, groupId, userId);
    if (own !== null) {
      await ctx.db.patch("members", own._id, { removedAt: undefined });
      return { groupId, memberId: own._id };
    }
    if (args.claimMemberId !== undefined) {
      const member = await ctx.db.get("members", args.claimMemberId);
      if (
        member === null ||
        member.groupId !== groupId ||
        member.userId !== undefined ||
        member.removedAt !== undefined
      ) {
        throw new ConvexError("Diese Person kann nicht übernommen werden.");
      }
      await ctx.db.patch("members", member._id, { userId });
      return { groupId, memberId: member._id };
    }
    const memberId = await insertMember(
      ctx,
      groupId,
      args.memberName ?? "",
      userId,
    );
    return { groupId, memberId };
  },
});

export const update = mutation({
  args: { memberId: v.id("members"), ...groupFields },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    await ctx.db.patch("groups", me.groupId, validateGroup(args));
  },
});

export const generateBackgroundUploadUrl = mutation({
  args: { memberId: v.id("members") },
  returns: v.string(),
  handler: async (ctx, args) => {
    await requireMember(ctx, args.memberId);
    return await ctx.storage.generateUploadUrl();
  },
});

export const setBackground = mutation({
  args: { memberId: v.id("members"), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    if ((await ctx.storage.getMetadata(args.storageId)) === null) {
      throw new ConvexError("Das Bild wurde nicht hochgeladen.");
    }
    const group = await ctx.db.get("groups", me.groupId);
    if (group?.backgroundImage && group.backgroundImage !== args.storageId) {
      await ctx.storage.delete(group.backgroundImage);
    }
    await ctx.db.patch("groups", me.groupId, {
      backgroundImage: args.storageId,
    });
    return null;
  },
});

export const removeBackground = mutation({
  args: { memberId: v.id("members") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const group = await ctx.db.get("groups", me.groupId);
    if (group?.backgroundImage) {
      await ctx.storage.delete(group.backgroundImage);
    }
    await ctx.db.patch("groups", me.groupId, { backgroundImage: undefined });
    return null;
  },
});

export const addMember = mutation({
  args: { memberId: v.id("members"), name: v.string() },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    return await insertMember(ctx, me.groupId, args.name);
  },
});

/** Also used to leave a group, by passing the own id as `targetId`. */
export const removeMember = mutation({
  args: { memberId: v.id("members"), targetId: v.id("members") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const target = await ctx.db.get("members", args.targetId);
    if (target === null || target.groupId !== me.groupId) {
      throw new ConvexError("Dieses Mitglied wurde nicht gefunden.");
    }
    if (target.removedAt !== undefined) return;
    const members = await listMembers(ctx, me.groupId);
    if (members.filter((m) => m.removedAt === undefined).length === 1) {
      throw new ConvexError("Das letzte Mitglied kann nicht entfernt werden.");
    }
    await ctx.db.patch("members", target._id, { removedAt: Date.now() });
  },
});
