import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TopNav } from "@/components/TopNav";
import { FriendList } from "@/components/FriendList";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { ensureUserProfile } from "@/lib/supabase/profile";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");

  const profileState = await ensureUserProfile(supabase, user);
  const profile = profileState.profile;
  if (profileState.requiresSetup) redirect("/setup");
  const { data: games } = await supabase
    .from("games")
    .select("id, status, created_at")
    .or(`player_white.eq.${user.id},player_black.eq.${user.id}`)
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <div className="flex-1">
      <TopNav />
      <main className="mx-auto grid max-w-7xl gap-4 p-3 sm:gap-6 sm:p-4 lg:grid-cols-[1fr_360px]">
        <section className="space-y-4">
          <div className="glass-card space-y-2 p-4 sm:p-6">
            <h1 className="text-2xl font-semibold">Welcome, {profile?.username ?? "Player"}</h1>
            <p className="text-slate-300">Your User ID: {profile?.user_id}</p>
            <p className="text-slate-300">ELO: {profile?.elo_rating ?? 1200}</p>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Link href="/play" className="btn-primary">
                Quick Play
              </Link>
              <Link href="/tournament" className="btn-secondary">
                Tournaments
              </Link>
            </div>
          </div>

          <div className="glass-card p-4 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold">Recent Games</h2>
            <div className="space-y-2">
              {games?.map((game) => (
                <Link
                  key={game.id}
                  href={`/play/${game.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-700 p-3 text-sm hover:border-slate-500"
                >
                  <span>{game.id.slice(0, 8)}</span>
                  <span className="text-slate-400">{game.status}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="glass-card p-4 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold">Learning & Strategy</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-700 p-4">
                <p className="font-medium">Openings</p>
                <p className="text-sm text-slate-400">Sicilian, Ruy Lopez, Queen&apos;s Gambit ideas.</p>
              </div>
              <div className="rounded-xl border border-slate-700 p-4">
                <p className="font-medium">Tactics</p>
                <p className="text-sm text-slate-400">Forks, pins, skewers with mini examples.</p>
              </div>
              <div className="rounded-xl border border-slate-700 p-4">
                <p className="font-medium">Endgames</p>
                <p className="text-sm text-slate-400">King and pawn, rook endings, opposition.</p>
              </div>
            </div>
          </div>
        </section>

        <div className="space-y-4">
          <FriendList currentUserId={user.id} />
          <NotificationsPanel userId={user.id} />
        </div>
      </main>
    </div>
  );
}
