"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Bell,
  Check,
  CheckCheck,
  ClipboardList,
  CreditCard,
  ExternalLink,
  Inbox,
  Loader2,
  Megaphone,
  RefreshCw,
  Trash2,
  Video,
} from "lucide-react";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  live_class_id: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
  class_title: string | null;
  class_status: string | null;
  scheduled_at: string | null;
  live_started_at: string | null;
  join_url: string | null;
};

type ApiResult = {
  success?: boolean;
  error?: string;
  notifications?: NotificationItem[];
  total?: number;
  unreadCount?: number;
};

type FilterKey =
  | "all"
  | "unread"
  | "live"
  | "academy"
  | "assessments"
  | "certificates"
  | "payments";

const FILTERS: { id: FilterKey; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "live", label: "Live classes" },
  { id: "academy", label: "Academy" },
  { id: "assessments", label: "Assessments" },
  { id: "certificates", label: "Certificates" },
  { id: "payments", label: "Payments" },
];

function normalize(value: unknown): string {
  return String(value || "").trim().toLowerCase();
}

function isTrustedZoomUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "zoom.us" || url.hostname.endsWith(".zoom.us"))
    );
  } catch {
    return false;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function notificationCategory(type: string): FilterKey {
  const value = normalize(type);
  if (value.startsWith("live_class_")) return "live";
  if (value.includes("assessment")) return "assessments";
  if (value.includes("certificate")) return "certificates";
  if (value.includes("payment")) return "payments";
  return "academy";
}

function getNotificationStyle(type: string) {
  const category = notificationCategory(type);
  switch (category) {
    case "live":
      return {
        label: "Live class",
        Icon: Video,
        iconClass: "bg-red-50 text-red-600",
        stripe: "border-l-red-500",
      };
    case "assessments":
      return {
        label: "Assessment",
        Icon: ClipboardList,
        iconClass: "bg-indigo-50 text-indigo-700",
        stripe: "border-l-indigo-500",
      };
    case "certificates":
      return {
        label: "Certificate",
        Icon: Award,
        iconClass: "bg-amber-50 text-amber-700",
        stripe: "border-l-amber-500",
      };
    case "payments":
      return {
        label: "Payment",
        Icon: CreditCard,
        iconClass: "bg-emerald-50 text-emerald-700",
        stripe: "border-l-emerald-500",
      };
    default:
      return {
        label: "Academy update",
        Icon: Megaphone,
        iconClass: "bg-teal-50 text-[#0D9488]",
        stripe: "border-l-[#12B6AE]",
      };
  }
}

export default function NotificationCentre() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        router.replace("/student/login");
        return;
      }

      const response = await fetch("/api/student/notifications", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      if (response.status === 401) {
        router.replace("/student/login");
        return;
      }

      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load your notifications.");
      }

      setItems(Array.isArray(result.notifications) ? result.notifications : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void loadNotifications(true);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadNotifications(false);
      }
    }, 20000);
    return () => window.clearInterval(intervalId);
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => items.filter((item) => !item.is_read).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === "unread") return !item.is_read;
      if (filter === "all") return true;
      return notificationCategory(item.notification_type) === filter;
    });
  }, [filter, items]);

  async function sendNotificationAction(
    method: "PATCH" | "DELETE",
    body: { notificationId?: string; markAll?: boolean }
  ) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      router.replace("/student/login");
      throw new Error("Your session has expired.");
    }

    const response = await fetch("/api/student/notifications", {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      cache: "no-store",
      body: JSON.stringify(body),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.error || "Notification action failed.");
    }
  }

  async function markRead(item: NotificationItem) {
    setWorkingId(item.id);
    setError("");
    try {
      await sendNotificationAction("PATCH", { notificationId: item.id });
      setItems((previous) =>
        previous.map((notification) =>
          notification.id === item.id
            ? { ...notification, is_read: true }
            : notification
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update notification.");
    } finally {
      setWorkingId(null);
    }
  }

  async function markAllRead() {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    setError("");
    try {
      await sendNotificationAction("PATCH", { markAll: true });
      setItems((previous) =>
        previous.map((item) => ({ ...item, is_read: true }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to mark notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function dismiss(item: NotificationItem) {
    setWorkingId(item.id);
    setError("");
    try {
      await sendNotificationAction("DELETE", { notificationId: item.id });
      setItems((previous) => previous.filter((notification) => notification.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to dismiss notification.");
    } finally {
      setWorkingId(null);
    }
  }

  async function refresh() {
    setRefreshing(true);
    await loadNotifications(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4">
        <div className="text-center">
          <Loader2 size={40} className="mx-auto animate-spin text-[#082C8B]" />
          <p className="mt-4 text-sm font-semibold text-[#082C8B]">
            Loading your notifications...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] transition hover:text-[#12B6AE]"
        >
          <ArrowLeft size={17} />
          Student Dashboard
        </Link>

        {/* HEADER */}
        <section className="mb-7 overflow-hidden rounded-3xl bg-[#082C8B] shadow-lg">
          <div className="relative p-7 sm:p-9">
            <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-[#12B6AE]/20 blur-3xl" />
            <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-teal-100">
                  <Bell size={15} />
                  STUDENT PORTAL
                </div>
                <h1 className="text-3xl font-extrabold text-white sm:text-4xl">
                  Notification Centre
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100">
                  Keep up with live classes, academy announcements, assessments,
                  certificates and important account updates.
                </p>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-white">
                <p className="text-xs font-semibold text-blue-100">Unread notifications</p>
                <p className="mt-1 text-3xl font-extrabold">{unreadCount}</p>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* TOOLBAR */}
        <section className="mb-5 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={markingAll || unreadCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-[#082C8B] transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {markingAll ? <Loader2 size={15} className="animate-spin" /> : <CheckCheck size={15} />}
              Mark all as read
            </button>
            <span className="text-xs text-slate-400">
              {items.length} recent {items.length === 1 ? "notification" : "notifications"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </section>

        {/* FILTERS */}
        <div className="mb-5 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2">
            {FILTERS.map((item) => {
              const active = filter === item.id;
              const count = item.id === "unread"
                ? unreadCount
                : item.id === "all"
                  ? items.length
                  : items.filter((notification) => notificationCategory(notification.notification_type) === item.id).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(item.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#082C8B] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50"
                  }`}
                >
                  {item.label}
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* NOTIFICATION LIST */}
        {filteredItems.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#082C8B]">
              <Inbox size={30} />
            </div>
            <h2 className="mt-5 text-lg font-extrabold text-[#082C8B]">
              {items.length === 0 ? "You're all caught up" : "No notifications in this view"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {items.length === 0
                ? "Important MedCraft updates and live-class alerts will appear here when they are sent to your account."
                : "Try another filter to see more of your notifications."}
            </p>
            {filter !== "all" && (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-5 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-blue-900"
              >
                View all notifications
              </button>
            )}
          </section>
        ) : (
          <section className="space-y-3">
            {filteredItems.map((item) => {
              const style = getNotificationStyle(item.notification_type);
              const Icon = style.Icon;
              const isLiveAlert =
                normalize(item.notification_type) === "live_class_started" &&
                normalize(item.class_status) === "live";
              const canJoin = isLiveAlert && isTrustedZoomUrl(item.join_url);

              return (
                <article
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border border-slate-200 border-l-4 bg-white shadow-sm transition hover:shadow-md ${style.stripe} ${!item.is_read ? "bg-white" : "bg-slate-50/70"}`}
                >
                  <div className="flex gap-4 p-4 sm:p-5">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.iconClass}`}>
                      <Icon size={21} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          {style.label}
                        </span>
                        {!item.is_read && (
                          <span className="h-2 w-2 rounded-full bg-[#12B6AE]" aria-label="Unread" />
                        )}
                        {isLiveAlert && (
                          <span className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-extrabold text-red-700">
                            LIVE NOW
                          </span>
                        )}
                      </div>

                      <h2 className={`mt-1 text-base ${item.is_read ? "font-semibold text-slate-700" : "font-extrabold text-[#082C8B]"}`}>
                        {item.title}
                      </h2>

                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                        {item.message}
                      </p>

                      {item.class_title && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                          <Video size={14} />
                          {item.class_title}
                        </p>
                      )}

                      <p className="mt-3 text-[11px] text-slate-400">
                        {formatDate(item.created_at)}
                      </p>

                      {canJoin && (
                        <a
                          href={item.join_url!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-4 py-3 text-xs font-extrabold text-white transition hover:bg-[#0F9488]"
                        >
                          <Video size={16} />
                          Join Zoom Class Now
                          <ExternalLink size={14} />
                        </a>
                      )}

                      {!canJoin && item.link && (
                        <Link
                          href={item.link}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#082C8B] hover:text-[#12B6AE]"
                        >
                          View details <ArrowUpRight size={14} />
                        </Link>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-1">
                      {!item.is_read && (
                        <button
                          type="button"
                          title="Mark as read"
                          aria-label={`Mark ${item.title} as read`}
                          disabled={workingId === item.id}
                          onClick={() => void markRead(item)}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
                        >
                          {workingId === item.id ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
                        </button>
                      )}
                      <button
                        type="button"
                        title="Dismiss notification"
                        aria-label={`Dismiss ${item.title}`}
                        disabled={workingId === item.id}
                        onClick={() => void dismiss(item)}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-sm font-bold text-[#082C8B]">MedCraft Telehealth Academy</p>
            <p className="mt-1 text-xs text-slate-400">Bridging Skills to Virtual Healthcare</p>
          </div>
          <p className="text-xs text-slate-400">Notifications refresh automatically every 20 seconds.</p>
        </footer>
      </div>
    </main>
  );
}
