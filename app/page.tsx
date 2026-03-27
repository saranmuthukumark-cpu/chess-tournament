import Link from "next/link";
import { Swords, Trophy, Users, Brain } from "lucide-react";

export default function Home() {
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#3730a3,transparent_40%)]" />
      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-10">
        <div className="space-y-6">
          <p className="text-sm uppercase tracking-[0.2em] text-indigo-300">Next.js + Supabase Realtime Chess</p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
            Multiplayer chess built for modern strategy players.
          </h1>
          <p className="max-w-2xl text-slate-300">
            Challenge friends by user ID, join tournaments, track ELO, and improve with learning modules in one sleek platform.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/auth" className="btn-primary">
              Start Playing
            </Link>
            <Link href="/dashboard" className="btn-secondary">
              Open Dashboard
            </Link>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {[
            { icon: Swords, title: "Realtime Battles" },
            { icon: Users, title: "Friend System" },
            { icon: Trophy, title: "Tournaments" },
            { icon: Brain, title: "Learning Hub" },
          ].map(({ icon: Icon, title }) => (
            <div key={title} className="glass-card space-y-2 p-4">
              <Icon className="h-5 w-5 text-indigo-300" />
              <p className="font-medium">{title}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
