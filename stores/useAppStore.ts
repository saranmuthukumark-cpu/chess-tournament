"use client";

import { create } from "zustand";
import type { AppUser, DBGame } from "@/lib/chess/types";

type AppState = {
  user: AppUser | null;
  activeGame: DBGame | null;
  setUser: (user: AppUser | null) => void;
  setActiveGame: (game: DBGame | null) => void;
};

export const useAppStore = create<AppState>((set) => ({
  user: null,
  activeGame: null,
  setUser: (user) => set({ user }),
  setActiveGame: (activeGame) => set({ activeGame }),
}));
