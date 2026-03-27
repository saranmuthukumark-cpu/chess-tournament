import { redirect } from "next/navigation";
import { TopNav } from "@/components/TopNav";
import { TournamentPanel } from "@/components/TournamentPanel";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/profile";

export default async function TournamentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");
  const profileState = await ensureUserProfile(supabase, user);
  if (profileState.requiresSetup) redirect("/setup");
  const shareableUserId = profileState.profile?.user_id ?? "";

  return (
    <div className="flex-1">
      <TopNav />
      <main className="mx-auto max-w-5xl p-3 sm:p-4">
        <div className="mb-4 space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight">Tournaments</h1>
          <p className="text-slate-300">
            Create events with time controls, invite friends, and compete for the top spot.
          </p>
        </div>
        <TournamentPanel userId={user.id} shareableUserId={shareableUserId} />
      </main>
    </div>
  );
}
