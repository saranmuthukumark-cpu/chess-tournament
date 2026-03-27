import { redirect } from "next/navigation";
import { TopNav } from "@/components/TopNav";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/profile";
import { FriendsHub } from "@/components/FriendsHub";

export default async function FriendsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");
  const profileState = await ensureUserProfile(supabase, user);
  if (profileState.requiresSetup) redirect("/setup");

  return (
    <div className="flex-1">
      <TopNav />
      <main className="mx-auto max-w-7xl p-3 sm:p-4">
        <div className="mb-4">
          <h1 className="text-3xl font-bold">Friends</h1>
          <p className="text-slate-300">Add friends by User ID, accept requests, and challenge to a match.</p>
        </div>
        <FriendsHub currentUserId={user.id} />
      </main>
    </div>
  );
}

