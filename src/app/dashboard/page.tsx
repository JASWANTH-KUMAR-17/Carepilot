import { redirect } from "next/navigation";
import Link from "next/link";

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
  let todayAppointmentCount = 0;
  let availableBedCount = 0;
  let occupiedBedCount = 0;
  let inventoryCount = 0;
  let lowStockCount = 0;
  let nearExpiryCount = 0;
  let activeAllocationCount = 0;
  let recentAppointments: Array<{
    id: string;
    starts_at: string;
    status: string;
    reason: string | null;
  }> = [];

  if (organizationIds.length > 0) {
    const [
      { count: patients },
      { data: todayAppointments },
      { data: beds },
      { data: inventoryItems },
      { count: activeAllocations },
    ] = await Promise.all([
      supabase
        .from("patients")
        .select("id", { count: "exact", head: true })
        .in("organization_id", organizationIds),
      supabase
        .from("appointments")
        .select("id, starts_at")
        .in("organization_id", organizationIds)
        .gte("starts_at", new Date(new Date().setHours(0, 0, 0, 0)).toISOString())
        .lt("starts_at", new Date(new Date().setHours(24, 0, 0, 0)).toISOString()),
      supabase
        .from("hospital_beds")
        .select("id, status")
        .in("organization_id", organizationIds),
      supabase
        .from("inventory_items")
        .select("id, quantity, minimum_threshold, expiry_date")
        .in("organization_id", organizationIds),
      supabase
        .from("bed_allocations")
        .select("id", { count: "exact", head: true })
        .in("organization_id", organizationIds)
        .is("discharged_at", null),
    ]);

    patientCount = patients ?? 0;
    todayAppointmentCount = todayAppointments?.length ?? 0;
    availableBedCount =
      beds?.filter((bed) => bed.status === "available").length ?? 0;
    occupiedBedCount =
      beds?.filter((bed) => bed.status === "occupied").length ?? 0;
    inventoryCount = inventoryItems?.length ?? 0;
    lowStockCount =
      inventoryItems?.filter(
        (item) => item.quantity <= item.minimum_threshold,
      ).length ?? 0;
    nearExpiryCount =
      inventoryItems?.filter((item) => {
        if (!item.expiry_date) return false;
        const expiry = new Date(`${item.expiry_date}T00:00:00`);
        const now = new Date();
        const inSixMonths =
          expiry.getTime() >= now.getTime() &&
          expiry.getTime() - now.getTime() <= 180 * 86400000;
        return inSixMonths;
      }).length ?? 0;
    activeAllocationCount = activeAllocations ?? 0;
    const { data: upcoming } = await supabase
      .from("appointments")
      .select("id, starts_at, status, reason")
      .in("organization_id", organizationIds)
      .in("status", ["scheduled", "confirmed", "rescheduled"])
      .gte("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(5);
    recentAppointments = upcoming ?? [];
  }

  return (
    <main className="min-h-screen bg-[#f4f7f6]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col border-r border-slate-200/80 bg-white px-5 py-6 lg:flex">
        <a href="/dashboard" className="flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-700 text-lg font-black text-white">+</span>
          <span className="text-lg font-black tracking-tight">CarePilot</span>
        </a>
        <nav className="mt-9 space-y-1 text-sm font-bold text-slate-500">
          <a href="/dashboard" className="flex items-center gap-3 rounded-xl bg-teal-50 px-3 py-3 text-teal-800"><span>⌂</span> Overview</a>
          <Link href="/patients" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>♙</span> Patients</Link>
          <a href="/appointments" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>▦</span> Appointments</a>
          <a href="/medical-records" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>▤</span> Medical records</a>
          <a href="/staff" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>✚</span> Care team</a>
          <a href="/admin/hospital" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>⌑</span> Hospital setup</a>
          <a href="/inventory" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>▣</span> Inventory</a>
          <a href="/beds" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>▰</span> Bed management</a>
        </nav>
        <div className="mt-7 border-t border-slate-100 pt-5 text-xs font-bold uppercase tracking-wider text-slate-400">Workspace</div>
        <nav className="mt-2 space-y-1 text-sm font-bold text-slate-500">
          <a href="/notifications" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>●</span> Notifications</a>
          <a href="/admin/settings" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50"><span>⚙</span> Settings</a>
        </nav>
        <form action="/auth/signout" method="post" className="mt-auto">
          <button className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold text-slate-600 transition hover:border-red-200 hover:text-red-700">Sign out</button>
        </form>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="flex h-[82px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 backdrop-blur-xl lg:px-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">CarePilot workspace</p>
            <h1 className="mt-1 text-xl font-black text-slate-950">Good day, {user.email?.split("@")[0]}</h1>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Inventory items", inventoryCount, "/inventory", "teal"],
              ["Low stock alerts", lowStockCount, "/inventory", "amber"],
              ["Near expiry", nearExpiryCount, "/inventory", "red"],
              ["Active allocations", activeAllocationCount, "/beds", "blue"],
            ].map(([label, value, href, color]) => (
              <a key={String(label)} href={String(href)} className="cp-card rounded-[24px] p-5 transition hover:-translate-y-1">
                <p className="text-sm font-bold text-slate-500">{label}</p>
                <strong className={`mt-5 block text-3xl font-black ${
                  color === "red" ? "text-red-700" : color === "amber" ? "text-amber-700" : color === "teal" ? "text-teal-700" : "text-sky-700"
                }`}>{value}</strong>
              </a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <a href="/notifications" className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500">●</a>
            <a href="/onboarding/profile" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950 text-sm font-black text-white">
              {(user.email?.[0] || "C").toUpperCase()}
            </a>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] px-6 py-8 lg:px-10">
          {memberships && memberships.length > 0 ? (
            memberships.map((membership) => {
              const organization = Array.isArray(membership.organizations)
                ? membership.organizations[0]
                : membership.organizations;
              if (!organization || organization.status === "approved") return null;
              return (
                <div
                  key={organization.id}
                  className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900"
                  role="status"
                >
                  <strong>{organization.name}</strong> is {organization.status}.
                  {organization.status === "pending"
                    ? " CarePilot admin approval is required before clinical operations become available."
                    : " Contact the platform administrator for access."}
                </div>
              );
            })
          ) : null}
          {memberships && memberships.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["Patients", patientCount, "/patients", "blue"],
                  ["Today's appointments", todayAppointmentCount, "/appointments", "violet"],
                  ["Available beds", availableBedCount, "/beds", "teal"],
                  ["Occupied beds", occupiedBedCount, "/beds", "amber"],
                ].map(([label, value, href, color]) => (
                  <a key={String(label)} href={String(href)} className="cp-card group rounded-[24px] p-5 transition hover:-translate-y-1">
                    <div className="flex items-start justify-between">
                      <p className="text-sm font-bold text-slate-500">{label}</p>
                      <span className={`h-9 w-9 rounded-xl ${
                        color === "teal" ? "bg-teal-50" : color === "blue" ? "bg-sky-50" : color === "violet" ? "bg-violet-50" : "bg-amber-50"
                      }`} />
                    </div>
                    <strong className="mt-6 block text-3xl font-black text-slate-950">{value}</strong>
                    <span className="mt-3 block text-xs font-bold text-teal-700 opacity-0 transition group-hover:opacity-100">Open module →</span>
                  </a>
                ))}
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
                <section className="cp-card rounded-[28px] p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-slate-400">Appointments</p>
                      <h2 className="mt-2 text-xl font-black">Upcoming visits</h2>
                    </div>
                    <a href="/appointments" className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-white">Open schedule</a>
                  </div>
                  <div className="mt-5 space-y-3">
                    {recentAppointments.length === 0 ? (
                      <p className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-sm text-slate-500">
                        No upcoming appointments.
                      </p>
                    ) : recentAppointments.map((appointment) => (
                      <article key={appointment.id} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                        <div>
                          <p className="font-bold text-slate-950">{appointment.reason || "Appointment"}</p>
                          <p className="mt-1 text-xs text-slate-500">{new Date(appointment.starts_at).toLocaleString()}</p>
                        </div>
                        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">
                          {appointment.status}
                        </span>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="overflow-hidden rounded-[28px] bg-slate-950 p-6 text-white">
                  <p className="text-xs font-black uppercase tracking-wider text-teal-300">Operational alerts</p>
                  <h2 className="mt-3 text-2xl font-black">Capacity and stock</h2>
                  <div className="mt-5 space-y-3">
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-slate-300">Low-stock items</p>
                      <strong className="mt-1 block text-2xl text-amber-300">{lowStockCount}</strong>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-slate-300">Near-expiry items</p>
                      <strong className="mt-1 block text-2xl text-red-300">{nearExpiryCount}</strong>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-slate-300">Available beds</p>
                      <strong className="mt-1 block text-2xl text-teal-300">{availableBedCount}</strong>
                    </div>
                  </div>
                </section>
              </div>

              <section className="mt-6">
                <h2 className="mb-4 text-lg font-black">Quick actions</h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ["Add patient", "/patients"],
                    ["Schedule visit", "/appointments"],
                    ["Add clinical record", "/medical-records"],
                    ["Invite staff", "/admin/staff"],
                    ["Check inventory", "/inventory"],
                    ["View beds", "/beds"],
                    ["Configure hospital", "/admin/hospital"],
                  ].map(([label, href]) => (
                    <a key={label} href={href} className="cp-card rounded-2xl p-4 text-sm font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700">
                      {label} <span className="float-right">→</span>
                    </a>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <section className="cp-card rounded-[32px] p-10 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-2xl text-teal-700">+</span>
              <h2 className="mt-5 text-2xl font-black">Create your first workspace</h2>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">Set up your organization and become its hospital owner.</p>
              <a href="/onboarding/organization" className="mt-6 inline-flex rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white">Create organization</a>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
