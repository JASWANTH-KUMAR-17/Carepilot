"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

export default function OrganizationOnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function updateName(value: string) {
    setName(value);
    setSlug(
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      router.push("/login");
      return;
    }

    const { error: rpcError } = await supabase.rpc("create_organization", {
      p_name: name.trim(),
      p_slug: slug.trim(),
    });

    setLoading(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    setMessage("Hospital registration submitted. It is pending CarePilot super-admin approval.");
    setLoading(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="cp-grid relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-10">
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-teal-200/35 blur-3xl" />
      <div className="absolute -bottom-40 -right-32 h-[420px] w-[420px] rounded-full bg-cyan-100/60 blur-3xl" />
      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[32px] border border-slate-200 bg-white cp-shadow lg:grid-cols-[0.85fr_1.15fr]">
        <aside className="hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-400 text-xl font-black text-slate-950">+</span>
            <span className="text-xl font-black">CarePilot</span>
          </Link>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-300">Organization setup</p>
            <h2 className="mt-4 text-4xl font-black leading-tight">One workspace. Every care team.</h2>
            <p className="mt-5 text-sm leading-7 text-slate-300">Create a protected environment for patients, clinicians, appointments, and records.</p>
          </div>
          <p className="text-xs text-slate-500">Step 1 of 1 · Workspace creation</p>
        </aside>

        <form onSubmit={handleSubmit} className="p-7 sm:p-10">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">Create workspace</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            Set up your healthcare organization
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Choose a clear name and workspace address. You will become the hospital owner.
          </p>

          <label className="mt-8 block text-sm font-bold text-slate-700">
            Organization name
            <input
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={name}
              onChange={(event) => updateName(event.target.value)}
              placeholder="Example Healthcare Hospital"
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3.5 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
            />
          </label>

          <label className="mt-5 block text-sm font-bold text-slate-700">
            Workspace URL name
            <div className="mt-2 flex rounded-xl border border-slate-200 focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-100">
              <span className="flex items-center px-4 text-sm text-slate-400">/</span>
              <input
                type="text"
                required
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                value={slug}
                onChange={(event) => setSlug(event.target.value.toLowerCase())}
                placeholder="example-healthcare"
                className="min-w-0 flex-1 rounded-r-xl px-1 py-3.5 pr-4 text-sm outline-none"
              />
            </div>
          </label>

          {error ? (
            <p role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          {message ? (
            <p role="status" className="mt-5 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-700">
              {message}
            </p>
          ) : null}

          <div className="mt-7 flex items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-700/15 transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              {loading ? "Creating workspace..." : "Create organization"}
            </button>
            <a href="/dashboard" className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-600">
              Cancel
            </a>
          </div>
        </form>
      </div>
    </main>
  );
}
