"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  read_at: string | null;
  created_at: string;
};

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [error, setError] = useState("");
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

      const { data, error: notificationsError } = await supabase
        .from("notifications")
        .select("id, title, body, type, read_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200);

      if (notificationsError) {
        setError(notificationsError.message);
      } else {
        setNotifications(data ?? []);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function markRead(notificationId: string) {
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, read_at: new Date().toISOString() }
          : notification,
      ),
    );
  }

  async function markAllRead() {
    const supabase = createClient();
    const unreadIds = notifications
      .filter((notification) => !notification.read_at)
      .map((notification) => notification.id);

    if (unreadIds.length === 0) return;

    const { error: updateError } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .in("id", unreadIds);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setNotifications((current) =>
      current.map((notification) =>
        notification.read_at
          ? notification
          : { ...notification, read_at: new Date().toISOString() },
      ),
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading notifications...</p>
      </main>
    );
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.read_at,
  ).length;

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-950">
              Notifications
            </h1>
            <p className="mt-2 text-slate-600">
              {unreadCount} unread
            </p>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
            >
              Mark all read
            </button>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mt-5 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-8 space-y-3">
          {notifications.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No notifications.
            </p>
          ) : (
            notifications.map((notification) => (
              <article
                key={notification.id}
                className={`rounded-xl border p-5 ${
                  notification.read_at
                    ? "border-slate-200 bg-white"
                    : "border-teal-200 bg-teal-50"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                      {notification.type}
                    </p>
                    <h2 className="mt-1 font-semibold text-slate-950">
                      {notification.title}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                      {notification.body}
                    </p>
                    <time className="mt-3 block text-xs text-slate-500">
                      {new Date(notification.created_at).toLocaleString()}
                    </time>
                  </div>
                  {!notification.read_at ? (
                    <button
                      type="button"
                      onClick={() => markRead(notification.id)}
                      className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
