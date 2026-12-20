"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string };
type AuditEvent = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor_id: string | null;
};

export default function AuditPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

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
        .select("organization_id, role, organizations(id, name)")
        .eq("user_id", user.id)
        .eq("status", "active")
        .in("role", ["hospital_owner", "admin", "super_admin"]);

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
        const supabase = createClient();
        const { data, error: eventsError } = await supabase
          .from("audit_events")
          .select("id, action, entity_type, entity_id, metadata, created_at, actor_id")
          .eq("organization_id", available[0].id)
          .order("created_at", { ascending: false })
          .limit(200);

        if (eventsError) {
          setError(eventsError.message);
        } else {
          setEvents(data ?? []);
        }
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function loadEvents(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: eventsError } = await supabase
      .from("audit_events")
      .select("id, action, entity_type, entity_id, metadata, created_at, actor_id")
      .eq("organization_id", selectedOrganizationId)
      .order("created_at", { ascending: false })
      .limit(200);

    if (eventsError) {
      setError(eventsError.message);
      return;
    }
    setEvents(data ?? []);
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await loadEvents(selectedOrganizationId);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading audit events...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-950">Audit and security</h1>
        <p className="mt-2 text-slate-600">
          Review append-only organization activity events.
        </p>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              No organization administrator access is available.
            </p>
          </div>
        ) : (
          <>
            <label className="mt-8 block max-w-md text-sm font-medium text-slate-700">
              Organization
              <select
                value={organizationId}
                onChange={handleOrganizationChange}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            </label>

            {error ? (
              <p role="alert" className="mt-5 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <div className="mt-6 space-y-3">
              {events.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                  No audit events found.
                </p>
              ) : (
                events.map((event) => (
                  <article
                    key={event.id}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-[1fr_1.5fr_auto]"
                  >
                    <div>
                      <p className="font-semibold text-slate-950">
                        {event.action}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {event.entity_type}
                        {event.entity_id ? ` · ${event.entity_id}` : ""}
                      </p>
                    </div>
                    <code className="overflow-hidden text-ellipsis text-xs text-slate-600">
                      {JSON.stringify(event.metadata)}
                    </code>
                    <time className="text-xs text-slate-500">
                      {new Date(event.created_at).toLocaleString()}
                    </time>
                  </article>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
