"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import Link from "next/link";

type FriendItem = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "rejected";
  created_at?: string;
};

type UserMini = {
  id: string;
  username: string;
  user_id: string;
  elo_rating: number;
};

export function FriendList({ currentUserId }: { currentUserId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [friendUserId, setFriendUserId] = useState("");
  const [requests, setRequests] = useState<FriendItem[]>([]);
  const [usersById, setUsersById] = useState<Record<string, UserMini>>({});

  const fetchRequests = useCallback(async () => {
    const { data, error } = await supabase
      .from("friends")
      .select("*")
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order("created_at", { ascending: false });
    if (error) {
      toast.error(error.message);
      return;
    }
    const list = (data ?? []) as FriendItem[];
    setRequests(list);

    const ids = Array.from(new Set(list.flatMap((r) => [r.sender_id, r.receiver_id]).filter((x) => x !== currentUserId)));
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
    const timeout = setTimeout(() => {
      fetchRequests();
    }, 0);
    const channel = supabase
      .channel(`friends-${currentUserId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "friends" },
        async () => fetchRequests(),
      )
      .subscribe();

    return () => {
      clearTimeout(timeout);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, fetchRequests, supabase]);

  const sendRequest = async () => {
    const { data: receiver, error: lookupErr } = await supabase
      .from("users")
      .select("id")
      .eq("user_id", friendUserId.trim().toUpperCase())
      .single();

    if (lookupErr || !receiver) {
      toast.error("User ID not found.");
      return;
    }

    const { error } = await supabase.from("friends").insert({
      sender_id: currentUserId,
      receiver_id: receiver.id,
      status: "pending",
    });

    if (error) toast.error(error.message);
    else toast.success("Friend request sent.");
  };

  const respond = async (id: string, status: "accepted" | "rejected") => {
    const { error } = await supabase.from("friends").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else toast.success(`Request ${status}.`);
  };

  const cancel = async (id: string) => {
    const { error } = await supabase.from("friends").delete().eq("id", id);
    if (error) toast.error(error.message);
    else toast.success("Request cancelled.");
  };

  const incoming = requests.filter((r) => r.receiver_id === currentUserId && r.status === "pending");
  const outgoing = requests.filter((r) => r.sender_id === currentUserId && r.status === "pending");

  return (
    <div className="glass-card space-y-4 p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Friends</h3>
          <p className="text-sm text-slate-300">
            Add via User ID. See all details in the{" "}
            <Link className="underline decoration-white/20 underline-offset-4 hover:decoration-white/40" href="/friends">
              Friends tab
            </Link>
            .
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <input
          value={friendUserId}
          onChange={(e) => setFriendUserId(e.target.value)}
          placeholder="Enter friend user_id"
          className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100 placeholder:text-slate-400"
        />
        <button onClick={sendRequest} className="btn-primary">
          Add
        </button>
      </div>

      <div className="space-y-2">
        {incoming.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="mb-2 text-sm font-semibold">Incoming</p>
            <div className="space-y-2">
              {incoming.map((req) => {
                const other = usersById[req.sender_id];
                return (
                  <div key={req.id} className="rounded-xl border border-white/10 p-3 text-sm">
                    <p className="font-semibold">{other?.username ?? "Someone"}</p>
                    <p className="text-xs text-slate-300">
                      User ID: <span className="font-semibold text-slate-100">{other?.user_id ?? req.sender_id.slice(0, 8)}</span>
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => respond(req.id, "accepted")} className="btn-primary text-sm">
                        Accept
                      </button>
                      <button onClick={() => respond(req.id, "rejected")} className="btn-secondary text-sm">
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {outgoing.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="mb-2 text-sm font-semibold">Sent</p>
            <div className="space-y-2">
              {outgoing.map((req) => {
                const other = usersById[req.receiver_id];
                return (
                  <div key={req.id} className="flex items-center justify-between rounded-xl border border-white/10 p-3 text-sm">
                    <div>
                      <p className="font-semibold">{other?.username ?? "Player"}</p>
                      <p className="text-xs text-slate-300">
                        User ID:{" "}
                        <span className="font-semibold text-slate-100">
                          {other?.user_id ?? req.receiver_id.slice(0, 8)}
                        </span>
                      </p>
                    </div>
                    <button onClick={() => cancel(req.id)} className="btn-secondary text-sm">
                      Cancel
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
