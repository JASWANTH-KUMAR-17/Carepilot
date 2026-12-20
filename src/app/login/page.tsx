"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (signInError) {
      setError(signInError.message);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="cp-grid relative min-h-screen overflow-hidden bg-[#f7faf9]">
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-teal-200/35 blur-3xl" />
      <div className="absolute -bottom-40 -right-32 h-[420px] w-[420px] rounded-full bg-cyan-100/60 blur-3xl" />

      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1fr_520px]">
        <section className="hidden flex-col justify-between p-10 lg:flex">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-700 text-xl font-black text-white shadow-lg">
              +
            </span>
            <span className="text-xl font-bold tracking-tight">CarePilot</span>
          </Link>
          <div className="max-w-xl pb-12">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-700">
              One secure workspace
            </p>
            <h1 className="mt-5 text-5xl font-black leading-tight tracking-tight">
              Care teams work better with clarity.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-slate-600">
              Patients, appointments, staff, and clinical operations in one protected environment.
            </p>
          </div>
          <p className="text-sm text-slate-400">CarePilot Healthcare Operations</p>
        </section>

        <section className="flex items-center justify-center px-6 py-10 lg:bg-white/75 lg:backdrop-blur-xl">
          <form
            onSubmit={handleSubmit}
            className="cp-card w-full max-w-md rounded-[32px] p-7 sm:p-9"
          >
            <Link href="/" className="mb-8 flex items-center gap-3 lg:hidden">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-700 text-lg font-black text-white">
                +
              </span>
              <span className="text-lg font-bold">CarePilot</span>
            </Link>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">
              Staff portal
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
              Welcome back
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Sign in to continue to your organization.
            </p>

            <label className="mt-8 block text-sm font-bold text-slate-700">
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@hospital.com"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
              />
            </label>

            <label className="mt-5 block text-sm font-bold text-slate-700">
              Password
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
              />
            </label>

            {error ? (
              <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:bg-teal-800 disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in securely"}
            </button>
            <p className="mt-5 text-center text-sm text-slate-500">
              Need to register a hospital?{" "}
              <Link href="/signup" className="font-bold text-teal-700">
                Create an account
              </Link>
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
