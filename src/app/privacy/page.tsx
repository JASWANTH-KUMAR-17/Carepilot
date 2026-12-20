export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-6 py-12">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-3xl font-bold text-slate-950">Privacy notice</h1>
        <p className="mt-5 leading-7 text-slate-700">
          CarePilot handles healthcare and organization information only for
          authorized operational purposes. Organizations are responsible for
          patient consent, notices, and applicable local privacy requirements.
        </p>
        <h2 className="mt-8 text-xl font-bold text-slate-950">Data access</h2>
        <p className="mt-3 leading-7 text-slate-700">
          Access is restricted to authenticated users and tenant membership
          roles. Audit events record sensitive administrative and clinical
          operations for accountability.
        </p>
        <h2 className="mt-8 text-xl font-bold text-slate-950">Data ownership</h2>
        <p className="mt-3 leading-7 text-slate-700">
          Healthcare organizations remain responsible for data collection,
          retention, disclosure, export, and deletion according to applicable
          law.
        </p>
      </article>
    </main>
  );
}
