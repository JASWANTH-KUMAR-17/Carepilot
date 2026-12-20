import AcceptInviteAction from "@/components/accept-invite-action";

export const instant = false;

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-950">
          Accept your invitation
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Confirm this invitation to join the organization workspace.
        </p>
        <AcceptInviteAction token={token} />
      </section>
    </main>
  );
}
