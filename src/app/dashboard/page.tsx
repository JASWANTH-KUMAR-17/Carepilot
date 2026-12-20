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

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold text-slate-950">CarePilot Dashboard</h1>
        <p className="mt-2 text-slate-600">{user.email}</p>
        <a
          href="/onboarding/profile"
          className="mt-4 inline-flex text-sm font-semibold text-teal-700"
        >
          Complete profile
        </a>

        {memberships && memberships.length > 0 ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {memberships.map((membership) => {
              const organization = Array.isArray(membership.organizations)
                ? membership.organizations[0]
                : membership.organizations;

              return (
                <article
                  key={organization?.id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <h2 className="font-semibold text-slate-950">
                    {organization?.name}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Role: {membership.role}
                  </p>
                  <p className="text-sm text-slate-600">
                    Organization status: {organization?.status}
                  </p>
                </article>
              );
            })}
          </div>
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
