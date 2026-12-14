
"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import { createClient } from "@/lib/supabase/client";

import {
  Video,
  GraduationCap,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

// =====================================================
// MEDCRAFT IN-APP ZOOM CLASSROOM
// Zoom Meeting SDK Client View
// React 19 compatible CDN implementation
// =====================================================

const ZOOM_VERSION = "6.10.5";

const ZOOM_BASE =
  `https://source.zoom.us/${ZOOM_VERSION}`;

type MeetingCredentials = {
  id: string;
  title: string;
  meetingNumber: string;
  password: string;
  userName: string;
  userEmail: string;
  signature: string;
  role: 0 | 1;
  zak: string | null;
};

type ApiResponse = {
  success?: boolean;
  error?: string;
  meeting?: MeetingCredentials;
};

type ZoomMtgApi = {
  setZoomJSLib: (
    path: string,
    subPath: string
  ) => void;

  preLoadWasm: () => void;

  prepareWebSDK: () => void;

  init: (options: {
    leaveUrl: string;
    patchJsMedia?: boolean;
    success: () => void;
    error: (error: unknown) => void;
  }) => void;

  join: (options: {
    signature: string;
    meetingNumber: string;
    passWord: string;
    userName: string;
    userEmail?: string;
    zak?: string;
    success: (result: unknown) => void;
    error: (error: unknown) => void;
  }) => void;
};

declare global {
  interface Window {
    ZoomMtg?: ZoomMtgApi;
    __medcraftZoomSdkPromise?: Promise<void>;
  }
}

// =====================================================
// LOAD ZOOM CDN SCRIPTS
// =====================================================

async function loadZoomSdk(): Promise<void> {
  if (window.ZoomMtg) {
    return;
  }

  if (!window.__medcraftZoomSdkPromise) {
    window.__medcraftZoomSdkPromise = (async () => {
      const scripts = [
        `${ZOOM_BASE}/lib/vendor/react.min.js`,
        `${ZOOM_BASE}/lib/vendor/react-dom.min.js`,
        `${ZOOM_BASE}/lib/vendor/redux.min.js`,
        `${ZOOM_BASE}/lib/vendor/redux-thunk.min.js`,
      
        `${ZOOM_BASE}/lib/vendor/lodash.min.js`,
        `https://source.zoom.us/zoom-meeting-${ZOOM_VERSION}.min.js`,
      ];

      for (const source of scripts) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");

          script.src = source;
          script.async = false;

          script.onload = () => resolve();

          script.onerror = () => {
            reject(
              new Error(
                `Unable to download Zoom SDK resource: ${source}`
              )
            );
          };

          document.head.appendChild(script);
        });
      }

      if (!window.ZoomMtg) {
        throw new Error(
          "Zoom Meeting SDK failed to initialize."
        );
      }
    })();
  }

  try {
    await window.__medcraftZoomSdkPromise;
  } catch (error) {
    window.__medcraftZoomSdkPromise = undefined;
    throw error;
  }
}

// =====================================================
// MEDCRAFT CLASSROOM PAGE
// =====================================================

export default function MedCraftLiveClassPage() {
  const [supabase] = useState(() => createClient());

  const started = useRef(false);

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  const [error, setError] = useState("");

  const [title, setTitle] = useState(
    "MedCraft Live Classroom"
  );

  const [mode, setMode] = useState<"join" | "host">("join");

  // =================================================
  // INITIALIZE ZOOM
  // =================================================

  useEffect(() => {
    if (started.current) return;

    started.current = true;

    async function startMeeting() {
      let meetingMode: "join" | "host" = "join";

      try {
        setLoading(true);
        setError("");

        // 1. GET CLASS ID.

        const parts = window.location.pathname
          .split("/")
          .filter(Boolean);

        const classId =
          parts[parts.length - 1];

        const query = new URLSearchParams(
          window.location.search
        );

        meetingMode =
          query.get("mode") === "host"
            ? "host"
            : "join";

        setMode(meetingMode);

        if (!classId || classId === "live-class") {
          throw new Error(
            "The live class ID is missing."
          );
        }

        // 2. VERIFY STUDENT OR ADMIN SESSION.

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (
          sessionError ||
          !session?.access_token
        ) {
          window.location.replace(
            meetingMode === "host"
              ? "/admin/login"
              : "/student/login"
          );

          return;
        }

        // 3. REQUEST SERVER-GENERATED SIGNATURE.

        setLoading(false);
        setJoining(true);

        const response = await fetch(
          "/api/zoom/meeting-signature",
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",

              Authorization:
                `Bearer ${session.access_token}`,
            },

            cache: "no-store",

            body: JSON.stringify({
              classId,
              mode: meetingMode,
            }),
          }
        );

        const result =
          (await response.json()) as ApiResponse;

        if (
          !response.ok ||
          !result.success ||
          !result.meeting
        ) {
          throw new Error(
            result.error ||
            "Unable to authorize your Zoom classroom."
          );
        }

        const meeting = result.meeting;

        setTitle(meeting.title);

        // 4. CHECK HOST AUTHORIZATION.

        if (
          meeting.role === 1 &&
          !meeting.zak
        ) {
          throw new Error(
            "Host authorization is missing. Check Zoom ZAK permissions."
          );
        }

        // 5. LOAD ZOOM SDK CDN.

        await loadZoomSdk();

        const ZoomMtg = window.ZoomMtg!;

        // 6. CONFIGURE ZOOM WEBASSEMBLY.

        ZoomMtg.setZoomJSLib(
          `${ZOOM_BASE}/lib`,
          "/av"
        );

        ZoomMtg.preLoadWasm();
        ZoomMtg.prepareWebSDK();

        // 7. DETERMINE LEAVE URL.

        const leaveUrl =
          meetingMode === "host"
            ? `${window.location.origin}/admin/live-classes`
            : `${window.location.origin}/student/live-classes`;

        // 8. INITIALIZE MEETING SDK.

        await new Promise<void>((resolve, reject) => {
          ZoomMtg.init({
            leaveUrl,
            patchJsMedia: true,

            success: () => resolve(),

            error: (sdkError: unknown) => {
              console.error(
                "Zoom SDK initialization error:",
                sdkError
              );

              reject(
                new Error(
                  "Zoom could not initialize. Check browser compatibility and SDK settings."
                )
              );
            },
          });
        });

        // 9. JOIN OR START THE ZOOM MEETING.

        await new Promise<void>((resolve, reject) => {
          ZoomMtg.join({
            signature: meeting.signature,

            meetingNumber: meeting.meetingNumber,

            passWord: meeting.password || "",

            userName: meeting.userName,

            userEmail: meeting.userEmail,

            ...(meeting.role === 1 && meeting.zak
              ? { zak: meeting.zak }
              : {}),

            success: (result: unknown) => {
              console.log(
                "MedCraft Zoom meeting connected:",
                result
              );

              setJoined(true);
              setJoining(false);

              resolve();
            },

            error: (sdkError: unknown) => {
              console.error(
                "Zoom meeting join error:",
                sdkError
              );

              reject(
                new Error(
                  "Unable to join the Zoom meeting. Check the meeting number, passcode, SDK signature and host authorization."
                )
              );
            },
          });
        });

      } catch (err) {
        console.error(
          "MedCraft classroom error:",
          err
        );

        setError(
          err instanceof Error
            ? err.message
            : "Unable to open the live classroom."
        );

        setLoading(false);
        setJoining(false);
      }
    }

    void startMeeting();

  }, [supabase]);

  // =================================================
  // CLASSROOM INTERFACE
  // =================================================

  return (
    <main className="min-h-screen bg-[#071A46] text-white">

      {/* HEADER */}

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#082C8B] px-5 py-4">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-white/10 p-3">
            <GraduationCap size={25} />
          </div>

          <div>
            <h1 className="font-extrabold">
              MedCraft Live Classroom
            </h1>

            <p className="text-xs text-blue-200">
              Telehealth Academy
            </p>
          </div>

        </div>

        <Link
          href={
            mode === "host"
              ? "/admin/live-classes"
              : "/student/live-classes"
          }
          className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
        >
          <ArrowLeft size={16} />
          Leave Classroom
        </Link>

      </header>

      {/* CLASSROOM CONTENT */}

      <div className="mx-auto max-w-7xl px-4 py-5">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-xl font-bold">
              {title}
            </h2>

            <p className="mt-1 text-sm text-blue-200">
              {mode === "host"
                ? "Administrator Host Classroom"
                : "Student Classroom"}
            </p>
          </div>

          {joined && (
            <span className="inline-flex items-center gap-2 rounded-full bg-green-500/15 px-4 py-2 text-sm font-bold text-green-300">
              <CheckCircle2 size={17} />
              Connected to Zoom
            </span>
          )}

        </div>

        {/* LOADING */}

        {(loading || joining) && (
          <div className="mb-5 rounded-xl border border-blue-300/20 bg-blue-900/40 p-5">

            <div className="flex items-center gap-3">

              <Loader2
                size={25}
                className="animate-spin text-[#12B6AE]"
              />

              <div>
                <p className="font-bold">
                  {loading
                    ? "Preparing Your Classroom..."
                    : "Connecting to Zoom..."}
                </p>

                <p className="mt-1 text-xs text-blue-200">
                  Allow camera and microphone permissions when prompted.
                </p>
              </div>

            </div>

          </div>
        )}

        {/* ERROR */}

        {error && (
          <div className="mb-5 rounded-xl border border-red-400/30 bg-red-950/60 p-5">

            <div className="flex items-start gap-3">

              <AlertCircle
                size={23}
                className="shrink-0 text-red-400"
              />

              <div>
                <h3 className="font-bold text-red-200">
                  Classroom Connection Error
                </h3>

                <p className="mt-2 text-sm leading-6 text-red-100">
                  {error}
                </p>
              </div>

            </div>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"
            >
              <RefreshCw size={16} />
              Try Again
            </button>

          </div>
        )}

        {/* ZOOM CLIENT VIEW */}

        <section className="relative min-h-[650px] overflow-hidden rounded-xl bg-black">

          {!joined && !error && (
            <div className="flex min-h-[650px] flex-col items-center justify-center p-6 text-center">

              <Video
                size={55}
                className="mb-5 text-[#12B6AE]"
              />

              <h3 className="text-lg font-bold">
                MedCraft Zoom Classroom
              </h3>

              <p className="mt-2 max-w-md text-sm leading-6 text-blue-200">
                Your Zoom meeting will appear here once the connection is ready.
              </p>

            </div>
          )}

        </section>

        {/* FOOTER */}

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-5">

          <div className="flex items-center gap-2 text-sm text-blue-200">

            <ShieldCheck
              size={18}
              className="text-[#12B6AE]"
            />

            Secure MedCraft Classroom

          </div>

          <p className="text-xs text-blue-300">
            Bridging Skills to Virtual Healthcare
          </p>

        </footer>

      </div>

    </main>
  );
}
