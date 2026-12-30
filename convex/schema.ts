import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const expenseCategory = v.union(
  v.literal("accommodation"),
  v.literal("transport"),
  v.literal("food"),
  v.literal("activities"),
  v.literal("shopping"),
  v.literal("other"),
);

export const accentColor = v.union(
  v.literal("teal"),
  v.literal("blue"),
  v.literal("violet"),
  v.literal("rose"),
  v.literal("orange"),
  v.literal("green"),
);

export const colorScheme = v.union(
  v.literal("system"),
  v.literal("light"),
  v.literal("dark"),
);

// What one person pays of an expense, in cents. Only set for individual splits.
export const expenseShare = v.object({
  memberId: v.id("members"),
  cents: v.number(),
});

export const checklistItem = v.object({
  id: v.string(),
  text: v.string(),
  done: v.boolean(),
});

export default defineSchema({
  // Accounts created by Convex Auth. Appearance is per account.
  users: defineTable({
    accent: v.optional(accentColor),
    colorScheme: v.optional(colorScheme),
  }),

  groups: defineTable({
    name: v.string(),
    destination: v.string(),
    // Calendar days as "YYYY-MM-DD", independent of time zones.
    startDate: v.string(),
    endDate: v.string(),
    // IANA name of the destination, e.g. "Asia/Tokyo".
    timeZone: v.optional(v.string()),
    // Shown as the background of the dashboard card.
    backgroundImage: v.optional(v.id("_storage")),
    inviteCode: v.string(),
  }).index("by_inviteCode", ["inviteCode"]),

  // One document per person per group.
  members: defineTable({
    groupId: v.id("groups"),
    name: v.string(),
    // Unset for people added by name, until someone claims them with an account.
    userId: v.optional(v.id("users")),
    // Members are never hard-deleted, so that old expenses stay correct.
    removedAt: v.optional(v.number()),
  })
    .index("by_groupId", ["groupId"])
    .index("by_userId_and_groupId", ["userId", "groupId"]),

  expenses: defineTable({
    groupId: v.id("groups"),
    title: v.string(),
    // Integer euro cents (12,34 € = 1234).
    amountCents: v.number(),
    date: v.string(), // "YYYY-MM-DD"
    category: v.optional(expenseCategory),
    paidBy: v.id("members"),
    // Split equally between these members, unless `shares` is set.
    participantIds: v.array(v.id("members")),
    shares: v.optional(v.array(expenseShare)),
  }).index("by_groupId_and_date", ["groupId", "date"]),

  // Money paid back from one member to another, outside of the app.
  settlements: defineTable({
    groupId: v.id("groups"),
    fromId: v.id("members"),
    toId: v.id("members"),
    amountCents: v.number(),
    date: v.string(), // "YYYY-MM-DD"
  }).index("by_groupId_and_date", ["groupId", "date"]),

  events: defineTable({
    groupId: v.id("groups"),
    title: v.string(),
    // Local time as "YYYY-MM-DDTHH:mm" in `timeZone`.
    startsAt: v.string(),
    // Same format and time zone as `startsAt`. Unset for single moments.
    endsAt: v.optional(v.string()),
    // Only set if it differs from the group's time zone.
    timeZone: v.optional(v.string()),
    location: v.optional(v.string()),
    description: v.optional(v.string()),
  }).index("by_groupId_and_startsAt", ["groupId", "startsAt"]),

  notes: defineTable({
    groupId: v.id("groups"),
    title: v.string(),
    content: v.optional(v.string()),
    items: v.array(checklistItem),
  }).index("by_groupId", ["groupId"]),
});
