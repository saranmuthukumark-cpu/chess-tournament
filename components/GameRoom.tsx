"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { createClient } from "@/lib/supabase/client";
import { applyMove, normalizeFen, START_FEN } from "@/lib/chess/engine";
import { calculateElo } from "@/lib/chess/elo";
import { ChessBoard } from "@/components/ChessBoard";
import { toast } from "sonner";
import { motion } from "framer-motion";

type GameRow = {
  id: string;
  player_white: string | null;
  player_black: string | null;
  game_state: string;
  moves: string;
  status: "waiting" | "active" | "completed" | "draw";
  winner: string | null;
  last_move_at: string | null;
  suspicion_score: number;
  mode: "blitz" | "rapid" | "classical";
};

const MODE_SECONDS = { blitz: 300, rapid: 900, classical: 1800 };

export function GameRoom({ gameId, currentUserId }: { gameId: string; currentUserId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [game, setGame] = useState<GameRow | null>(null);
  const [whiteTime, setWhiteTime] = useState(300);
  const [blackTime, setBlackTime] = useState(300);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const chess = useMemo(() => {
    if (!game) return null;
    try {
      return new Chess(normalizeFen(game.game_state));
    } catch {
      return new Chess(START_FEN);
    }
  }, [game]);
  const turn = chess?.turn();
  const isWhite = game?.player_white === currentUserId;
  const canMove =
    !!game &&
    game.status === "active" &&
    ((isWhite && turn === "w") || (!isWhite && game.player_black === currentUserId && turn === "b"));

  const fetchGame = useCallback(async () => {
    const { data, error } = await supabase.from("games").select("*").eq("id", gameId).single();
    if (!error && data) {
      const row = data as GameRow;
      setGame(row);
      if (row.game_state === "start") {
        void supabase.from("games").update({ game_state: START_FEN }).eq("id", row.id);
      }
      const mode = (data as GameRow).mode || "blitz";
      setWhiteTime(MODE_SECONDS[mode]);
      setBlackTime(MODE_SECONDS[mode]);
    }
  }, [gameId, supabase]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      fetchGame();
    }, 0);
    const channel = supabase
      .channel(`game-${gameId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "games", filter: `id=eq.${gameId}` },
        (payload) => setGame(payload.new as GameRow),
      )
      .subscribe();

    return () => {
      clearTimeout(timeout);
      supabase.removeChannel(channel);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fetchGame, gameId, supabase]);

  useEffect(() => {
    if (!game || game.status !== "active") return;
    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      if (turn === "w") setWhiteTime((t) => Math.max(0, t - 1));
      else setBlackTime((t) => Math.max(0, t - 1));
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [turn, game]);

  const finishGame = async (winner: string | null, status: "completed" | "draw") => {
    if (!game) return;
    await supabase.from("games").update({ winner, status }).eq("id", game.id);
    if (!game.player_white || !game.player_black) return;

    const { data: players } = await supabase
      .from("users")
      .select("id, elo_rating")
      .in("id", [game.player_white, game.player_black]);

    if (!players || players.length !== 2) return;
    const white = players.find((p) => p.id === game.player_white);
    const black = players.find((p) => p.id === game.player_black);
    if (!white || !black) return;

    let whiteScore: 0 | 0.5 | 1 = 0.5;
    let blackScore: 0 | 0.5 | 1 = 0.5;
    if (winner === white.id) {
      whiteScore = 1;
      blackScore = 0;
    }
    if (winner === black.id) {
      whiteScore = 0;
      blackScore = 1;
    }

    await supabase.from("users").update({ elo_rating: calculateElo(white.elo_rating, black.elo_rating, whiteScore) }).eq("id", white.id);
    await supabase.from("users").update({ elo_rating: calculateElo(black.elo_rating, white.elo_rating, blackScore) }).eq("id", black.id);
  };

  const onDrop = (from: string, to: string, promotion?: "q" | "r" | "b" | "n") => {
    if (!game || !canMove) return false;
    const result = applyMove(game.game_state, from, to, promotion || "q");
    if (!result) return false;

    const nextStatus = result.isCheckmate
      ? "completed"
      : result.isDraw || result.isStalemate || result.isThreefoldRepetition || result.isDrawByFiftyMoves || result.isInsufficientMaterial
        ? "draw"
        : "active";

    const winner =
      nextStatus === "completed"
        ? (turn === "w" ? game.player_white : game.player_black)
        : null;

    void (async () => {
      const { error } = await supabase
        .from("games")
        .update({
          game_state: result.fen,
          moves: result.pgn,
          status: nextStatus,
          winner,
          last_move_at: new Date().toISOString(),
          suspicion_score:
            game.last_move_at && Date.now() - new Date(game.last_move_at).getTime() < 800
              ? game.suspicion_score + 1
              : game.suspicion_score,
        })
        .eq("id", game.id);

      if (error) {
        toast.error(error.message);
        return;
      }

      if (nextStatus === "draw" || nextStatus === "completed") {
        await finishGame(winner, nextStatus as "completed" | "draw");
        toast.success(nextStatus === "draw" ? "Game drawn" : "Checkmate!");
      }
    })();

    return true;
  };

  if (!game) return <div className="glass-card p-4">Loading game...</div>;

  const boardOrientation = isWhite ? "white" : "black";
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <motion.div
        className="glass-card p-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <ChessBoard fen={normalizeFen(game.game_state)} onDrop={onDrop} boardOrientation={boardOrientation} />
      </motion.div>
      <div className="space-y-4">
        <div className="glass-card p-4">
          <h4 className="font-semibold">Clock</h4>
          <p>White: {whiteTime}s</p>
          <p>Black: {blackTime}s</p>
        </div>
        <div className="glass-card p-4">
          <h4 className="font-semibold">Game State</h4>
          <p>Status: {game.status}</p>
          <p>Turn: {turn === "w" ? "White" : "Black"}</p>
          <p>Anti-cheat score: {game.suspicion_score}</p>
          <p className="mt-2 text-xs text-slate-400">PGN</p>
          <p className="max-h-56 overflow-auto text-sm">{game.moves || "No moves yet"}</p>
        </div>
      </div>
    </div>
  );
}
