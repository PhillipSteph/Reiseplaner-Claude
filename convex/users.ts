import { getAuthUserId } from "@convex-dev/auth/server";
import { components } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireUserId } from "./model/access";
import { accentColor, colorScheme } from "./schema";

// Creates a `users` row for a new account and returns its id. Convex Auth
// calls this when someone signs up. To store profile fields, add them to the
// `users` table in `schema.ts` and set them here.
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", {});
  },
});

/** The signed-in account. */
export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const username = await ctx.runQuery(
      components.authUsername.public.getUsername,
      { userId },
    );
    const user = await ctx.db.get("users", userId);
    return {
      username,
      accent: user?.accent ?? "teal",
      colorScheme: user?.colorScheme ?? "system",
      backgroundImage: user?.backgroundImage ?? null,
    };
  },
});

export const setAccent = mutation({
  args: { accent: accentColor },
  returns: v.null(),
  handler: async (ctx, { accent }) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch("users", userId, { accent });
    return null;
  },
});

export const setColorScheme = mutation({
  args: { colorScheme },
  returns: v.null(),
  handler: async (ctx, { colorScheme }) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch("users", userId, { colorScheme });
    return null;
  },
});

export const generateBackgroundUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireUserId(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const setBackground = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const userId = await requireUserId(ctx);
    if ((await ctx.storage.getMetadata(storageId)) === null) {
      throw new ConvexError("Das Bild wurde nicht hochgeladen.");
    }
    const user = await ctx.db.get("users", userId);
    if (user?.backgroundImage && user.backgroundImage !== storageId) {
      await ctx.storage.delete(user.backgroundImage);
    }
    await ctx.db.patch("users", userId, { backgroundImage: storageId });
    return null;
  },
});

export const removeBackground = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const user = await ctx.db.get("users", userId);
    if (user?.backgroundImage) {
      await ctx.storage.delete(user.backgroundImage);
    }
    await ctx.db.patch("users", userId, { backgroundImage: undefined });
    return null;
  },
});
