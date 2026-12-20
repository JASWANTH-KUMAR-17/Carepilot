import Link from "next/link";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f7faf9] text-slate-950">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 top-20 h-72 w-72 rounded-full bg-teal-200/35 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-cyan-100/60 blur-3xl" />
      </div>

      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3" aria-label="CarePilot home">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-700 text-xl font-black text-white shadow-lg shadow-teal-700/20">
            +
          </span>
          <span className="text-xl font-bold tracking-tight">CarePilot</span>
        </Link>
        <div className="hidden items-center gap-8 text-sm font-semibold text-slate-600 md:flex">
          <a href="#platform" className="transition hover:text-teal-700">Platform</a>
          <a href="#security" className="transition hover:text-teal-700">Security</a>
          <a href="#care" className="transition hover:text-teal-700">Care operations</a>
        </div>
        <a
          href="/login"
          className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-teal-800"
        >
          Sign in
        </a>
      </nav>

      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-96px)] max-w-7xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/80 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-teal-800 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-teal-500" />
            Healthcare operations, unified
          </div>
          <h1 className="max-w-3xl text-5xl font-black leading-[1.02] tracking-tight text-slate-950 sm:text-6xl lg:text-7xl">
            Better care starts with
            <span className="block text-teal-700">clear operations.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
            One secure workspace for patients, appointments, care teams,
            clinical records, and organization management.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a
              href="/login"
              className="rounded-2xl bg-teal-700 px-7 py-4 text-sm font-bold text-white shadow-xl shadow-teal-700/20 transition hover:-translate-y-0.5 hover:bg-teal-800"
            >
              Open CarePilot
            </a>
            <a
              href="#platform"
              className="rounded-2xl border border-slate-200 bg-white px-7 py-4 text-sm font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300"
            >
              Explore the platform
            </a>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm font-semibold text-slate-500">
            <span>✓ Tenant isolated</span>
            <span>✓ Role based access</span>
            <span>✓ Audit ready</span>
          </div>
        </div>

        <div className="relative hidden min-h-[520px] lg:block">
          <div className="absolute inset-x-8 top-10 bottom-8 rounded-[40px] border border-teal-100 bg-white/90 cp-shadow backdrop-blur-xl" />
          <div className="absolute right-0 top-0 w-[82%] rounded-[28px] border border-slate-200 bg-white p-5 cp-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Today</p>
                <p className="mt-1 text-xl font-bold text-slate-950">Care overview</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700">✦</div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-teal-700 p-4 text-white">
                <p className="text-xs text-teal-100">Appointments</p>
                <p className="mt-3 text-3xl font-black">24</p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Patients</p>
                <p className="mt-3 text-3xl font-black text-slate-950">1,284</p>
              </div>
            </div>
          </div>

          <div className="absolute bottom-12 left-0 w-[78%] rounded-[28px] border border-slate-200 bg-slate-950 p-6 text-white cp-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-teal-300">NEXT APPOINTMENT</p>
                <p className="mt-2 text-xl font-bold">Cardiology review</p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-2 text-xs">10:30 AM</span>
            </div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-3/4 rounded-full bg-teal-400" />
            </div>
          </div>
        </div>
      </section>

      <section id="platform" className="relative z-10 border-t border-slate-200 bg-white px-6 py-20 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-700">Built for modern care teams</p>
            <h2 className="mt-4 text-4xl font-black tracking-tight">Everything your organization needs to move together.</h2>
          </div>
          <div id="care" className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              ["01", "Patient operations", "Clear registration, search, profiles, and appointment history."],
              ["02", "Clinical workflow", "Appointments, medical records, staff roles, and care coordination."],
              ["03", "Organization control", "Multi-tenant workspaces, approvals, settings, audit, and monitoring."],
            ].map(([number, title, copy]) => (
              <article key={number} className="cp-card rounded-[28px] p-7">
                <span className="text-sm font-black text-teal-600">{number}</span>
                <h3 className="mt-8 text-xl font-bold">{title}</h3>
                <p className="mt-3 leading-7 text-slate-600">{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="security" className="bg-slate-950 px-6 py-16 text-white lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-300">Secure by design</p>
            <p className="mt-3 text-2xl font-bold">Your organization stays isolated. Every action stays accountable.</p>
          </div>
          <a href="/login" className="rounded-2xl bg-teal-400 px-6 py-3.5 text-sm font-black text-slate-950">
            Sign in to CarePilot
          </a>
        </div>
      </section>
    </main>
  );
}
