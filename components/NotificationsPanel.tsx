"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

type Notification = {
  id: string;
  type: string;
  payload: Record<string, string>;
  created_at: string;
  read_at?: string | null;
};

export function NotificationsPanel({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10);
    if (data) setItems(data as Notification[]);
  }, [supabase, userId]);

  const markRead = useCallback(
    async (id: string) => {
      await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    },
    [supabase],
  );

  useEffect(() => {
    const timeout = setTimeout(() => {
      load();
    }, 0);
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => load(),
      )
      .subscribe();

    return () => {
      clearTimeout(timeout);
      supabase.removeChannel(channel);
    };
  }, [load, supabase, userId]);

  return (
    <div className="glass-card p-4">
      <h3 className="mb-3 text-lg font-semibold">Realtime Notifications</h3>
      <div className="space-y-2">
        {items.length === 0 && <p className="text-sm text-slate-400">No notifications yet.</p>}
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{item.type}</p>
              {!item.read_at && (
                <button onClick={() => void markRead(item.id)} className="text-xs text-slate-300 underline underline-offset-4">
                  Mark read
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400">{new Date(item.created_at).toLocaleString()}</p>
            {item.type === "game_invite" && item.payload?.gameId && (
              <div className="mt-2">
                <Link className="btn-primary inline-block text-xs" href={`/play/${item.payload.gameId}`}>
                  Open match
                </Link>
              </div>
            )}
            {item.type === "tournament_invite" && item.payload?.tournamentId && (
              <div className="mt-2">
                <Link
                  className="btn-secondary inline-block text-xs"
                  href={`/tournament?tournamentId=${encodeURIComponent(item.payload.tournamentId)}&focus=invites`}
                >
                  View tournament
                </Link>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
