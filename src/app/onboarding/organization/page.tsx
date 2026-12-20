"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

export default function OrganizationOnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <p className="text-sm font-semibold text-teal-700">Organization setup</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">
          Create your healthcare workspace
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Create the organization you own. You will become its hospital owner.
        </p>

        <label className="mt-8 block text-sm font-medium text-slate-700">
          Organization name
          <input
            type="text"
            required
            minLength={2}
            maxLength={200}
            value={name}
            onChange={(event) => updateName(event.target.value)}
            placeholder="Example Healthcare Hospital"
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>

        <label className="mt-5 block text-sm font-medium text-slate-700">
          Workspace URL name
          <input
            type="text"
            required
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            value={slug}
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
            placeholder="example-healthcare"
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>

        {error ? (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loading ? "Creating..." : "Create organization"}
          </button>
          <a
            href="/dashboard"
            className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold"
          >
            Cancel
          </a>
        </div>
      </form>
    </main>
  );
}
