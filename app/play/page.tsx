import { redirect } from "next/navigation";
import Link from "next/link";
import { TopNav } from "@/components/TopNav";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/profile";
import { START_FEN } from "@/lib/chess/engine";

export default async function PlayPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");
  const profileState = await ensureUserProfile(supabase, user);
  if (profileState.requiresSetup) redirect("/setup");

  const { data: waiting } = await supabase.from("games").select("*").eq("status", "waiting").limit(1).maybeSingle();

  let targetGameId: string | null = null;
  if (waiting && waiting.player_white !== user.id) {
    await supabase
      .from("games")
      .update({ player_black: user.id, status: "active" })
      .eq("id", waiting.id);
    targetGameId = waiting.id;
  } else {
    const { data: created } = await supabase
      .from("games")
      .insert({
        player_white: user.id,
        player_black: null,
        game_state: START_FEN,
        moves: "",
        status: "waiting",
        winner: null,
        mode: "blitz",
      })
      .select("id")
      .single();
    targetGameId = created?.id ?? null;
  }

  if (!targetGameId) {
    return (
      <div className="flex-1">
        <TopNav />
        <main className="mx-auto max-w-3xl p-4">
          <div className="glass-card space-y-3 p-6">
            <h1 className="text-2xl font-semibold">Game Setup Failed</h1>
            <p className="text-slate-300">Could not create/join a game room. Verify SQL schema and RLS policies.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1">
      <TopNav />
      <main className="mx-auto max-w-3xl p-3 sm:p-4">
        <div className="glass-card space-y-4 p-8 text-center">
          <h1 className="text-3xl font-bold">Matchmaking Ready</h1>
          <p className="text-slate-300">Your game room has been prepared.</p>
          <Link href={`/play/${targetGameId}`} className="btn-primary inline-block">
            Enter Game Room
          </Link>
        </div>
      </main>
    </div>
  );
}
