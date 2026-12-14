
"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { createClient } from "@/lib/supabase/client";

import {
  Bell,
  Video,
  Radio,
  ExternalLink,
  X,
  CalendarDays,
  CheckCircle2,
  Loader2,
} from "lucide-react";

type LiveClass = {
  id: string;
  title: string;
  description: string | null;
  join_url: string | null;
  scheduled_at: string;
  start_time: string;
  duration_minutes: number;
  status: string;
  live_started_at: string | null;
};

type StudentNotification = {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  live_class_id: string | null;
  created_at: string;
  join_url: string | null;
  class_status: string | null;
  class_title: string;
};

type ApiResult<T> = {
  success?: boolean;
  error?: string;
  liveClasses?: T[];
  notifications?: T[];
};

// =====================================================
// DATE FORMAT
// =====================================================

function formatDate(value: string | null | undefined) {
  if (!value) return "Date to be announced";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}

// =====================================================
// STUDENT DASHBOARD LIVE CLASS NOTIFICATIONS
// =====================================================

export default function LiveClassNotifications() {
  const [supabase] = useState(() => createClient());

  const [liveClasses, setLiveClasses] =
    useState<LiveClass[]>([]);

  const [notifications, setNotifications] =
    useState<StudentNotification[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  // =================================================
  // LOAD LIVE CLASSES AND NOTIFICATIONS
  // =================================================

  const loadData = useCallback(async () => {
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (
        sessionError ||
        !session?.access_token
      ) {
        return;
      }

      const headers = {
        Authorization: `Bearer ${session.access_token}`,
      };

      const [classesResponse, notificationResponse] =
        await Promise.all([
          fetch("/api/student/live-classes", {
            headers,
            cache: "no-store",
          }),

          fetch("/api/student/notifications", {
            headers,
            cache: "no-store",
          }),
        ]);

      if (
        classesResponse.status === 401 ||
        notificationResponse.status === 401
      ) {
        window.location.replace("/student/login");
        return;
      }

      const classesResult =
        (await classesResponse.json()) as ApiResult<LiveClass>;

      const notificationResult =
        (await notificationResponse.json()) as ApiResult<StudentNotification>;

      if (!classesResponse.ok || !classesResult.success) {
        throw new Error(
          classesResult.error ||
          "Unable to load your live classes."
        );
      }

      if (
        !notificationResponse.ok ||
        !notificationResult.success
      ) {
        throw new Error(
          notificationResult.error ||
          "Unable to load your notifications."
        );
      }

      setLiveClasses(classesResult.liveClasses || []);

      setNotifications(
        notificationResult.notifications || []
      );

      setError("");

    } catch (err) {
      console.error(
        "MedCraft dashboard notification error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to refresh your live classes."
      );

    } finally {
      setLoading(false);
    }
  }, [supabase]);

  // =================================================
  // AUTO-REFRESH EVERY 15 SECONDS
  // =================================================

  useEffect(() => {
    void loadData();

    const interval = window.setInterval(() => {
      void loadData();
    }, 15000);

    return () => {
      window.clearInterval(interval);
    };
  }, [loadData]);

  // =================================================
  // MARK NOTIFICATION AS READ
  // =================================================

  async function markAsRead(id: string) {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) return;

      const response = await fetch(
        "/api/student/notifications",
        {
          method: "PATCH",

          headers: {
            "Content-Type": "application/json",
            Authorization:
              `Bearer ${session.access_token}`,
          },

          body: JSON.stringify({
            notificationId: id,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Unable to update notification."
        );
      }

      setNotifications((previous) =>
        previous.filter(
          (item) => item.id !== id
        )
      );

    } catch (err) {
      console.error(
        "Notification update error:",
        err
      );
    }
  }

  // =================================================
  // DERIVED DATA
  // =================================================

  const activeClasses = liveClasses.filter(
    (item) => item.status === "live"
  );

  const upcomingClasses = liveClasses.filter(
    (item) => item.status === "scheduled"
  );

  const endedNotifications = notifications.filter(
    (item) =>
      item.notification_type === "live_class_ended"
  );

  // =================================================
  // RENDER
  // =================================================

  if (loading) {
    return (
      <div className="mb-7 flex items-center gap-3 rounded-xl border border-blue-100 bg-white p-5">
        <Loader2
          className="animate-spin text-[#12B6AE]"
          size={22}
        />
        <span className="text-sm font-semibold text-[#082C8B]">
          Checking your academy classes...
        </span>
      </div>
    );
  }

  return (
    <section className="mb-8 space-y-6">

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* =================================================
          LIVE CLASS ALERT
      ================================================= */}

      {activeClasses.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm">

          <div className="bg-red-600 px-5 py-4 text-white">

            <div className="flex items-center gap-3">

              <Radio
                size={25}
                className="animate-pulse"
              />

              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider">
                  Instructor online
                </p>

                <h2 className="text-lg font-extrabold">
                  Your live class has started!
                </h2>
              </div>

              <span className="ml-auto rounded-full bg-white px-3 py-1 text-xs font-extrabold text-red-600">
                LIVE NOW
              </span>

            </div>

          </div>

          <div className="space-y-4 p-5">

            {activeClasses.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-red-100 bg-red-50 p-5"
              >

                <h3 className="text-lg font-extrabold text-[#082C8B]">
                  {item.title}
                </h3>

                {item.description && (
                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {item.description}
                  </p>
                )}

                {item.live_started_at && (
                  <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-red-700">
                    <CalendarDays size={15} />
                    Started: {formatDate(item.live_started_at)}
                  </p>
                )}

                {item.join_url ? (
                  <a
                    href={item.join_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-4 text-sm font-extrabold text-white transition hover:bg-[#082C8B]"
                  >
                    <Video size={20} />
                    JOIN ZOOM CLASS NOW
                    <ExternalLink size={16} />
                  </a>
                ) : (
                  <p className="mt-4 rounded-lg bg-white p-3 text-sm text-red-700">
                    The class joining link is unavailable. Please contact the academy.
                  </p>
                )}

              </article>
            ))}

          </div>

        </div>
      )}

      {/* =================================================
          UPCOMING CLASSES
      ================================================= */}

      {upcomingClasses.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">

          <h2 className="mb-4 flex items-center gap-2 font-extrabold text-[#082C8B]">
            <CalendarDays
              size={21}
              className="text-[#12B6AE]"
            />
            My Upcoming Zoom Classes
          </h2>

          <div className="space-y-4">

            {upcomingClasses.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-gray-100 bg-gray-50 p-4"
              >

                <div className="flex flex-wrap items-start justify-between gap-3">

                  <div>
                    <h3 className="font-bold text-[#082C8B]">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-xs text-gray-500">
                      {formatDate(item.start_time)}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      Duration: {item.duration_minutes} minutes
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">
                    SCHEDULED
                  </span>

                </div>

                {item.join_url && (
                  <a
                    href={item.join_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#082C8B] px-4 py-3 text-sm font-bold text-[#082C8B] hover:bg-blue-50"
                  >
                    View Zoom Joining Link
                    <ExternalLink size={15} />
                  </a>
                )}

              </div>
            ))}

          </div>

        </div>
      )}

      {/* =================================================
          CLASS END NOTIFICATIONS
      ================================================= */}

      {endedNotifications.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5">

          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#082C8B]">
            <Bell size={19} className="text-[#12B6AE]" />
            Academy Updates
          </h2>

          {endedNotifications.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 border-t py-4"
            >

              <div className="flex items-start gap-3">

                <CheckCircle2
                  size={21}
                  className="shrink-0 text-green-600"
                />

                <div>
                  <h3 className="font-semibold text-[#082C8B]">
                    {item.title}
                  </h3>

                  <p className="mt-1 text-sm text-gray-600">
                    {item.message}
                  </p>
                </div>

              </div>

              <button
                type="button"
                onClick={() => void markAsRead(item.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
              >
                <X size={17} />
              </button>

            </div>
          ))}

        </div>
      )}

    </section>
  );
}