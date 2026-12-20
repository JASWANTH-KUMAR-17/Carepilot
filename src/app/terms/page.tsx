export default function TermsPage() {
  return (
    <main className="min-h-screen px-6 py-12">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-3xl font-bold text-slate-950">Terms of use</h1>
        <p className="mt-5 leading-7 text-slate-700">
          CarePilot is an operational healthcare management platform. Authorized
          staff remain responsible for clinical decisions, patient care,
          compliance, and confirmation of all information.
        </p>
        <h2 className="mt-8 text-xl font-bold text-slate-950">
          AI assistance
        </h2>
        <p className="mt-3 leading-7 text-slate-700">
          AI features provide general workflow and information assistance only.
          They do not replace licensed clinical judgment or provide diagnosis
          without appropriate validation.
        </p>
        <h2 className="mt-8 text-xl font-bold text-slate-950">
          Organization responsibility
        </h2>
        <p className="mt-3 leading-7 text-slate-700">
          Organization owners must configure authorized roles, retain required
          consent records, and comply with healthcare and privacy regulations
          applicable to their jurisdiction.
        </p>
      </article>
    </main>
  );
}
