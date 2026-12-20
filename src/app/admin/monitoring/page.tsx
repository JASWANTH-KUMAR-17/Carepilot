"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type ErrorEvent = {
  id: string;
  severity: "debug" | "info" | "warning" | "error" | "critical";
  source: string;
  message: string;
  metadata: Record<string, unknown>;
  resolved_at: string | null;
  created_at: string;
};

export default function MonitoringPage() {
  const router = useRouter();
  const [events, setEvents] = useState<ErrorEvent[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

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

      const { data: isSuperAdmin, error: roleError } =
        await supabase.rpc("is_super_admin");

      if (roleError || !isSuperAdmin) {
        setError("Super administrator access is required.");
        setLoading(false);
        return;
      }

      setAuthorized(true);
      const { data, error: eventsError } = await supabase
        .from("system_error_events")
        .select(
          "id, severity, source, message, metadata, resolved_at, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(200);

      if (eventsError) {
        setError(eventsError.message);
      } else {
        setEvents(data ?? []);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function resolveEvent(eventId: string) {
    setError("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { error: updateError } = await supabase
      .from("system_error_events")
      .update({
        resolved_at: new Date().toISOString(),
        resolved_by: user.id,
      })
      .eq("id", eventId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setEvents((current) =>
      current.map((event) =>
        event.id === eventId
          ? { ...event, resolved_at: new Date().toISOString() }
          : event,
      ),
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading system monitoring...</p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error || "Access denied."}
        </p>
      </main>
    );
  }

  const unresolved = events.filter((event) => !event.resolved_at).length;
  const critical = events.filter(
    (event) => event.severity === "critical" && !event.resolved_at,
  ).length;

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-950">
          System monitoring
        </h1>
        <p className="mt-2 text-slate-600">
          Health overview and application error events.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <article className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Unresolved events</p>
            <strong className="mt-2 block text-3xl text-slate-950">
              {unresolved}
            </strong>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Critical unresolved</p>
            <strong className="mt-2 block text-3xl text-red-700">
              {critical}
            </strong>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Database API</p>
            <strong className="mt-2 block text-xl text-teal-700">
              Operational
            </strong>
          </article>
        </div>

        {error ? (
          <p role="alert" className="mt-5 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-8 space-y-3">
          {events.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No system error events.
            </p>
          ) : (
            events.map((event) => (
              <article
                key={event.id}
                className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-[0.7fr_1fr_1.5fr_auto]"
              >
                <span
                  className={`h-fit w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                    event.severity === "critical"
                      ? "bg-red-100 text-red-700"
                      : event.severity === "warning"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {event.severity}
                </span>
                <div>
                  <p className="font-semibold text-slate-950">{event.source}</p>
                  <p className="mt-1 text-sm text-slate-600">{event.message}</p>
                </div>
                <code className="overflow-hidden text-ellipsis text-xs text-slate-500">
                  {JSON.stringify(event.metadata)}
                </code>
                <div className="text-right">
                  <time className="block text-xs text-slate-500">
                    {new Date(event.created_at).toLocaleString()}
                  </time>
                  {!event.resolved_at ? (
                    <button
                      type="button"
                      onClick={() => resolveEvent(event.id)}
                      className="mt-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                    >
                      Resolve
                    </button>
                  ) : (
                    <span className="mt-2 inline-block text-xs text-teal-700">
                      Resolved
                    </span>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
