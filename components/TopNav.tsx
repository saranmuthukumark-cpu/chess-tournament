"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Crown, Menu, Swords, Trophy, Users, X } from "lucide-react";
import { useMemo, useState } from "react";

const links = [
  { href: "/dashboard", label: "Home", icon: Crown },
  { href: "/play", label: "Play", icon: Swords },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/tournament", label: "Tournaments", icon: Trophy },
];

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push("/auth");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/70 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-3 sm:px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-300/20">
            ♞
          </span>
          <span>Knightfall</span>
        </Link>
        <nav className="hidden items-center gap-2 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition",
                pathname.startsWith(link.href)
                  ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-300/20"
                  : "text-slate-200 hover:bg-white/10",
              )}
            >
              <link.icon className="h-4 w-4" />
              {link.label}
            </Link>
          ))}
          <button onClick={signOut} className="btn-ghost text-sm">
            Logout
          </button>
        </nav>

        <button
          className="btn-ghost md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-slate-950/90 backdrop-blur md:hidden">
          <div className="mx-auto max-w-7xl px-3 py-3 sm:px-4">
            <div className="grid gap-2">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition",
                    pathname.startsWith(link.href)
                      ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-300/20"
                      : "text-slate-200 hover:bg-white/10",
                  )}
                >
                  <link.icon className="h-4 w-4" />
                  {link.label}
                </Link>
              ))}
              <button
                onClick={() => void signOut()}
                className="flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-semibold text-slate-100 hover:bg-white/10"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
