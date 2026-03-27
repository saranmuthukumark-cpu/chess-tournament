import { redirect } from "next/navigation";
import { TopNav } from "@/components/TopNav";
import { GameRoom } from "@/components/GameRoom";
import { createClient } from "@/lib/supabase/server";

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");

  return (
    <div className="flex-1">
      <TopNav />
      <main className="mx-auto max-w-7xl p-3 sm:p-4">
        <GameRoom gameId={gameId} currentUserId={user.id} />
      </main>
    </div>
  );
}
