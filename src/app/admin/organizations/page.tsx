"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = {
  id: string;
  name: string;
  slug: string;
  status: "pending" | "approved" | "suspended";
};

export default function SuperAdminOrganizationsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

      const { data: isSuperAdmin, error: roleError } =
        await supabase.rpc("is_super_admin");

      if (roleError || !isSuperAdmin) {
        setError("Super administrator access is required.");
        setLoading(false);
        return;
      }

      setAuthorized(true);
      const { data, error: organizationsError } = await supabase
        .from("organizations")
        .select("id, name, slug, status")
        .order("created_at", { ascending: false });

      if (organizationsError) {
        setError(organizationsError.message);
      } else {
        setOrganizations(data ?? []);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function setStatus(
    organizationId: string,
    status: Organization["status"],
  ) {
    setError("");
    const supabase = createClient();
    const { error: updateError } = await supabase.rpc(
      "set_organization_status",
      {
        p_organization_id: organizationId,
        p_status: status,
      },
    );

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setOrganizations((current) =>
      current.map((organization) =>
        organization.id === organizationId
          ? { ...organization, status }
          : organization,
      ),
    );
  }

  async function bootstrapSuperAdmin() {
    setError("");
    const supabase = createClient();
    const { error: bootstrapError } =
      await supabase.rpc("bootstrap_super_admin");

    if (bootstrapError) {
      setError(bootstrapError.message);
      return;
    }

    window.location.reload();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading organizations...</p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
            {error || "Access denied."}
          </p>
          <button
            type="button"
            onClick={bootstrapSuperAdmin}
            className="mt-5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Bootstrap first super administrator
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold text-slate-950">
          Organization approvals
        </h1>
        <p className="mt-2 text-slate-600">
          Review and control registered healthcare organizations.
        </p>

        {error ? (
          <p role="alert" className="mt-6 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {organizations.length === 0 ? (
            <p className="p-6 text-sm text-slate-600">
              No organizations have been registered.
            </p>
          ) : (
            organizations.map((organization) => (
              <article
                key={organization.id}
                className="flex flex-col gap-4 border-b border-slate-200 p-5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h2 className="font-semibold text-slate-950">
                    {organization.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {organization.slug} · {organization.status}
                  </p>
                </div>
                <div className="flex gap-2">
                  {organization.status !== "approved" ? (
                    <button
                      type="button"
                      onClick={() => setStatus(organization.id, "approved")}
                      className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
                    >
                      Approve
                    </button>
                  ) : null}
                  {organization.status !== "suspended" ? (
                    <button
                      type="button"
                      onClick={() => setStatus(organization.id, "suspended")}
                      className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700"
                    >
                      Suspend
                    </button>
                  ) : null}
                  {organization.status === "suspended" ? (
                    <button
                      type="button"
                      onClick={() => setStatus(organization.id, "approved")}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                    >
                      Reactivate
                    </button>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
