"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

export function AuthPanel() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);

  const onSignUp = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username.trim() || email.split("@")[0],
        },
      },
    });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    if (data.session) {
      toast.success("Account created. Redirecting to dashboard.");
      router.push("/dashboard");
      router.refresh();
    } else {
      toast.success("Signup successful. Please verify your email, then login.");
    }
    setLoading(false);
  };

  const onSignIn = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) toast.error(error.message);
    else {
      toast.success("Welcome back.");
      router.push("/dashboard");
      router.refresh();
    }
    setLoading(false);
  };

  return (
    <div className="glass-card w-full max-w-md space-y-4 p-6">
      <h2 className="text-2xl font-semibold">Welcome back</h2>
      <p className="text-sm text-slate-300">
        Sign in to play real-time chess, manage friends, and climb the ladder.
      </p>
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username (for sign up)"
        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"
      />
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        type="email"
        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"
      />
      <input
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        type="password"
        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"
      />
      <div className="grid grid-cols-2 gap-3">
        <button disabled={loading} onClick={onSignIn} className="btn-primary">
          Login
        </button>
        <button disabled={loading} onClick={onSignUp} className="btn-secondary">
          Sign Up
        </button>
      </div>
      <p className="text-xs text-slate-400">
        Tip: If email confirmation is enabled in Supabase, you may need to verify your email before logging in.
      </p>
    </div>
  );
}
