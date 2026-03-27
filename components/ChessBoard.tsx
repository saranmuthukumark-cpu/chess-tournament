"use client";

import { useMemo, useState } from "react";
import { Chessboard } from "react-chessboard";
import { getLegalMovesBySquare } from "@/lib/chess/engine";

type Props = {
  fen: string;
  onDrop: (from: string, to: string, promotion?: "q" | "r" | "b" | "n") => boolean;
  boardOrientation?: "white" | "black";
};

export function ChessBoard({ fen, onDrop, boardOrientation = "white" }: Props) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const legalDestinations = useMemo(
    () => (selectedSquare ? getLegalMovesBySquare(fen, selectedSquare) : []),
    [fen, selectedSquare],
  );

  const customSquareStyles = Object.fromEntries(
    legalDestinations.map((square) => [
      square,
      { boxShadow: "inset 0 0 0 4px rgba(99,102,241,0.55)" },
    ]),
  );

  return (
    <Chessboard
      options={{
        position: fen,
        boardOrientation,
        onPieceDrop: ({ sourceSquare, targetSquare, piece }) => {
          if (!sourceSquare || !targetSquare) return false;
          const promotion = piece?.pieceType?.charAt(1)?.toLowerCase() as "q" | "r" | "b" | "n" | undefined;
          return onDrop(sourceSquare, targetSquare, promotion);
        },
        darkSquareStyle: { backgroundColor: "#2f6f44" },
        lightSquareStyle: { backgroundColor: "#e7f0d4" },
        squareStyles: customSquareStyles,
        onSquareClick: ({ square }) => setSelectedSquare(square),
        allowDrawingArrows: true,
        showNotation: true,
        animationDurationInMs: 180,
        showAnimations: true,
      }}
    />
  );
}
