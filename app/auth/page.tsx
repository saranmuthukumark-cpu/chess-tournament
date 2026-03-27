import { AuthPanel } from "@/components/AuthPanel";

export default function AuthPage() {
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#16a34a,transparent_35%),radial-gradient(circle_at_bottom,#1d4ed8,transparent_40%)] opacity-40" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(2,6,23,0.2),rgba(2,6,23,1))]" />
      <div className="relative z-10 grid w-full max-w-5xl items-center gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <p className="text-sm font-medium tracking-wide text-emerald-200">Play. Improve. Compete.</p>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">
            Chess, reimagined for realtime rivalry.
          </h1>
          <p className="max-w-md text-slate-300">
            Challenge friends by User ID, join tournaments, and track your ELO with a clean, fast interface.
          </p>
          <div className="glass-card p-4 text-sm text-slate-200">
            <p className="font-semibold">New here?</p>
            <p className="text-slate-300">Create an account and your shareable ID is generated automatically.</p>
          </div>
        </div>
        <AuthPanel />
      </div>
    </div>
  );
}
