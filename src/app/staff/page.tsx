"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string };
type StaffMember = {
  id: string;
  role: string;
  status: string;
  profile: {
    full_name: string | null;
    email: string | null;
  } | null;
};

export default function StaffDirectoryPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState("");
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
        await loadStaff(available[0].id);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function loadStaff(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: staffError } = await supabase
      .from("organization_memberships")
      .select(
        "user_id, role, status, profiles(full_name, email)",
      )
      .eq("organization_id", selectedOrganizationId)
      .eq("status", "active")
      .order("role");

    if (staffError) {
      setError(staffError.message);
      return;
    }

    const normalized = (data ?? []).map((member) => {
      const profile = Array.isArray(member.profiles)
        ? member.profiles[0]
        : member.profiles;
      return {
        id: member.user_id,
        role: member.role,
        status: member.status,
        profile: profile
          ? { full_name: profile.full_name, email: profile.email }
          : null,
      };
    });

    setStaff(normalized);
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await loadStaff(selectedOrganizationId);
  }

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    await loadStaff(organizationId);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading staff directory...</p>
      </main>
    );
  }

  const filteredStaff = search.trim()
    ? staff.filter((member) =>
        `${member.profile?.full_name ?? ""} ${member.profile?.email ?? ""} ${member.role}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      )
    : staff;

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-950">
              Staff directory
            </h1>
            <p className="mt-2 text-slate-600">
              View active staff and roles for this organization.
            </p>
          </div>
          <a
            href="/admin/staff"
            className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Manage invitations
          </a>
        </div>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              Join or create an organization to view its staff.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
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

              <form onSubmit={handleSearch} className="text-sm font-medium text-slate-700">
                Search
                <div className="mt-2 flex gap-2">
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Name, email, or role"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-slate-300 px-4 text-sm font-semibold"
                  >
                    Search
                  </button>
                </div>
              </form>
            </div>

            {error ? (
              <p role="alert" className="mt-5 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStaff.length === 0 ? (
                <p className="text-sm text-slate-600">No staff found.</p>
              ) : (
                filteredStaff.map((member) => (
                  <article
                    key={member.id}
                    className="rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-teal-700">
                      {(member.profile?.full_name || member.profile?.email || "S")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <h2 className="mt-4 font-semibold text-slate-950">
                      {member.profile?.full_name || "Unnamed staff"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {member.profile?.email || "No email"}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">
                        {member.role.replace("_", " ")}
                      </span>
                      <span className="text-xs text-teal-700">{member.status}</span>
                    </div>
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
