export type GameMode = "blitz" | "rapid" | "classical";

export type FriendRequestStatus = "pending" | "accepted" | "rejected";

export type TournamentType = "knockout" | "round_robin" | "swiss";

export type AppUser = {
  id: string;
  username: string;
  user_id: string;
  avatar_url: string | null;
  elo_rating: number;
};

export type DBGame = {
  id: string;
  player_white: string | null;
  player_black: string | null;
  game_state: string;
  moves: string;
  status: "waiting" | "active" | "completed" | "draw";
  winner: string | null;
  mode: GameMode;
};
