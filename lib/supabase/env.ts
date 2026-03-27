const DEV_FALLBACK_URL = "http://127.0.0.1:54321";
const DEV_FALLBACK_KEY = "public-anon-key";

export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction && (!url || !publishableKey)) {
    throw new Error(
      "Missing Supabase env vars. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY.",
    );
  }

  return {
    url: url || DEV_FALLBACK_URL,
    publishableKey: publishableKey || DEV_FALLBACK_KEY,
  };
}
