"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string };

export default function AiAssistantPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: memberships } = await supabase
        .from("organization_memberships")
        .select("organization_id, organizations(id, name)")
        .eq("user_id", user.id)
        .eq("status", "active");

      const available = (memberships ?? [])
        .map((membership) => {
          const organization = Array.isArray(membership.organizations)
            ? membership.organizations[0]
            : membership.organizations;
          return organization
            ? { id: organization.id, name: organization.name }
            : null;
        })
        .filter((organization): organization is Organization =>
          Boolean(organization),
        );

      setOrganizations(available);
      if (available[0]) {
        setOrganizationId(available[0].id);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResponse("");
    setSending(true);

    const result = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ organizationId, message }),
    });
    const data = (await result.json()) as { response?: string; error?: string };

    setSending(false);
    if (!result.ok) {
      setError(data.error || "AI request failed.");
      return;
    }

    setResponse(data.response || "");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading AI assistant...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-3xl font-bold text-slate-950">CarePilot AI</h1>
        <p className="mt-2 text-slate-600">
          General healthcare operations assistance. Not a clinical diagnosis tool.
        </p>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              Join or create an organization before using AI.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-8 rounded-xl border border-slate-200 bg-white p-6"
          >
            <label className="block text-sm font-medium text-slate-700">
              Organization
              <select
                value={organizationId}
                onChange={(event) => setOrganizationId(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              Message
              <textarea
                required
                rows={5}
                maxLength={20000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Ask for help with workflow or operational information..."
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>

            {error ? (
              <p role="alert" className="mt-4 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={sending}
              className="mt-5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {sending ? "Sending..." : "Send"}
            </button>
          </form>
        )}

        {response ? (
          <article className="mt-6 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-6 text-sm leading-6 text-slate-700">
            {response}
          </article>
        ) : null}
      </div>
    </main>
  );
}
