"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    const supabase = createClient();
    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    setLoading(false);
    if (signupError) {
      setError(signupError.message);
      return;
    }

    if (data.session) {
      router.push("/onboarding/organization");
      router.refresh();
    } else {
      setMessage(
        "Account created. Confirm the verification email, then sign in and register the hospital.",
      );
    }
  }

  return (
    <main className="cp-grid relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-10">
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-teal-200/35 blur-3xl" />
      <form
        onSubmit={handleSubmit}
        className="cp-card relative z-10 w-full max-w-md rounded-[32px] p-7 sm:p-9"
      >
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-700 text-lg font-black text-white">+</span>
          <span className="text-lg font-black">CarePilot</span>
        </Link>
        <p className="mt-8 text-xs font-black uppercase tracking-[0.16em] text-teal-700">
          Hospital registration
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Create your account
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Sign in normally, then submit your hospital for platform approval.
        </p>

        <label className="mt-8 block text-sm font-bold text-slate-700">
          Full name
          <input
            required
            minLength={2}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
          />
        </label>
        <label className="mt-5 block text-sm font-bold text-slate-700">
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
          />
        </label>
        <label className="mt-5 block text-sm font-bold text-slate-700">
          Password
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
          />
        </label>

        {error ? (
          <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {message ? (
          <p role="status" className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-700">
            {message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white disabled:opacity-60"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-teal-700">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
