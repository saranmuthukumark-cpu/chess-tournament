"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useSearchParams } from "next/navigation";

type Tournament = {
  id: string;
  name: string;
  type: "knockout" | "round_robin" | "swiss";
  time_mode?: "blitz" | "rapid" | "classical";
  starts_at?: string;
  created_by: string;
  status: "draft" | "active" | "completed" | "cancelled";
  created_at?: string;
};

export function TournamentPanel({ userId, shareableUserId }: { userId: string; shareableUserId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const searchParams = useSearchParams();
  const focus = searchParams.get("focus");
  const tournamentFromQuery = searchParams.get("tournamentId") || "";
  const invitesRef = useRef<HTMLDivElement | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<Tournament["type"]>("knockout");
  const [timeMode, setTimeMode] = useState<NonNullable<Tournament["time_mode"]>>("blitz");
  const [items, setItems] = useState<Tournament[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [myTournamentIds, setMyTournamentIds] = useState<Set<string>>(new Set());
  const [inviteTournamentId, setInviteTournamentId] = useState<string>("");
  const [inviteUserId, setInviteUserId] = useState<string>("");
  const [incomingInvites, setIncomingInvites] = useState<
    { id: string; tournament_id: string; sender_id: string; status: "pending" | "accepted" | "declined" | "cancelled"; created_at: string }[]
  >([]);
  const [sentInvites, setSentInvites] = useState<
    {
      id: string;
      tournament_id: string;
      receiver_id: string;
      status: "pending" | "accepted" | "declined" | "cancelled";
      created_at: string;
    }[]
  >([]);
  const [usersById, setUsersById] = useState<Record<string, { id: string; username: string; user_id: string }>>({});
  const [friends, setFriends] = useState<{ id: string; username: string; user_id: string }[]>([]);
  const [inviteFriendId, setInviteFriendId] = useState<string>("");

  const load = useCallback(async () => {
    const { data } = await supabase.from("tournaments").select("*").order("created_at", { ascending: false });
    if (data) setItems(data as Tournament[]);
  }, [supabase]);

  const loadMine = useCallback(async () => {
    const { data: mine } = await supabase
      .from("tournament_players")
      .select("tournament_id")
      .eq("user_id", userId);
    const joined = new Set<string>((mine ?? []).map((r) => (r as unknown as { tournament_id: string }).tournament_id));
    setMyTournamentIds(joined);
  }, [supabase, userId]);

  const loadFriends = useCallback(async () => {
    const { data, error } = await supabase
      .from("friends")
      .select("sender_id, receiver_id, status")
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .eq("status", "accepted");

    if (error) return;
    const rows = (data ?? []) as unknown as { sender_id: string; receiver_id: string; status: string }[];
    const friendIds = Array.from(
      new Set(rows.map((r) => (r.sender_id === userId ? r.receiver_id : r.sender_id))),
    );
    if (!friendIds.length) {
      setFriends([]);
      return;
    }
    const { data: u } = await supabase.from("users").select("id, username, user_id").in("id", friendIds);
    const list = (u ?? []) as unknown as { id: string; username: string; user_id: string }[];
    list.sort((a, b) => a.username.localeCompare(b.username));
    setFriends(list);
  }, [supabase, userId]);

  const loadCounts = useCallback(
    async (tournaments: Tournament[]) => {
      const next: Record<string, number> = {};
      await Promise.all(
        tournaments.map(async (t) => {
          const res = await supabase
            .from("tournament_players")
            .select("id", { count: "exact", head: true })
            .eq("tournament_id", t.id);
          next[t.id] = res.count ?? 0;
        }),
      );
      setCounts(next);
    },
    [supabase],
  );

  const loadInvites = useCallback(async () => {
    const { data } = await supabase
      .from("tournament_invites")
      .select("*")
      .order("created_at", { ascending: false });

    const list = (data ?? []) as unknown as {
      id: string;
      tournament_id: string;
      sender_id: string;
      receiver_id: string;
      status: "pending" | "accepted" | "declined" | "cancelled";
      created_at: string;
    }[];
    const incomingPending = list.filter((x) => x.receiver_id === userId && x.status === "pending");
    const outgoing = list.filter((x) => x.sender_id === userId && x.status === "pending");

    setIncomingInvites(
      incomingPending.map((x) => ({
        id: x.id,
        tournament_id: x.tournament_id,
        sender_id: x.sender_id,
        status: x.status,
        created_at: x.created_at,
      })),
    );
    setSentInvites(
      outgoing.map((x) => ({
        id: x.id,
        tournament_id: x.tournament_id,
        receiver_id: x.receiver_id,
        status: x.status,
        created_at: x.created_at,
      })),
    );

    const userIds = Array.from(
      new Set([
        ...incomingPending.map((x) => x.sender_id),
        ...outgoing.map((x) => x.receiver_id),
      ]),
    );
    if (userIds.length) {
      const { data: u } = await supabase.from("users").select("id, username, user_id").in("id", userIds);
      const map: Record<string, { id: string; username: string; user_id: string }> = {};
      (u ?? []).forEach((x) => {
        const row = x as unknown as { id: string; username: string; user_id: string };
        map[row.id] = row;
      });
      setUsersById(map);
    }
  }, [supabase, userId]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      load();
    }, 0);
    return () => clearTimeout(timeout);
  }, [load]);

  useEffect(() => {
    if (!items.length) return;
    const timeout = setTimeout(() => {
      void loadCounts(items);
    }, 0);
    return () => clearTimeout(timeout);
  }, [items, loadCounts]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadMine();
      void loadInvites();
      void loadFriends();
    }, 0);

    const channel = supabase
      .channel(`tournament-invites-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tournament_invites" }, () => void loadInvites())
      .on("postgres_changes", { event: "*", schema: "public", table: "tournament_players" }, () => void loadMine())
      .on("postgres_changes", { event: "*", schema: "public", table: "friends" }, () => void loadFriends())
      .subscribe();

    return () => {
      clearTimeout(timeout);
      supabase.removeChannel(channel);
    };
  }, [loadFriends, loadInvites, loadMine, supabase, userId]);

  useEffect(() => {
    if (!tournamentFromQuery) return;
    const timeout = setTimeout(() => {
      setInviteTournamentId(tournamentFromQuery);
    }, 0);
    if (focus === "invites") {
      setTimeout(() => invitesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
    return () => clearTimeout(timeout);
  }, [focus, tournamentFromQuery]);

  const create = async () => {
    const { data: created, error } = await supabase
      .from("tournaments")
      .insert({
      name,
      type,
      time_mode: timeMode,
      starts_at: new Date().toISOString(),
      created_by: userId,
      status: "draft",
      })
      .select("id")
      .single();
    if (error) toast.error(error.message);
    else {
      const tournamentId = (created as unknown as { id: string } | null)?.id;
      if (tournamentId) {
        await supabase.from("tournament_players").insert({ tournament_id: tournamentId, user_id: userId });
        setInviteTournamentId(tournamentId);
      }
      setName("");
      toast.success("Tournament created.");
      load();
      void loadMine();
    }
  };

  const join = async (tournamentId: string) => {
    const { error } = await supabase.from("tournament_players").insert({
      tournament_id: tournamentId,
      user_id: userId,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Joined tournament.");
      load();
    }
  };

  const invite = async () => {
    const typed = inviteUserId.trim().toUpperCase();
    const receiverId = inviteFriendId || "";
    if (!inviteTournamentId) return;
    if (!receiverId && !typed) return;

    let resolvedReceiverId = receiverId;
    if (!resolvedReceiverId) {
      const { data: receiver, error: lookupErr } = await supabase
        .from("users")
        .select("id")
        .eq("user_id", typed)
        .single();
      if (lookupErr || !receiver) {
        toast.error("User ID not found.");
        return;
      }
      resolvedReceiverId = (receiver as unknown as { id: string }).id;
    }

    const { error } = await supabase.from("tournament_invites").insert({
      tournament_id: inviteTournamentId,
      sender_id: userId,
      receiver_id: resolvedReceiverId,
      status: "pending",
    });

    if (error) toast.error(error.message);
    else {
      await supabase.from("notifications").insert({
        user_id: resolvedReceiverId,
        type: "tournament_invite",
        payload: { tournamentId: inviteTournamentId, from: userId },
      });
      toast.success("Invite sent.");
      setInviteUserId("");
      setInviteFriendId("");
    }
  };

  const respondInvite = async (inviteId: string, tournamentId: string, action: "accepted" | "declined") => {
    const { error } = await supabase.from("tournament_invites").update({ status: action }).eq("id", inviteId);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (action === "accepted") {
      await supabase.from("tournament_players").insert({ tournament_id: tournamentId, user_id: userId });
      toast.success("Joined tournament.");
    } else {
      toast.success("Invite declined.");
    }
    void loadInvites();
    void loadMine();
  };

  const cancelSentInvite = async (inviteId: string) => {
    const { error } = await supabase.from("tournament_invites").update({ status: "cancelled" }).eq("id", inviteId);
    if (error) toast.error(error.message);
    else {
      toast.success("Invite cancelled.");
      void loadInvites();
    }
  };

  const cancel = async (tournamentId: string) => {
    const { error } = await supabase.from("tournaments").update({ status: "cancelled" }).eq("id", tournamentId);
    if (error) toast.error(error.message);
    else {
      toast.success("Tournament cancelled.");
      load();
    }
  };

  const timeLabel = (m?: Tournament["time_mode"]) => {
    if (m === "rapid") return "Rapid • 15 min";
    if (m === "classical") return "Classical • 30 min";
    return "Blitz • 5 min";
  };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold">Create tournament</h3>
            <p className="text-sm text-slate-300">Pick a format and time control. Invite friends to join.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
            Your User ID: <span className="font-semibold">{shareableUserId || "—"}</span>
          </div>
        </div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tournament name"
          className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100 placeholder:text-slate-400"
        />
        <div className="grid gap-3 md:grid-cols-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Tournament["type"])}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100"
          >
            <option value="knockout">Knockout</option>
            <option value="round_robin">Round robin</option>
            <option value="swiss">Swiss</option>
          </select>
          <select
            value={timeMode}
            onChange={(e) => setTimeMode(e.target.value as typeof timeMode)}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100"
          >
            <option value="blitz">Blitz (5 min)</option>
            <option value="rapid">Rapid (15 min)</option>
            <option value="classical">Classical (30 min)</option>
          </select>
        </div>
        <button onClick={create} className="btn-primary">
          Create
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
        <div className="glass-card p-5">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h3 className="text-xl font-bold">My tournaments</h3>
              <p className="text-sm text-slate-300">Created by you or joined by you.</p>
            </div>
          </div>
          <div className="space-y-2">
            {items
              .filter((t) => t.created_by === userId || myTournamentIds.has(t.id))
              .map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <div>
                    <p className="text-lg font-bold">{item.name}</p>
                    <p className="text-sm text-slate-300">
                      {item.type} • {timeLabel(item.time_mode)} • Players:{" "}
                      <span className="font-semibold text-slate-100">{counts[item.id] ?? 0}</span>
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">{item.status}</span>
                </div>
              ))}
            {items.filter((t) => t.created_by === userId || myTournamentIds.has(t.id)).length === 0 && (
              <p className="text-sm text-slate-300">No tournaments yet. Create one or accept an invite.</p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="glass-card space-y-3 p-5">
            <h3 className="text-xl font-bold">Invite a friend</h3>
            <p className="text-sm text-slate-300">Invite from your friends list (or by User ID).</p>
            <select
              value={inviteTournamentId}
              onChange={(e) => setInviteTournamentId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100"
            >
              <option value="">Select tournament</option>
              {items
                .filter((t) => t.created_by === userId)
                .filter((t) => t.status !== "cancelled" && t.status !== "completed")
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({timeLabel(t.time_mode)})
                  </option>
                ))}
            </select>
            <select
              value={inviteFriendId}
              onChange={(e) => setInviteFriendId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100"
            >
              <option value="">Select friend (from Friends tab)</option>
              {friends.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.username} ({f.user_id})
                </option>
              ))}
            </select>
            <input
              value={inviteUserId}
              onChange={(e) => setInviteUserId(e.target.value)}
              placeholder="Friend User ID (e.g. CHESS1234)"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-100 placeholder:text-slate-400"
            />
            <button onClick={invite} className="btn-primary">
              Send Invite
            </button>
          </div>

          <div ref={invitesRef} className="glass-card p-5">
            <h3 className="text-xl font-bold">Incoming invites</h3>
            {incomingInvites.length === 0 ? (
              <p className="mt-2 text-sm text-slate-300">No pending invites.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {incomingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className={[
                      "rounded-2xl border border-white/10 bg-white/5 p-4",
                      inv.tournament_id === tournamentFromQuery ? "ring-2 ring-emerald-400/30" : "",
                    ].join(" ")}
                  >
                    <p className="font-bold">
                      {items.find((t) => t.id === inv.tournament_id)?.name ?? "Tournament"}
                    </p>
                    <p className="text-sm text-slate-300">
                      From:{" "}
                      <span className="font-semibold text-slate-100">
                        {usersById[inv.sender_id]?.username ?? "Player"}
                      </span>{" "}
                      • {usersById[inv.sender_id]?.user_id ?? inv.sender_id.slice(0, 8)}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => respondInvite(inv.id, inv.tournament_id, "accepted")}
                        className="btn-primary text-sm"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => respondInvite(inv.id, inv.tournament_id, "declined")}
                        className="btn-secondary text-sm"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card p-5">
            <h3 className="text-xl font-bold">Sent invites</h3>
            {sentInvites.length === 0 ? (
              <p className="mt-2 text-sm text-slate-300">No pending invites sent.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {sentInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className={[
                      "flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4",
                      inv.tournament_id === tournamentFromQuery ? "ring-2 ring-emerald-400/20" : "",
                    ].join(" ")}
                  >
                    <div>
                      <p className="font-bold">
                        {items.find((t) => t.id === inv.tournament_id)?.name ?? "Tournament"}
                      </p>
                      <p className="text-sm text-slate-300">
                        To:{" "}
                        <span className="font-semibold text-slate-100">
                          {usersById[inv.receiver_id]?.username ?? "Player"}
                        </span>{" "}
                        • {usersById[inv.receiver_id]?.user_id ?? inv.receiver_id.slice(0, 8)}
                      </p>
                    </div>
                    <button onClick={() => cancelSentInvite(inv.id)} className="btn-secondary text-sm">
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="glass-card p-5">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h3 className="text-xl font-bold">Available tournaments</h3>
            <p className="text-sm text-slate-300">Player count and time control are shown below.</p>
          </div>
        </div>
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4"
            >
              <div>
                <p className="text-lg font-bold">{item.name}</p>
                <p className="text-sm text-slate-300">
                  {item.type} • {timeLabel(item.time_mode)} • Players:{" "}
                  <span className="font-semibold text-slate-100">{counts[item.id] ?? 0}</span>
                </p>
                <p className="text-xs text-slate-400">
                  Status: {item.status}
                  {item.starts_at ? ` • Starts: ${new Date(item.starts_at).toLocaleString()}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {item.created_by === userId && item.status !== "cancelled" && item.status !== "completed" && (
                  <button onClick={() => cancel(item.id)} className="btn-secondary text-sm">
                    Cancel
                  </button>
                )}
                <button
                  onClick={() => join(item.id)}
                  className="btn-primary text-sm"
                  disabled={item.status === "cancelled" || item.status === "completed"}
                >
                  Join
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
