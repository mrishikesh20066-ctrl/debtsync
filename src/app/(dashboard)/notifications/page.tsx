"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Bell, CheckCheck } from "lucide-react";

type NotificationRow = {
  id: string;
  title: string;
  body: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
};

export default function NotificationsPage() {
  const supabase = createClient();
  const [items, setItems] = useState<NotificationRow[]>([]);

  async function loadNotifications() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setItems((data as NotificationRow[]) || []);
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function markAllRead() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);

    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Bell className="h-6 w-6 text-blue-600" />
            Notifications
          </h1>
          <p className="text-sm text-zinc-500">Alerts for loans, approvals, repayments, and deadlines.</p>
        </div>
        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <CheckCheck className="h-4 w-4" /> Mark all read
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-sm text-zinc-500">
          You&apos;re all caught up! No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 transition-colors ${
                n.is_read
                  ? "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  : "border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm">{n.title}</p>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-0.5">{n.body}</p>
                </div>
                <span className="text-[11px] text-zinc-400 whitespace-nowrap">
                  {new Date(n.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
