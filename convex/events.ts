import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { DEFAULT_TIME_ZONE, toInstant } from "./model/time";
import { findMember, requireInGroup, requireMember } from "./model/access";
import {
  optionalText,
  requireDateTime,
  requireText,
  requireTimeZone,
} from "./model/validation";

const eventFields = {
  title: v.string(),
  startsAt: v.string(),
  endsAt: v.optional(v.string()),
  timeZone: v.optional(v.string()),
  location: v.optional(v.string()),
  description: v.optional(v.string()),
};

function validateEvent(args: {
  title: string;
  startsAt: string;
  endsAt?: string;
  timeZone?: string;
  location?: string;
  description?: string;
}) {
  const startsAt = requireDateTime(args.startsAt, "Der Zeitpunkt");
  const endsAt = args.endsAt
    ? requireDateTime(args.endsAt, "Das Ende")
    : undefined;
  if (endsAt !== undefined && endsAt < startsAt) {
    throw new ConvexError("Das Ende darf nicht vor dem Start liegen.");
  }
  return {
    title: requireText(args.title, "Der Titel"),
    startsAt,
    endsAt,
    timeZone: args.timeZone ? requireTimeZone(args.timeZone) : undefined,
    location: optionalText(args.location, "Der Ort", 200),
    description: optionalText(args.description, "Die Beschreibung"),
  };
}

export const list = query({
  args: {
    memberId: v.string(),
    // Current time in milliseconds, passed in so the query stays reactive.
    now: v.number(),
  },
  handler: async (ctx, args) => {
    const me = await findMember(ctx, args.memberId);
    if (me === null) return { upcoming: [], past: [] };
    const group = await ctx.db.get("groups", me.groupId);
    const groupZone = group?.timeZone ?? DEFAULT_TIME_ZONE;
    const events = await ctx.db
      .query("events")
      .withIndex("by_groupId_and_startsAt", (q) => q.eq("groupId", me.groupId))
      .collect();
    // Local times of different zones only compare as points in time. A
    // multi-day event counts as upcoming until it has ended.
    const sorted = events
      .map((event) => {
        const zone = event.timeZone ?? groupZone;
        return {
          event,
          instant: toInstant(event.startsAt, zone),
          endInstant: toInstant(event.endsAt ?? event.startsAt, zone),
        };
      })
      .sort((a, b) => a.instant - b.instant);
    return {
      upcoming: sorted
        .filter((e) => e.endInstant >= args.now)
        .map((e) => e.event),
      past: sorted
        .filter((e) => e.endInstant < args.now)
        .map((e) => e.event)
        .reverse(),
    };
  },
});

export const create = mutation({
  args: { memberId: v.id("members"), ...eventFields },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    return await ctx.db.insert("events", {
      groupId: me.groupId,
      ...validateEvent(args),
    });
  },
});

export const update = mutation({
  args: {
    memberId: v.id("members"),
    eventId: v.id("events"),
    ...eventFields,
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const event = requireInGroup(await ctx.db.get("events", args.eventId), me);
    await ctx.db.patch("events", event._id, validateEvent(args));
  },
});

export const remove = mutation({
  args: { memberId: v.id("members"), eventId: v.id("events") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx, args.memberId);
    const event = requireInGroup(await ctx.db.get("events", args.eventId), me);
    await ctx.db.delete("events", event._id);
  },
});
