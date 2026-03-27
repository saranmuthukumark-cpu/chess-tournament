import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TopNav } from "@/components/TopNav";

async function getStatus() {
  const supabase = await createClient();
  const checks = await Promise.all([
    supabase.from("users").select("id").limit(1),
    supabase.from("friends").select("id").limit(1),
    supabase.from("games").select("id").limit(1),
    supabase.from("tournaments").select("id").limit(1),
  ]);

  const names = ["users", "friends", "games", "tournaments"];
  return names.map((name, i) => ({
    name,
    ok: !checks[i].error,
    error: checks[i].error?.message,
  }));
}

export default async function SetupPage() {
  const status = await getStatus();
  const allOk = status.every((s) => s.ok);

  return (
    <div className="flex-1">
      <TopNav />
      <main className="mx-auto max-w-4xl p-3 sm:p-4">
        <div className="glass-card space-y-4 p-6">
          <h1 className="text-3xl font-bold">Setup</h1>
          <p className="text-slate-300">
            If pages look empty after login, it usually means the database schema hasn&apos;t been applied yet.
          </p>

          <div className="space-y-2">
            {status.map((s) => (
              <div key={s.name} className="flex items-start justify-between rounded-xl border border-white/10 p-3">
                <div>
                  <p className="font-semibold">{s.name}</p>
                  {!s.ok && <p className="text-xs text-amber-200">{s.error}</p>}
                </div>
                <span className={s.ok ? "text-emerald-200" : "text-amber-200"}>{s.ok ? "OK" : "MISSING"}</span>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
            <p className="font-semibold">One-time action</p>
            <p className="text-slate-300">
              Run the SQL in <code className="text-slate-100">supabase/schema.sql</code> inside your Supabase project&apos;s SQL
              Editor. Then refresh.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard" className="btn-primary">
              Go to Dashboard
            </Link>
            {!allOk && (
              <Link href="/tournament" className="btn-secondary">
                Re-check after SQL
              </Link>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

