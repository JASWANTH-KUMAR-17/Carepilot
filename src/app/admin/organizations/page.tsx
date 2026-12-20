"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = {
  id: string;
  name: string;
  slug: string;
  status: "pending" | "approved" | "suspended" | "rejected" | "archived";
};

export default function SuperAdminOrganizationsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [hospitalSlug, setHospitalSlug] = useState("");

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

  async function createHospital(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const name = hospitalName.trim();
    const slug = hospitalSlug.trim().toLowerCase();
    const supabase = createClient();
    const { data, error: createError } = await supabase.rpc(
      "create_hospital_by_super_admin",
      {
        p_name: name,
        p_slug: slug,
      },
    );
    if (createError) {
      setError(createError.message);
      return;
    }
    setHospitalName("");
    setHospitalSlug("");
    setMessage("Hospital created and approved.");
    const organizationId = data as string;
    setOrganizations((current) => [
      {
        id: organizationId,
        name,
        slug,
        status: "approved",
      },
      ...current,
    ]);
  }

  async function removeHospital(organizationId: string) {
    const reason = window.prompt(
      "Enter the reason for removing this hospital",
    );
    if (!reason?.trim()) {
      setError("Removal reason is required.");
      return;
    }
    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: removeError } = await supabase.rpc("remove_hospital", {
      p_organization_id: organizationId,
      p_reason: reason.trim(),
    });
    if (removeError) {
      setError(removeError.message);
      return;
    }
    setOrganizations((current) =>
      current.map((organization) =>
        organization.id === organizationId
          ? { ...organization, status: "archived" }
          : organization,
      ),
    );
    setMessage("Hospital removed and archived.");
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
        {message ? (
          <p role="status" className="mt-6 text-sm text-teal-700">
            {message}
          </p>
        ) : null}

        <form
          onSubmit={createHospital}
          className="mt-8 grid gap-4 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-[1fr_1fr_auto]"
        >
          <label className="text-sm font-medium text-slate-700">
            Hospital name
            <input
              required
              value={hospitalName}
              onChange={(event) => setHospitalName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Workspace slug
            <input
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={hospitalSlug}
              onChange={(event) =>
                setHospitalSlug(event.target.value.toLowerCase())
              }
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
            />
          </label>
          <button
            type="submit"
            className="mt-6 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Add hospital
          </button>
        </form>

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
                  {organization.status === "pending" ? (
                    <button
                      type="button"
                      onClick={() => setStatus(organization.id, "rejected")}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
                    >
                      Reject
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
                  {organization.status !== "archived" ? (
                    <button
                      type="button"
                      onClick={() => removeHospital(organization.id)}
                      className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700"
                    >
                      Remove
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
