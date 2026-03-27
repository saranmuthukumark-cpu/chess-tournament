"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { START_FEN } from "@/lib/chess/engine";

type FriendRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
};

type UserMini = {
  id: string;
  username: string;
  user_id: string;
  elo_rating: number;
};

export function FriendsHub({ currentUserId }: { currentUserId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [friendUserId, setFriendUserId] = useState("");
  const [rows, setRows] = useState<FriendRow[]>([]);
  const [usersById, setUsersById] = useState<Record<string, UserMini>>({});

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("friends")
      .select("*")
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      return;
    }
    const list = (data ?? []) as FriendRow[];
    setRows(list);

    const ids = Array.from(
      new Set(list.flatMap((r) => [r.sender_id, r.receiver_id]).filter((id) => id !== currentUserId)),
    );
    if (ids.length) {
      const { data: u } = await supabase.from("users").select("id, username, user_id, elo_rating").in("id", ids);
      const map: Record<string, UserMini> = {};
      (u ?? []).forEach((x) => {
        const user = x as unknown as UserMini;
        map[user.id] = user;
      });
      setUsersById(map);
    }
  }, [currentUserId, supabase]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    const channel = supabase
      .channel(`friends-${currentUserId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "friends" }, () => void load())
      .subscribe();
    return () => {
      clearTimeout(t);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, load, supabase]);

  const sendRequest = async () => {
    const trimmed = friendUserId.trim().toUpperCase();
    if (!trimmed) return;
    const { data: receiver, error: lookupErr } = await supabase
      .from("users")
      .select("id")
      .eq("user_id", trimmed)
      .single();

    if (lookupErr || !receiver) {
      toast.error("User ID not found.");
      return;
    }

    const { error } = await supabase.from("friends").insert({
      sender_id: currentUserId,
      receiver_id: (receiver as unknown as { id: string }).id,
      status: "pending",
    });

    if (error) toast.error(error.message);
    else {
      toast.success("Friend request sent.");
      setFriendUserId("");
    }
  };

  const respond = async (id: string, status: "accepted" | "rejected") => {
    const { error } = await supabase.from("friends").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else toast.success(status === "accepted" ? "Friend request accepted." : "Request rejected.");
  };

  const challenge = async (opponentId: string) => {
    const { data: game, error } = await supabase
      .from("games")
      .insert({
        player_white: currentUserId,
        player_black: opponentId,
        game_state: START_FEN,
        moves: "",
        status: "active",
        winner: null,
        mode: "blitz",
      })
      .select("id")
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    const gameId = (game as unknown as { id: string } | null)?.id;
    if (!gameId) {
      toast.error("Game creation failed.");
      return;
    }

    await supabase.from("notifications").insert({
      user_id: opponentId,
      type: "game_invite",
      payload: { gameId, from: currentUserId },
    });

    toast.success("Challenge sent. Opening game room…");
    router.push(`/play/${gameId}`);
  };

  const pendingIncoming = rows.filter((r) => r.receiver_id === currentUserId && r.status === "pending");
  const accepted = rows.filter((r) => r.status === "accepted");

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="space-y-4">
        <div className="glass-card space-y-3 p-5">
          <h2 className="text-xl font-bold">Add a friend</h2>
          <div className="flex gap-2">
            <input
              value={friendUserId}
              onChange={(e) => setFriendUserId(e.target.value)}
              placeholder="Enter friend User ID (e.g. CHESS1234)"
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100 placeholder:text-slate-400"
            />
            <button onClick={sendRequest} className="btn-primary">
              Send
            </button>
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold">Your friends</h2>
            <Link href="/play" className="btn-secondary text-sm">
              Quick Match
            </Link>
          </div>

          {accepted.length === 0 ? (
            <p className="text-sm text-slate-300">No friends yet. Add someone by User ID above.</p>
          ) : (
            <div className="space-y-2">
              {accepted.map((r) => {
                const otherId = r.sender_id === currentUserId ? r.receiver_id : r.sender_id;
                const other = usersById[otherId];
                return (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3">
                    <div>
                      <p className="font-semibold">{other?.username ?? "Friend"}</p>
                      <p className="text-xs text-slate-300">
                        {other?.user_id ?? otherId.slice(0, 8)} • ELO {other?.elo_rating ?? 1200}
                      </p>
                    </div>
                    <button onClick={() => challenge(otherId)} className="btn-primary text-sm">
                      Challenge
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <aside className="space-y-4">
        <div className="glass-card p-5">
          <h2 className="text-xl font-bold">Incoming requests</h2>
          {pendingIncoming.length === 0 ? (
            <p className="text-sm text-slate-300">No pending requests.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {pendingIncoming.map((r) => {
                const other = usersById[r.sender_id];
                return (
                  <div key={r.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <p className="font-semibold">{other?.username ?? "Someone"}</p>
                    <p className="text-xs text-slate-300">{other?.user_id ?? r.sender_id.slice(0, 8)}</p>
                    <div className="mt-3 flex gap-2">
                      <button onClick={() => respond(r.id, "accepted")} className="btn-primary text-sm">
                        Accept
                      </button>
                      <button onClick={() => respond(r.id, "rejected")} className="btn-secondary text-sm">
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

