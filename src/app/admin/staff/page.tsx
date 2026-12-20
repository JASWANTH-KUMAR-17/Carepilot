"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = {
  id: string;
  name: string;
};

type Invitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  token: string;
  expires_at: string;
};

export default function StaffInvitationsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("doctor");
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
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
        .in("role", ["hospital_owner", "admin"]);

      const available = (memberships ?? [])
        .map((membership) => {
          const organization = Array.isArray(membership.organizations)
            ? membership.organizations[0]
            : membership.organizations;
          return organization
            ? { id: organization.id, name: organization.name }
            : null;
        })
        .filter((organization): organization is Organization => Boolean(organization));

      setOrganizations(available);
      if (available[0]) {
        setOrganizationId(available[0].id);
        await loadInvitations(available[0].id);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function loadInvitations(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: invitationsError } = await supabase
      .from("organization_invitations")
      .select("id, email, role, status, token, expires_at")
      .eq("organization_id", selectedOrganizationId)
      .order("created_at", { ascending: false });

    if (invitationsError) {
      setError(invitationsError.message);
      return;
    }
    setInvitations(data ?? []);
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await loadInvitations(selectedOrganizationId);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const supabase = createClient();
    const { data: invitationId, error: invitationError } =
      await supabase.rpc("invite_organization_member", {
        p_organization_id: organizationId,
        p_email: email,
        p_role: role,
      });

    if (invitationError) {
      setError(invitationError.message);
      return;
    }

    setEmail("");
    setMessage("Invitation created.");
    await loadInvitations(organizationId);
    void invitationId;
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading staff invitations...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold text-slate-950">Staff invitations</h1>
        <p className="mt-2 text-slate-600">
          Invite staff and assign their CarePilot role.
        </p>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              No organization allows you to manage staff.
            </p>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSubmit}
              className="mt-8 rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="grid gap-5 sm:grid-cols-3">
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

                <label className="text-sm font-medium text-slate-700">
                  Email
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Role
                  <select
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  >
                    <option value="admin">Admin</option>
                    <option value="doctor">Doctor</option>
                    <option value="nurse">Nurse</option>
                    <option value="receptionist">Receptionist</option>
                    <option value="accountant">Accountant</option>
                  </select>
                </label>
              </div>

              {error ? (
                <p role="alert" className="mt-4 text-sm text-red-700">
                  {error}
                </p>
              ) : null}
              {message ? (
                <p role="status" className="mt-4 text-sm text-teal-700">
                  {message}
                </p>
              ) : null}

              <button
                type="submit"
                className="mt-5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Create invitation
              </button>
            </form>

            <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {invitations.length === 0 ? (
                <p className="p-6 text-sm text-slate-600">
                  No invitations for this organization.
                </p>
              ) : (
                invitations.map((invitation) => (
                  <article
                    key={invitation.id}
                    className="border-b border-slate-200 p-5 last:border-b-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-semibold text-slate-950">
                          {invitation.email}
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                          {invitation.role} · {invitation.status}
                        </p>
                      </div>
                      {invitation.status === "pending" ? (
                        <code className="max-w-full break-all rounded bg-slate-100 px-3 py-2 text-xs">
                          /accept-invite/{invitation.token}
                        </code>
                      ) : null}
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
