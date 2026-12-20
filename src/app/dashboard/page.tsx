import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: memberships } = await supabase
    .from("organization_memberships")
    .select("role, status, organizations(id, name, slug, status)")
    .eq("user_id", user.id);

  const organizationIds = (memberships ?? [])
    .map((membership) => {
      const organization = Array.isArray(membership.organizations)
        ? membership.organizations[0]
        : membership.organizations;
      return organization?.id;
    })
    .filter((id): id is string => Boolean(id));

  let patientCount = 0;
  let appointmentCount = 0;

  if (organizationIds.length > 0) {
    const [{ count: patients }, { count: appointments }] = await Promise.all([
      supabase
        .from("patients")
        .select("id", { count: "exact", head: true })
        .in("organization_id", organizationIds),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .in("organization_id", organizationIds),
    ]);

    patientCount = patients ?? 0;
    appointmentCount = appointments ?? 0;
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold text-slate-950">CarePilot Dashboard</h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span>{user.email}</span>
          <a
            href="/onboarding/profile"
            className="font-semibold text-teal-700"
          >
            Complete profile
          </a>
        </div>

        {memberships && memberships.length > 0 ? (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {memberships.map((membership) => {
                const organization = Array.isArray(membership.organizations)
                  ? membership.organizations[0]
                  : membership.organizations;

                const canManageStaff =
                  membership.role === "hospital_owner" ||
                  membership.role === "admin";

                return (
                  <article
                    key={organization?.id}
                    className="rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-semibold text-slate-950">
                          {organization?.name}
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                          Role: {membership.role}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          organization?.status === "approved"
                            ? "bg-teal-50 text-teal-700"
                            : organization?.status === "suspended"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {organization?.status}
                      </span>
                    </div>

                    {canManageStaff ? (
                      <div className="mt-5 flex flex-wrap gap-3">
                        <a
                          href="/admin/staff"
                          className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
                        >
                          Manage staff
                        </a>
                        {membership.role === "hospital_owner" ? (
                          <a
                            href="/onboarding/organization"
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                          >
                            Create workspace
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>

            <section className="mt-8">
              <div className="mb-4">
                <h2 className="text-xl font-bold text-slate-950">
                  Workspace overview
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Core healthcare operations will appear here.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <article className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm text-slate-500">Organizations</p>
                  <strong className="mt-2 block text-2xl text-slate-950">
                    {memberships.length}
                  </strong>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm text-slate-500">Patients</p>
                  <strong className="mt-2 block text-2xl text-slate-950">{patientCount}</strong>
                  <a
                    href="/patients"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open patient directory
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm text-slate-500">Appointments</p>
                  <strong className="mt-2 block text-2xl text-slate-950">{appointmentCount}</strong>
                  <a
                    href="/appointments"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Manage appointments
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Care team</p>
                  <strong className="mt-2 block text-2xl text-slate-950">Directory</strong>
                  <a
                    href="/staff"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open staff directory
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Clinical records</p>
                  <strong className="mt-2 block text-2xl text-slate-950">Patient chart</strong>
                  <a
                    href="/medical-records"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open medical records
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Security</p>
                  <strong className="mt-2 block text-2xl text-slate-950">Audit trail</strong>
                  <a
                    href="/admin/audit"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open audit events
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Operations</p>
                  <strong className="mt-2 block text-2xl text-slate-950">System monitoring</strong>
                  <a
                    href="/admin/monitoring"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open monitoring
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">AI assistant</p>
                  <strong className="mt-2 block text-2xl text-slate-950">
                    Operational help
                  </strong>
                  <a
                    href="/ai"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open CarePilot AI
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Platform plans</p>
                  <strong className="mt-2 block text-2xl text-slate-950">
                    Subscription management
                  </strong>
                  <a
                    href="/admin/subscriptions"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open subscription plans
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Inbox</p>
                  <strong className="mt-2 block text-2xl text-slate-950">
                    Notifications
                  </strong>
                  <a
                    href="/notifications"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open notifications
                  </a>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-3">
                  <p className="text-sm text-slate-500">Administration</p>
                  <strong className="mt-2 block text-2xl text-slate-950">
                    Organization settings
                  </strong>
                  <a
                    href="/admin/settings"
                    className="mt-3 inline-flex text-sm font-semibold text-teal-700"
                  >
                    Open settings
                  </a>
                </article>
              </div>
            </section>
          </>
        ) : (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <h2 className="font-semibold text-slate-950">No organization membership</h2>
            <p className="mt-2 text-sm text-slate-600">
              Ask an organization owner or administrator to invite you.
            </p>
            <a
              href="/onboarding/organization"
              className="mt-5 inline-flex rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Create an organization
            </a>
          </div>
        )}

        <form action="/auth/signout" method="post" className="mt-8">
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
