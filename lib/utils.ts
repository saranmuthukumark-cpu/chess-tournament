import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function buildShareableUserId(seed: string) {
  const normalized = seed.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 5);
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${normalized || "CHESS"}${suffix}`;
}
