import type { User } from "@supabase/supabase-js";
import { buildShareableUserId } from "@/lib/utils";

type UserProfileRow = {
  id: string;
  username: string;
  user_id: string;
  elo_rating: number;
};

type MaybeSingleResult = {
  data: UserProfileRow | null;
  error?: { code?: string; message: string } | null;
};

type MinimalUsersClient = {
  from: (table: "users") => {
    select: (columns: string) => {
      eq: (column: "id", value: string) => {
        maybeSingle: () => Promise<MaybeSingleResult>;
      };
    };
    insert: (payload: { id: string; username: string; user_id: string }) => {
      select: (columns: string) => {
        single: () => Promise<{ data: UserProfileRow | null; error: { code?: string; message: string } | null }>;
      };
    };
  };
};

export type EnsureUserProfileResult = {
  profile: UserProfileRow | null;
  requiresSetup: boolean;
  errorMessage?: string;
};

function isMissingTableError(error?: { code?: string; message: string } | null) {
  if (!error) return false;
  const msg = error.message.toLowerCase();
  return error.code === "PGRST205" || msg.includes("could not find the table") || msg.includes("schema cache");
}

export async function ensureUserProfile(supabase: unknown, user: User) {
  const client = supabase as MinimalUsersClient;
  const existing = await client
    .from("users")
    .select("id, username, user_id, elo_rating")
    .eq("id", user.id)
    .maybeSingle();

  if (existing.data) {
    return { profile: existing.data, requiresSetup: false } satisfies EnsureUserProfileResult;
  }

  if (isMissingTableError(existing.error)) {
    return {
      profile: null,
      requiresSetup: true,
      errorMessage: existing.error?.message,
    } satisfies EnsureUserProfileResult;
  }

  const candidateBase =
    (typeof user.user_metadata?.username === "string" && user.user_metadata.username) ||
    user.email?.split("@")[0] ||
    "chess";

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const userId = buildShareableUserId(candidateBase);
    const insertResult = await client
      .from("users")
      .insert({
        id: user.id,
        username: candidateBase,
        user_id: userId,
      })
      .select("id, username, user_id, elo_rating")
      .single();

    if (!insertResult.error) {
      return { profile: insertResult.data, requiresSetup: false } satisfies EnsureUserProfileResult;
    }

    if (isMissingTableError(insertResult.error)) {
      return {
        profile: null,
        requiresSetup: true,
        errorMessage: insertResult.error.message,
      } satisfies EnsureUserProfileResult;
    }

    if (insertResult.error.code !== "23505") {
      throw new Error(insertResult.error.message);
    }
  }

  throw new Error("Could not allocate unique user_id. Please retry.");
}
