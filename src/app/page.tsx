export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="max-w-xl text-center">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">
          Healthcare operations
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-slate-950">
          CarePilot
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          Secure multi-tenant healthcare management platform.
        </p>
        <a
          href="/login"
          className="mt-8 inline-flex rounded-full bg-teal-700 px-5 py-3 text-sm font-semibold text-white"
        >
          Sign in
        </a>
      </section>
    </main>
  );
}
