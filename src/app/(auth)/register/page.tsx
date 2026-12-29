"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AtSign,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const supabase = createClient();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: {
          full_name: fullName.trim(),
          username: username.trim().toLowerCase(),
        },
      },
    });
    setLoading(false);

    if (error) {
      setError(error.message);
      toast.error(error.message);
      return;
    }

    toast.success("Account created! Welcome to DebtSync.");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#040907] p-4 sm:p-6">
      {/* Ambient emerald & subtle gold glow */}
      <div className="pointer-events-none absolute -top-32 right-1/4 h-[460px] w-[460px] rounded-full bg-emerald-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-32 left-1/4 h-[380px] w-[380px] rounded-full bg-teal-400/10 blur-[120px]" />
      <div className="pointer-events-none absolute top-1/2 left-10 h-[200px] w-[200px] rounded-full bg-amber-400/5 blur-[100px]" />

      {/* Subtle dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(52, 211, 153, 0.35) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 rounded-3xl border border-emerald-500/20 bg-zinc-950/75 backdrop-blur-2xl shadow-[0_0_80px_-20px_rgba(16,185,129,0.22)] overflow-hidden">
        {/* Left brand showcase panel */}
        <div className="hidden lg:flex flex-col items-center justify-center p-10 bg-gradient-to-br from-emerald-950/50 via-zinc-950/80 to-zinc-950 border-r border-emerald-500/15">
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <div className="absolute inset-0 rounded-3xl bg-emerald-500/20 blur-2xl" />
            <img
              src="/debtsync-logo.jpg"
              alt="DebtSync Logo"
              className="relative h-56 w-56 object-contain rounded-3xl ring-1 ring-emerald-400/20 shadow-2xl"
            />
          </motion.div>

          <div className="mt-8 space-y-3 w-full max-w-xs">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/15 bg-emerald-950/20 px-3.5 py-2.5">
              <RefreshCw className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-zinc-300">
                Track every rupee lent or borrowed
              </span>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/15 bg-emerald-950/20 px-3.5 py-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-zinc-300">
                Verified peer-to-peer agreements
              </span>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/15 bg-amber-950/10 px-3.5 py-2.5">
              <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="text-xs text-zinc-300">
                Settle up smoothly with live balances
              </span>
            </div>
          </div>
        </div>

        {/* Right signup form panel */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-center p-7 sm:p-10"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex justify-center mb-5">
            <img
              src="/debtsync-logo.jpg"
              alt="DebtSync Logo"
              className="h-24 w-24 object-contain rounded-2xl ring-1 ring-emerald-400/25 shadow-lg shadow-emerald-900/40"
            />
          </div>

          <div className="mb-6 text-center lg:text-left">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Create your account
            </h1>
            <p className="text-sm text-zinc-400 mt-1.5">
              Start tracking shared finances with{" "}
              <span className="text-emerald-400 font-medium">DebtSync</span>
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-3.5">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-3 text-sm text-rose-300"
              >
                {error}
              </motion.div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  placeholder="Rishikesh Reddy"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Username
              </label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  required
                  pattern="^[a-z0-9_]{3,30}$"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  placeholder="rishikesh_r"
                />
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                3–30 chars, lowercase letters, numbers, underscores.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-emerald-400 transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-semibold py-2.5 text-sm shadow-lg shadow-emerald-500/25 transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-zinc-400">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-emerald-400 hover:text-emerald-300 hover:underline font-medium transition-colors"
            >
              Sign in
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

