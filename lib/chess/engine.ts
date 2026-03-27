import { Chess, Square } from "chess.js";

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function normalizeFen(fen: string) {
  return fen === "start" ? START_FEN : fen;
}

export function getLegalMovesBySquare(fen: string, square: string) {
  const chess = new Chess(normalizeFen(fen));
  return chess
    .moves({ square: square as Square, verbose: true })
    .map((m) => m.to);
}

export function applyMove(fen: string, from: string, to: string, promotion = "q") {
  const chess = new Chess(normalizeFen(fen));
  const result = chess.move({
    from: from as Square,
    to: to as Square,
    promotion: promotion as "q" | "r" | "b" | "n",
  });

  if (!result) {
    return null;
  }

  return {
    fen: chess.fen(),
    pgn: chess.pgn(),
    moveSan: result.san,
    turn: chess.turn(),
    isCheck: chess.inCheck(),
    isCheckmate: chess.isCheckmate(),
    isStalemate: chess.isStalemate(),
    isThreefoldRepetition: chess.isThreefoldRepetition(),
    isDrawByFiftyMoves: chess.isDrawByFiftyMoves(),
    isInsufficientMaterial: chess.isInsufficientMaterial(),
    isDraw: chess.isDraw(),
  };
}
