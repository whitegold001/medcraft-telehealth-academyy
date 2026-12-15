
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseMedical,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock3,
  Globe2,
  GraduationCap,
  Mail,
  MessageCircle,
  Menu,
  MessageSquareQuote,
  Monitor,
  Play,
  Quote,
  ShieldCheck,
  Star,
  Stethoscope,
  Users,
  Video,
  X,
  HeartPulse,
  Sparkles,
  MoveUpRight,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

/* =====================================================
   TYPES
===================================================== */

type HomepageSettings = {
  id: number;
  hero_kicker: string;
  hero_title: string;
  hero_description: string;
  video_title: string;
  video_description: string;
  video_url?: string | null;
};

type SiteUpdate = {
  id: string;
  title: string | null;
  content: string | null;
  category: string | null;
  status: string | null;
  media_url?: string | null;
  created_at: string;
};

type Coach = {
  id: string;
  full_name: string;
  role_title: string;
  biography: string | null;
  photo_url: string | null;
  display_order: number;
};

type HomepageVideo = {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  display_order: number;
};

type HomepageTestimonial = {
  id: string;
  student_name: string;
  programme: string | null;
  cohort: string | null;
  testimonial: string;
  photo_url: string | null;
  rating: number;
  status: string;
  created_at: string;
};

/* =====================================================
   DEFAULT SETTINGS
===================================================== */

const defaultSettings: HomepageSettings = {
  id: 1,
  hero_kicker: "MEDCRAFT TELEHEALTH ACADEMY",
  hero_title:
    "Become a Certified Medical Virtual Assistant From Anywhere in the World.",
  hero_description:
    "Gain practical, industry-relevant telehealth skills through expert-led online training and prepare for a rewarding career in virtual healthcare.",
  video_title: "Discover MedCraft Telehealth Academy",
  video_description:
    "Explore our academy, discover our programmes and see how we prepare learners for the future of virtual healthcare.",
  video_url: null,
};

/* =====================================================
   HERO SLIDES
===================================================== */

const heroSlides = [
  {
    image: "/images/medcraft-hero-premium.webp",
    kicker: "BRIDGING SKILLS TO VIRTUAL HEALTHCARE",
    title:
      "Become a Certified Medical Virtual Assistant From Anywhere in the World.",
    description:
      "Gain practical, industry-relevant telehealth skills through expert-led online training and prepare for a rewarding career in virtual healthcare.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=2000&q=85",
    kicker: "LEARN. DEVELOP. EXCEL.",
    title: "Build Skills That Transform Healthcare.",
    description:
      "Develop practical knowledge in medical administration, patient coordination, healthcare communication and digital healthcare workflows.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=2000&q=85",
    kicker: "YOUR FUTURE STARTS HERE",
    title: "Prepare for a New World of Virtual Healthcare.",
    description:
      "Build professional confidence and develop the competencies needed to support modern healthcare teams.",
  },
];

/* =====================================================
   FEATURES
===================================================== */

const features = [
  {
    icon: GraduationCap,
    number: "01",
    title: "Expert-Led Education",
    description:
      "Learn through structured programmes designed around modern healthcare support workflows.",
  },
  {
    icon: Monitor,
    number: "02",
    title: "Practical Digital Skills",
    description:
      "Develop hands-on knowledge of telehealth platforms and digital healthcare administration.",
  },
  {
    icon: ShieldCheck,
    number: "03",
    title: "Professional Standards",
    description:
      "Understand patient confidentiality, healthcare privacy and professional communication.",
  },
  {
    icon: BriefcaseMedical,
    number: "04",
    title: "Career Preparation",
    description:
      "Build the competencies and confidence needed to support virtual healthcare teams.",
  },
];

const benefits = [
  "Live online instructor-led sessions",
  "Practical assignments and training",
  "Industry-relevant learning materials",
  "Professional certification opportunities",
  "Career guidance and development",
];

type NavigationItem = {
  label: string;
  href?: string;
  items?: [string, string][];
};

const navigation: NavigationItem[] = [
  { label: "Home", href: "#home" },
  { label: "The Academy", items: [["About MedCraft", "/about"], ["Our Coaches", "/coaches"]] },
  { label: "Programmes", items: [["Medical Virtual Assistant", "/programmes/medical-virtual-assistant"], ["Medical Scribing", "/programmes/medical-scribing"], ["Electronic Health Records", "/programmes/electronic-health-records"], ["Revenue Cycle Management", "/programmes/revenue-cycle-management"], ["Remote Patient Monitoring", "/programmes/remote-patient-monitoring"], ["Healthcare Administration", "/programmes/healthcare-administration"]] },
  { label: "Discover", items: [["Student Testimonials", "#testimonials"], ["Introduction Videos", "#introduction"], ["News & Updates", "#updates"], ["FAQs", "#faqs"]] },
  { label: "Contact", href: "#contact" },
];

/* =====================================================
   HELPERS
===================================================== */

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function getVideoEmbed(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];

      return id
        ? `https://www.youtube.com/embed/${id}?playsinline=1&rel=0`
        : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const segments = parsed.pathname.split("/").filter(Boolean);

      const id =
        parsed.searchParams.get("v") ||
        (["embed", "shorts", "live"].includes(segments[0])
          ? segments[1]
          : null);

      return id
        ? `https://www.youtube.com/embed/${id}?playsinline=1&rel=0`
        : null;
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);

      const id =
        host === "player.vimeo.com" ? segments[1] : segments[0];

      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }

  return null;
}

function isDirectVideo(url: string) {
  try {
    const parsed = new URL(url);

    return (
      parsed.protocol === "https:" &&
      /\.(mp4|webm|ogg|mov)$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function getExternalVideoUrl(url: string) {
  try {
    const parsed = new URL(url);

    return ["http:", "https:"].includes(parsed.protocol)
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

/* =====================================================
   REUSABLE SECTION HEADER
===================================================== */

function SectionHeading({
  eyebrow,
  title,
  description,
  light = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  light?: boolean;
}) {
  return (
    <div className="mx-auto mb-14 max-w-3xl text-center">
      <div
        className={`mb-5 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.2em] ${
          light
            ? "border-white/15 bg-white/10 text-teal-200"
            : "border-teal-100 bg-teal-50 text-[#0B9E99]"
        }`}
      >
        <Sparkles size={13} />
        {eyebrow}
      </div>

      <h2
        className={`text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-[46px] ${
          light ? "text-white" : "text-[#082C8B]"
        }`}
      >
        {title}
      </h2>

      {description && (
        <p
          className={`mx-auto mt-5 max-w-2xl text-sm leading-8 sm:text-base ${
            light ? "text-blue-100" : "text-slate-500"
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}

/* =====================================================
   MAIN HOMEPAGE
===================================================== */

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const db = supabase as any;

  const [settings, setSettings] =
    useState<HomepageSettings>(defaultSettings);

  const [updates, setUpdates] = useState<SiteUpdate[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [videos, setVideos] = useState<HomepageVideo[]>([]);
  const [testimonials, setTestimonials] =
    useState<HomepageTestimonial[]>([]);

  const [contentLoading, setContentLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedUpdate, setSelectedUpdate] =
    useState<SiteUpdate | null>(null);

  const [newsPage, setNewsPage] = useState(0);
  const [testimonialPage, setTestimonialPage] = useState(0);
  const [cardsPerPage, setCardsPerPage] = useState(3);
  const [newsDirection, setNewsDirection] = useState(1);
  const [newsPaused, setNewsPaused] = useState(false);

  /* =====================================================
     LOAD SUPABASE CONTENT
  ===================================================== */

  const loadHomepageContent = useCallback(
    async (showLoader = false) => {
      if (showLoader) setContentLoading(true);

      try {
        const [
          settingsResult,
          updatesResult,
          coachesResult,
          videosResult,
          testimonialsResult,
        ] = await Promise.all([
          db
            .from("site_homepage_settings")
            .select(
              "id,hero_kicker,hero_title,hero_description,video_title,video_description,video_url"
            )
            .eq("id", 1)
            .maybeSingle(),

          db
            .from("site_updates")
            .select(
              "id,title,content,category,status,media_url,created_at"
            )
            .eq("status", "published")
            .order("created_at", { ascending: false })
            .limit(18),

          db
            .from("site_coaches")
            .select(
              "id,full_name,role_title,biography,photo_url,display_order"
            )
            .eq("is_published", true)
            .order("display_order", { ascending: true })
            .limit(12),

          db
            .from("site_homepage_videos")
            .select("id,title,description,video_url,display_order")
            .eq("is_published", true)
            .order("display_order", { ascending: true })
            .limit(4),

          db
            .from("student_testimonials")
            .select(
              "id,student_name,programme,cohort,testimonial,photo_url,rating,status,created_at"
            )
            .eq("status", "published")
            .order("created_at", { ascending: false })
            .limit(18),
        ]);

        if (!settingsResult.error && settingsResult.data) {
          setSettings({
            ...defaultSettings,
            ...settingsResult.data,
          });
        }

        if (!updatesResult.error) {
          setUpdates((updatesResult.data || []) as SiteUpdate[]);
        } else {
          console.warn("Updates loading error:", updatesResult.error.message);
        }

        if (!coachesResult.error) {
          setCoaches((coachesResult.data || []) as Coach[]);
        } else {
          console.warn("Coaches loading error:", coachesResult.error.message);
        }

        if (!videosResult.error) {
          const listed = (videosResult.data || []) as HomepageVideo[];

          if (listed.length > 0) {
            setVideos(listed);
          } else if (
            !settingsResult.error &&
            settingsResult.data?.video_url
          ) {
            setVideos([
              {
                id: "legacy-homepage-video",
                title:
                  settingsResult.data.video_title ||
                  "MedCraft Introduction",
                description:
                  settingsResult.data.video_description || "",
                video_url: settingsResult.data.video_url,
                display_order: 1,
              },
            ]);
          } else {
            setVideos([]);
          }
        } else {
          console.warn("Video loading error:", videosResult.error.message);
        }

        if (!testimonialsResult.error) {
          setTestimonials(
            (testimonialsResult.data || []) as HomepageTestimonial[]
          );
        } else {
          setTestimonials([]);
          console.warn(
            "Testimonials loading error:",
            testimonialsResult.error.message
          );
        }
      } catch (error) {
        console.error("Homepage loading error:", error);
      } finally {
        setContentLoading(false);
      }
    },
    [db]
  );

  useEffect(() => {
    void loadHomepageContent(true);
  }, [loadHomepageContent]);

  /* =====================================================
     AUTOMATIC CONTENT REFRESH
  ===================================================== */

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void loadHomepageContent(false);
      }
    };

    const timer = window.setInterval(refresh, 60000);

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadHomepageContent]);

  /* =====================================================
     RESPONSIVE CAROUSELS
  ===================================================== */

  useEffect(() => {
    const update = () => {
      setCardsPerPage(
        window.innerWidth >= 1024
          ? 3
          : window.innerWidth >= 640
            ? 2
            : 1
      );
    };

    update();

    window.addEventListener("resize", update);

    return () => window.removeEventListener("resize", update);
  }, []);

  const newsPageCount = Math.max(
    1,
    Math.ceil(updates.length / cardsPerPage)
  );

  const testimonialPageCount = Math.max(
    1,
    Math.ceil(testimonials.length / cardsPerPage)
  );

  const visibleNews = updates.slice(
    newsPage * cardsPerPage,
    newsPage * cardsPerPage + cardsPerPage
  );

  const visibleTestimonials = testimonials.slice(
    testimonialPage * cardsPerPage,
    testimonialPage * cardsPerPage + cardsPerPage
  );

  useEffect(() => {
    if (newsPage >= newsPageCount) setNewsPage(0);

    if (testimonialPage >= testimonialPageCount) {
      setTestimonialPage(0);
    }
  }, [
    newsPage,
    newsPageCount,
    testimonialPage,
    testimonialPageCount,
  ]);

  /* =====================================================
     AUTOMATIC SLIDERS
  ===================================================== */

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentSlide((previous) => (previous + 1) % heroSlides.length);
    }, 7000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (newsPageCount < 2 || newsPaused) return;

    const timer = window.setInterval(() => {
      setNewsDirection(1);
      setNewsPage((previous) => (previous + 1) % newsPageCount);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [newsPageCount, newsPaused]);

  useEffect(() => {
    if (testimonialPageCount < 2) return;

    const timer = window.setInterval(() => {
      setTestimonialPage(
        (previous) => (previous + 1) % testimonialPageCount
      );
    }, 8500);

    return () => window.clearInterval(timer);
  }, [testimonialPageCount]);

  /* =====================================================
     ANNOUNCEMENT MODAL
  ===================================================== */

  useEffect(() => {
    if (!selectedUpdate) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedUpdate(null);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedUpdate]);

  const slide = heroSlides[currentSlide];

  /* =====================================================
     RENDER
  ===================================================== */

  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-800">

      {/* =================================================
          GLOBAL STYLES
      ================================================= */}

      <style jsx global>{`
        html {
          scroll-behavior: smooth;
          scroll-padding-top: 100px;
        }

        body {
          -webkit-font-smoothing: antialiased;
        }

        .mc-section {
          position: relative;
        }

        .mc-glass {
          background: rgba(255, 255, 255, 0.86);
          backdrop-filter: blur(20px);
        }

        .mc-social { display:inline-flex; height:44px; width:44px; align-items:center; justify-content:center; border:1px solid rgba(255,255,255,.12); border-radius:14px; background:rgba(255,255,255,.09); color:#dbeafe; transition:transform .25s ease,background .25s ease,color .25s ease; }
        .mc-social svg { width:20px; height:20px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
        .mc-social:hover { transform:translateY(-4px); background:#12B6AE; color:#062D4C; }
        details summary::-webkit-details-marker { display:none; }

        .mc-hero-zoom {
          animation: mcHeroZoom 9s ease-out both;
        }

        @keyframes mcHeroZoom {
          from {
            transform: scale(1.09);
          }
          to {
            transform: scale(1);
          }
        }

        @keyframes mcFloat {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-12px);
          }
        }

        @keyframes mcPulse {
          0%, 100% {
            opacity: 0.35;
            transform: scale(1);
          }
          50% {
            opacity: 0.7;
            transform: scale(1.12);
          }
        }

        .mc-float {
          animation: mcFloat 7s ease-in-out infinite;
        }

        .mc-pulse {
          animation: mcPulse 7s ease-in-out infinite;
        }

        .mc-line {
          height: 3px;
          width: 0;
          transition: width 0.35s ease;
        }

        .mc-card:hover .mc-line {
          width: 45px;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* =================================================
          TOP ANNOUNCEMENT BAR
      ================================================= */}

      <div className="bg-[#061B50] px-4 py-2.5 text-center text-[10px] font-bold uppercase tracking-[0.18em] text-blue-100 sm:text-[11px]">
        <span className="text-[#12B6AE]">
          MedCraft Telehealth Academy
        </span>

        <span className="mx-3 text-white/30">|</span>

        Bridging Skills to Virtual Healthcare
      </div>

      {/* =================================================
          NAVIGATION
      ================================================= */}

      <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 shadow-[0_5px_30px_rgba(8,44,139,0.05)] backdrop-blur-xl">

        <div className="mx-auto flex h-[82px] max-w-7xl items-center justify-between px-5 lg:px-8">

          <Link
            href="/"
            aria-label="MedCraft homepage"
            className="flex shrink-0 items-center"
          >
            <Image
              src="/logo/medcraft-logo.png"
              alt="MedCraft Telehealth Academy"
              width={230}
              height={82}
              priority
              className="h-14 w-44 object-contain object-left sm:w-52"
            />
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {navigation.map((item) => item.items?.length ? (
              <div key={item.label} className="group relative">
                <button type="button" aria-haspopup="true" className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-[12px] font-extrabold text-slate-600 transition hover:bg-blue-50 hover:text-[#082C8B] focus:outline-none focus:ring-2 focus:ring-[#12B6AE]">
                  {item.label}<ChevronDown size={14} className="transition-transform group-hover:rotate-180" />
                </button>
                <div className="invisible absolute left-0 top-full z-[70] max-h-[70vh] w-72 translate-y-2 overflow-y-auto rounded-2xl border border-slate-100 bg-white p-2 opacity-0 shadow-[0_22px_55px_rgba(8,44,139,.16)] transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                  {(item.items ?? []).map(([label, href]) => <Link key={label} href={href} className="block rounded-xl px-4 py-3 text-[12px] font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-[#082C8B]">{label}</Link>)}
                </div>
              </div>
            ) : <a key={item.label} href={item.href ?? "#home"} className="rounded-xl px-3 py-3 text-[12px] font-extrabold text-slate-600 transition hover:bg-blue-50 hover:text-[#082C8B]">{item.label}</a>)}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <Link
              href="/student/login"
              className="rounded-xl px-4 py-3 text-xs font-extrabold text-[#082C8B] transition hover:bg-blue-50"
            >
              Student Login
            </Link>

            <Link
              href="/register"
              className="group inline-flex items-center gap-3 rounded-xl bg-[#082C8B] px-5 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-blue-900/10 transition hover:-translate-y-0.5 hover:bg-[#12B6AE] hover:text-[#062D4C]"
            >
              Register Now
              <ArrowRight
                size={16}
                className="transition group-hover:translate-x-1"
              />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            className="rounded-xl bg-blue-50 p-3 text-[#082C8B] lg:hidden"
          >
            {menuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-slate-100 bg-white lg:hidden"
            >
              <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-5">
                {navigation.map((item) => item.items?.length ? (
                  <details key={item.label} className="group rounded-xl">
                    <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl px-4 py-3.5 text-sm font-extrabold text-slate-700 transition hover:bg-teal-50 hover:text-[#082C8B]">{item.label}<ChevronDown size={17} className="transition-transform group-open:rotate-180" /></summary>
                    <div className="ml-3 mt-1 space-y-1 border-l-2 border-teal-100 pl-3">
                      {(item.items ?? []).map(([label, href]) => <Link key={label} href={href} onClick={() => setMenuOpen(false)} className="block rounded-lg px-4 py-3 text-[13px] font-semibold text-slate-500 transition hover:bg-blue-50 hover:text-[#082C8B]">{label}</Link>)}
                    </div>
                  </details>
                ) : <a key={item.label} href={item.href ?? "#home"} onClick={() => setMenuOpen(false)} className="rounded-xl px-4 py-3.5 text-sm font-extrabold text-slate-700 transition hover:bg-teal-50 hover:text-[#082C8B]">{item.label}</a>)}

                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="mt-3 rounded-xl bg-[#082C8B] px-5 py-4 text-center text-sm font-extrabold text-white"
                >
                  Register for Next Cohort
                </Link>

                <Link
                  href="/student/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-5 py-3 text-center text-sm font-bold text-[#082C8B]"
                >
                  Student Login
                </Link>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* =================================================
          HERO
      ================================================= */}

      <section
        id="home"
        className="relative isolate min-h-[680px] overflow-hidden bg-[#061B50] lg:min-h-[760px]"
      >
        <div className="absolute inset-0 -z-10">
          <AnimatePresence mode="sync">
            <motion.img
              key={currentSlide}
              src={slide.image}
              alt="MedCraft healthcare education"
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1 }}
              className="absolute inset-0 h-full w-full object-cover object-[68%_center]"
            />
          </AnimatePresence>

          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,14,43,.97)_0%,rgba(5,25,68,.93)_37%,rgba(8,44,139,.66)_67%,rgba(8,44,139,.16)_100%)]" />

          <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(18,182,174,.24),transparent_35%)]" />

          <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[#061B50] to-transparent" />

          <div className="mc-pulse absolute -left-24 top-20 h-72 w-72 rounded-full bg-teal-400/20 blur-[100px]" />
        </div>

        <div className="pointer-events-none absolute right-[10%] top-[17%] hidden h-64 w-64 rounded-full border border-white/15 lg:block" />

        <div className="pointer-events-none absolute right-[14%] top-[23%] hidden h-48 w-48 rounded-full border border-teal-300/25 lg:block" />

        <div className="relative mx-auto flex min-h-[680px] max-w-7xl items-center px-5 pb-28 pt-20 lg:min-h-[760px] lg:px-8">

          <motion.div
            key={`hero-content-${currentSlide}`}
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="max-w-3xl text-white"
          >
            <div className="mb-7 inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-xl">
              <span className="h-2 w-2 rounded-full bg-[#12B6AE]" />

              <span className="text-[10px] font-extrabold uppercase tracking-[0.19em] text-teal-100 sm:text-xs">
                {currentSlide === 0
                  ? settings.hero_kicker || slide.kicker
                  : slide.kicker}
              </span>
            </div>

            <h1 className="max-w-[850px] text-[2.7rem] font-black leading-[1.06] tracking-[-0.045em] sm:text-5xl lg:text-[66px]">
              {currentSlide === 0
                ? settings.hero_title || slide.title
                : slide.title}
            </h1>

            <p className="mt-7 max-w-2xl text-sm leading-8 text-blue-100 sm:text-lg">
              {currentSlide === 0
                ? settings.hero_description || slide.description
                : slide.description}
            </p>

            <div className="mt-9 flex flex-col gap-4 sm:flex-row">

              <Link
                href="/register"
                className="group inline-flex items-center justify-center gap-3 rounded-xl bg-[#12B6AE] px-7 py-4 text-sm font-extrabold text-[#062D4C] shadow-[0_15px_45px_rgba(18,182,174,.2)] transition hover:-translate-y-1 hover:bg-white"
              >
                Register for Next Cohort

                <ArrowRight
                  size={18}
                  className="transition group-hover:translate-x-1"
                />
              </Link>

              <a
                href="#introduction"
                className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/40 bg-white/5 px-7 py-4 text-sm font-bold text-white backdrop-blur transition hover:bg-white hover:text-[#082C8B]"
              >
                <Play size={17} fill="currentColor" />
                Watch Introduction
              </a>
            </div>

            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-5 border-t border-white/20 pt-7">

              <div>
                <p className="text-xl font-black text-white">100%</p>
                <p className="mt-1 text-[11px] text-blue-200">
                  Online Learning
                </p>
              </div>

              <div className="h-9 w-px bg-white/20" />

              <div>
                <p className="text-xl font-black text-white">Practical</p>
                <p className="mt-1 text-[11px] text-blue-200">
                  Skills Development
                </p>
              </div>

              <div className="h-9 w-px bg-white/20" />

              <div>
                <p className="text-xl font-black text-white">Global</p>
                <p className="mt-1 text-[11px] text-blue-200">
                  Learning Access
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* SLIDE CONTROLS */}

        <div className="absolute bottom-7 left-0 right-0 mx-auto flex max-w-7xl items-center justify-between px-5 lg:px-8">

          <div className="flex gap-2">
            {heroSlides.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setCurrentSlide(index)}
                aria-label={`Show slide ${index + 1}`}
                aria-current={currentSlide === index}
                className={`h-2 rounded-full transition-all ${
                  currentSlide === index
                    ? "w-10 bg-[#12B6AE]"
                    : "w-3 bg-white/50"
                }`}
              />
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setCurrentSlide(
                  (currentSlide - 1 + heroSlides.length) %
                    heroSlides.length
                )
              }
              aria-label="Previous slide"
              className="rounded-full border border-white/40 p-3 text-white transition hover:bg-white hover:text-[#082C8B]"
            >
              <ChevronLeft size={19} />
            </button>

            <button
              type="button"
              onClick={() =>
                setCurrentSlide((currentSlide + 1) % heroSlides.length)
              }
              aria-label="Next slide"
              className="rounded-full border border-white/40 p-3 text-white transition hover:bg-white hover:text-[#082C8B]"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
      </section>

      {/* =================================================
          QUICK BENEFITS
      ================================================= */}

      <section className="relative z-10 mx-auto -mt-1 max-w-7xl px-5 lg:px-8">

        <div className="grid overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-[0_20px_65px_rgba(8,44,139,.10)] md:grid-cols-3">

          {[
            {
              icon: Globe2,
              title: "Learn Anywhere",
              description: "Flexible online education",
            },
            {
              icon: Clock3,
              title: "Structured Training",
              description: "Organised learning experience",
            },
            {
              icon: Award,
              title: "Professional Development",
              description: "Career-focused competencies",
            },
          ].map((item, index) => (
            <div
              key={item.title}
              className={`flex items-center gap-5 p-7 sm:p-9 ${
                index !== 2 ? "border-b border-slate-100 md:border-b-0 md:border-r" : ""
              }`}
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-[#12B6AE]">
                <item.icon size={26} />
              </div>

              <div>
                <h3 className="font-extrabold text-[#082C8B]">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =================================================
          ABOUT
      ================================================= */}

      <section
        id="about"
        className="mc-section overflow-hidden bg-white py-24 sm:py-32"
      >
        <div className="pointer-events-none absolute -right-32 top-20 h-80 w-80 rounded-full bg-teal-100/60 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-2 lg:gap-20 lg:px-8">

          <div className="relative">

            <div className="relative overflow-hidden rounded-[30px] bg-[#082C8B] shadow-2xl">

              <img
                src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=85"
                alt="Healthcare professional working in a clinical environment"
                loading="lazy"
                className="h-[390px] w-full object-cover sm:h-[490px]"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-[#061B50]/45 to-transparent" />
            </div>

            <div className="mc-float absolute -bottom-8 -right-2 rounded-2xl bg-[#082C8B] p-6 text-white shadow-2xl sm:-right-7 sm:p-7">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#12B6AE] text-[#062D4C]">
                <Stethoscope size={24} />
              </div>

              <p className="text-base font-extrabold">
                Healthcare Education
              </p>

              <p className="mt-1 text-xs text-blue-200">
                Skills for a digital world
              </p>
            </div>

            <div className="absolute -left-7 -top-7 -z-10 h-40 w-40 rounded-full border-[25px] border-teal-50" />
          </div>

          <div>
            <div className="mb-5 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
              <span className="h-0.5 w-8 bg-[#12B6AE]" />
              About MedCraft
            </div>

            <h2 className="text-3xl font-black leading-tight tracking-tight text-[#082C8B] sm:text-4xl lg:text-[47px]">
              Bridging Skills to Virtual Healthcare.
            </h2>

            <p className="mt-7 text-sm leading-8 text-slate-600 sm:text-base">
              MedCraft Telehealth Academy is dedicated to equipping
              learners with practical, industry-relevant competencies
              for the evolving world of virtual healthcare.
            </p>

            <p className="mt-4 text-sm leading-8 text-slate-600 sm:text-base">
              Through structured online education, practical training
              and professional development, we prepare learners to
              confidently support healthcare professionals and
              patients in digital healthcare environments.
            </p>

            <div className="mt-8 space-y-4">
              {benefits.map((benefit) => (
                <div key={benefit} className="flex items-center gap-3">
                  <CheckCircle2
                    size={19}
                    className="shrink-0 text-[#12B6AE]"
                  />

                  <span className="text-sm font-semibold text-slate-700">
                    {benefit}
                  </span>
                </div>
              ))}
            </div>

            <Link
              href="#programmes"
              className="mt-9 inline-flex items-center gap-3 rounded-xl bg-[#082C8B] px-7 py-4 text-sm font-extrabold text-white transition hover:-translate-y-1 hover:bg-[#12B6AE] hover:text-[#062D4C]"
            >
              Discover Our Programme
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================
          WHY MEDCRAFT
      ================================================= */}

      <section
        id="why-us"
        className="relative overflow-hidden bg-[#F5F9FC] py-24 sm:py-32"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(#12B6AE 0.7px, transparent 0.7px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">

          <SectionHeading
            eyebrow="The MedCraft Advantage"
            title="Education Designed for the Future of Healthcare"
            description="More than theoretical learning. We focus on practical competencies, professional confidence and relevant industry skills."
          />

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

            {features.map((feature) => (
              <article
                key={feature.number}
                className="mc-card group relative overflow-hidden rounded-2xl border border-white bg-white p-7 shadow-[0_12px_40px_rgba(8,44,139,.05)] transition duration-500 hover:-translate-y-2 hover:shadow-[0_25px_55px_rgba(8,44,139,.12)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-[#082C8B] transition duration-300 group-hover:bg-[#082C8B] group-hover:text-white">
                    <feature.icon size={26} />
                  </div>

                  <span className="text-xs font-black tracking-widest text-slate-200">
                    {feature.number}
                  </span>
                </div>

                <h3 className="mt-7 text-lg font-extrabold text-[#082C8B]">
                  {feature.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-500">
                  {feature.description}
                </p>

                <div className="mc-line mt-6 rounded-full bg-[#12B6AE]" />
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================
          PROGRAMMES
      ================================================= */}

      <section
        id="programmes"
        className="relative overflow-hidden bg-white py-24 sm:py-32"
      >
        <div className="mx-auto max-w-7xl px-5 lg:px-8">

          <SectionHeading
            eyebrow="Academic Programmes"
            title="Learn Skills That Open New Opportunities"
            description="Professional training designed to prepare learners for the growing digital healthcare industry."
          />

          <div className="mx-auto max-w-5xl overflow-hidden rounded-[30px] border border-slate-100 bg-white shadow-[0_25px_80px_rgba(8,44,139,.10)] lg:grid lg:grid-cols-[.9fr_1.1fr]">

            <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden bg-[#082C8B] lg:min-h-[540px]">

              <img
                src="https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1100&q=85"
                alt="Healthcare professional"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-45"
              />

              <div className="absolute inset-0 bg-gradient-to-br from-[#061B50]/95 via-[#082C8B]/80 to-[#12B6AE]/60" />

              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border-[30px] border-white/10" />

              <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl border border-white/30 bg-white/10 text-white shadow-xl backdrop-blur-lg">
                <BriefcaseMedical size={52} />
              </div>

              <div className="absolute bottom-7 left-7">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-teal-200">
                  MedCraft Professional Training
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-center p-7 sm:p-11">

              <span className="w-fit rounded-full border border-teal-100 bg-teal-50 px-4 py-2 text-[10px] font-extrabold uppercase tracking-widest text-teal-800">
                Featured Programme
              </span>

              <h3 className="mt-7 text-2xl font-black leading-tight text-[#082C8B] sm:text-3xl">
                Medical Virtual Assistant Bootcamp
              </h3>

              <p className="mt-5 text-sm leading-8 text-slate-500">
                Develop practical knowledge and professional
                competencies required to support healthcare
                professionals through virtual healthcare services.
              </p>

              <div className="mt-7 grid gap-5 sm:grid-cols-2">

                {[
                  [Monitor, "Online Learning"],
                  [Users, "Instructor-Led Sessions"],
                  [ShieldCheck, "HIPAA Education"],
                  [Award, "Certification Opportunities"],
                ].map(([Icon, label]: any) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 text-xs font-bold text-slate-600"
                  >
                    <Icon size={19} className="shrink-0 text-[#12B6AE]" />
                    {label}
                  </div>
                ))}
              </div>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/programmes/medical-virtual-assistant"
                  className="inline-flex items-center justify-center gap-3 rounded-xl border border-slate-200 px-6 py-4 text-sm font-extrabold text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-50"
                >
                  Explore Programme Details <MoveUpRight size={16} />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#082C8B] px-7 py-4 text-sm font-extrabold text-white transition hover:bg-[#12B6AE] hover:text-[#062D4C]"
                >
                  Register for Next Cohort <ArrowRight size={17} />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Medical Virtual Assistant", "Practical remote healthcare support and patient coordination skills.", "/programmes/medical-virtual-assistant"],
              ["Medical Scribing", "Clinical documentation concepts, terminology and note preparation.", "/programmes/medical-scribing"],
              ["Electronic Health Records", "Digital patient record workflows, data quality and privacy.", "/programmes/electronic-health-records"],
              ["Revenue Cycle Management", "Healthcare billing, claims lifecycle and revenue operations.", "/programmes/revenue-cycle-management"],
              ["Remote Patient Monitoring", "Remote monitoring workflows and patient coordination.", "/programmes/remote-patient-monitoring"],
              ["Healthcare Administration", "Administrative, scheduling and communication skills.", "/programmes/healthcare-administration"],
            ].map(([title, description, href]) => (
              <Link key={title} href={href} className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-[#0B9E99]"><BookOpen size={21}/></div>
                <h3 className="mt-5 text-base font-black text-[#082C8B]">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-slate-500">{description}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-xs font-extrabold text-[#0B9E99]">Explore programme <ArrowRight size={14} className="transition group-hover:translate-x-1"/></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================
          COACHES
      ================================================= */}

      <section
        id="coaches"
        className="relative overflow-hidden bg-[#F3F8FC] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-7xl px-5 lg:px-8">

          <SectionHeading
            eyebrow="Meet the Team"
            title="Learn with Experienced Coaches"
            description="Meet the professionals guiding the MedCraft learning experience."
          />

          {coaches.length > 0 ? (
            <div className="mx-auto max-w-5xl space-y-7">

              {coaches.map((coach, index) => {
                const imageOnLeft = index % 2 === 0;

                return (
                  <article
                    key={coach.id}
                    className="group grid overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_18px_55px_rgba(8,44,139,.08)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_25px_70px_rgba(8,44,139,.14)] md:min-h-[420px] md:grid-cols-2"
                  >
                    <div
                      className={`relative min-h-[340px] overflow-hidden bg-[#082C8B] ${
                        imageOnLeft ? "md:order-1" : "md:order-2"
                      }`}
                    >
                      {coach.photo_url ? (
                        <img
                          src={coach.photo_url}
                          alt={`Portrait of ${coach.full_name}`}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-contain p-4 transition duration-700 group-hover:scale-[1.025] sm:p-6"
                        />
                      ) : (
                        <div className="flex h-full min-h-[340px] flex-col items-center justify-center text-teal-100">
                          <Users size={60} strokeWidth={1.3} />
                          <span className="mt-4 text-xs font-bold uppercase tracking-widest">
                            Coach Portrait
                          </span>
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-[#061B50]/20 to-transparent" />
                    </div>

                    <div
                      className={`flex flex-col justify-center bg-gradient-to-br from-white to-[#F0FBFA] px-7 py-10 sm:px-11 ${
                        imageOnLeft ? "md:order-2" : "md:order-1"
                      }`}
                    >
                      <span className="w-fit rounded-full bg-teal-50 px-4 py-2 text-[10px] font-extrabold uppercase tracking-widest text-teal-800">
                        Meet Your Coach
                      </span>

                      <h3 className="mt-6 text-2xl font-black text-[#082C8B] sm:text-3xl">
                        {coach.full_name}
                      </h3>

                      <p className="mt-3 text-xs font-extrabold uppercase tracking-wider text-[#12B6AE]">
                        {coach.role_title}
                      </p>

                      <div className="mt-6 h-1 w-12 rounded-full bg-[#12B6AE]" />

                      {coach.biography && (
                        <p className="mt-6 whitespace-pre-line text-sm leading-8 text-slate-600">
                          {coach.biography}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Users size={38} className="mx-auto text-slate-300" />

              <h3 className="mt-4 font-bold text-[#082C8B]">
                Meet Our Coaches
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-slate-500">
                Coach profiles and photographs will appear here when
                published through the admin Homepage Content Manager.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* =================================================
          TESTIMONIALS
      ================================================= */}

      <section
        id="testimonials"
        className="relative overflow-hidden bg-white py-24 sm:py-32"
      >
        <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-teal-100/50 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">

          <div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">

            <div className="max-w-3xl">
              <div className="mb-5 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
                <MessageSquareQuote size={17} />
                Student Voices
              </div>

              <h2 className="text-3xl font-black leading-tight text-[#082C8B] sm:text-4xl lg:text-5xl">
                Stories from the MedCraft Community
              </h2>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-500">
                Discover experiences shared by learners from MedCraft
                Telehealth Academy.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="mr-2 text-xs font-semibold text-slate-400">
                {testimonials.length} published stories
              </span>

              {testimonialPageCount > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous testimonials"
                    onClick={() =>
                      setTestimonialPage(
                        (page) =>
                          (page - 1 + testimonialPageCount) %
                          testimonialPageCount
                      )
                    }
                    className="rounded-full border border-slate-200 p-3 text-[#082C8B] transition hover:border-[#12B6AE]"
                  >
                    <ChevronLeft size={19} />
                  </button>

                  <button
                    type="button"
                    aria-label="Next testimonials"
                    onClick={() =>
                      setTestimonialPage(
                        (page) => (page + 1) % testimonialPageCount
                      )
                    }
                    className="rounded-full border border-slate-200 p-3 text-[#082C8B] transition hover:border-[#12B6AE]"
                  >
                    <ChevronRight size={19} />
                  </button>
                </>
              )}
            </div>
          </div>

          {testimonials.length > 0 ? (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`testimonials-${testimonialPage}-${cardsPerPage}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.35 }}
                className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {visibleTestimonials.map((item) => (
                  <article
                    key={item.id}
                    className="flex min-h-[310px] flex-col rounded-3xl border border-slate-100 bg-gradient-to-br from-white via-white to-[#EFFBF9] p-7 shadow-[0_15px_45px_rgba(8,44,139,.06)] transition duration-500 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <div className="flex items-center justify-between">
                      <Quote
                        size={28}
                        className="text-[#12B6AE]"
                      />

                      <div className="flex gap-0.5">
                        {Array.from({
                          length: Math.max(
                            0,
                            Math.min(5, item.rating || 5)
                          ),
                        }).map((_, index) => (
                          <Star
                            key={index}
                            size={14}
                            fill="currentColor"
                            className="text-amber-400"
                          />
                        ))}
                      </div>
                    </div>

                    <p className="mt-6 flex-1 whitespace-pre-line text-sm leading-8 text-slate-600">
                      “{item.testimonial}”
                    </p>

                    <div className="mt-7 flex items-center gap-3 border-t border-slate-200/80 pt-5">
                      {item.photo_url ? (
                        <img
                          src={item.photo_url}
                          alt={item.student_name}
                          loading="lazy"
                          className="h-12 w-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#082C8B] text-sm font-black text-white">
                          {item.student_name
                            .split(/\s+/)
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-[#082C8B]">
                          {item.student_name}
                        </h3>

                        <p className="mt-1 truncate text-xs text-slate-500">
                          {item.programme || "MedCraft Learner"}
                          {item.cohort ? ` · ${item.cohort}` : ""}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F7FAFC] p-10 text-center">
              <MessageSquareQuote
                size={34}
                className="mx-auto text-slate-300"
              />

              <p className="mt-4 text-sm font-semibold text-slate-600">
                Approved student testimonials will appear here when
                published by the academy.
              </p>
            </div>
          )}

          {testimonialPageCount > 1 && (
            <div className="mt-8 flex justify-center gap-2">
              {Array.from({ length: testimonialPageCount }).map(
                (_, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={`Show testimonial page ${index + 1}`}
                    onClick={() => setTestimonialPage(index)}
                    className={`h-2.5 rounded-full transition-all ${
                      testimonialPage === index
                        ? "w-9 bg-[#12B6AE]"
                        : "w-2.5 bg-slate-300"
                    }`}
                  />
                )
              )}
            </div>
          )}
        </div>
      </section>

      {/* =================================================
          VIDEO GALLERY
      ================================================= */}

      <section
        id="introduction"
        className="relative overflow-hidden bg-[#061B50] py-24 text-white sm:py-32"
      >
        <div className="pointer-events-none absolute -right-32 -top-24 h-[420px] w-[420px] rounded-full bg-[#12B6AE]/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">

          <SectionHeading
            eyebrow="Watch & Explore"
            title={settings.video_title}
            description={settings.video_description}
            light
          />

          <div className="mb-10 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-3 text-xs font-semibold text-teal-100">
              <Video size={16} />
              Official Academy Videos
              <span className="text-white/40">|</span>
              Up to 4 videos
            </div>
          </div>

          {videos.length > 0 ? (
            <div className="grid gap-7 md:grid-cols-2">
              {videos.slice(0, 4).map((item, index) => {
                const embed = getVideoEmbed(item.video_url);
                const direct = isDirectVideo(item.video_url);
                const externalUrl = getExternalVideoUrl(item.video_url);

                return (
                  <article
                    key={item.id}
                    className="group overflow-hidden rounded-3xl border border-white/10 bg-white text-slate-800 shadow-2xl transition duration-500 hover:-translate-y-1"
                  >
                    <div
                      className="relative w-full overflow-hidden bg-black"
                      style={{ aspectRatio: "16 / 9" }}
                    >
                      {direct ? (
                        <video
                          src={item.video_url}
                          controls
                          playsInline
                          preload="metadata"
                          className="absolute inset-0 h-full w-full bg-black object-contain"
                        />
                      ) : embed ? (
                        <iframe
                          src={embed}
                          title={item.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          loading="lazy"
                          referrerPolicy="strict-origin-when-cross-origin"
                          className="absolute inset-0 h-full w-full border-0 bg-black"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-5 text-center text-sm text-white">
                          This video link could not be embedded.
                        </div>
                      )}

                      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-white/20 bg-black/50 px-4 py-2 text-[10px] font-extrabold uppercase tracking-widest text-white backdrop-blur">
                        Video {String(index + 1).padStart(2, "0")}
                      </div>
                    </div>

                    <div className="p-6 sm:p-7">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#12B6AE]">
                        MedCraft Academy
                      </p>

                      <h3 className="mt-3 text-xl font-black text-[#082C8B]">
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="mt-3 text-sm leading-7 text-slate-500">
                          {item.description}
                        </p>
                      )}

                      {externalUrl && !direct && (
                        <a
                          href={externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"
                        >
                          Open Original Video
                          <MoveUpRight size={16} />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl rounded-3xl border border-dashed border-white/20 bg-white/5 p-12 text-center">
              <Play size={36} className="mx-auto text-[#12B6AE]" />

              <h3 className="mt-5 text-xl font-bold text-white">
                Introduction Videos Coming Soon
              </h3>

              <p className="mt-3 text-sm leading-7 text-blue-100">
                Academy videos will appear here when uploaded and
                published through the admin Video Gallery.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* =================================================
          NEWS AND ANNOUNCEMENTS
      ================================================= */}

      <section
        id="updates"
        className="relative overflow-hidden bg-[#F5F9FC] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-7xl px-5 lg:px-8">

          <div className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">

            <div>
              <div className="mb-5 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
                <CalendarDays size={17} />
                News & Announcements
              </div>

              <h2 className="text-3xl font-black text-[#082C8B] sm:text-4xl lg:text-5xl">
                Latest from MedCraft
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-500">
                Academy news, cohort notices, learning updates and
                important announcements.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-400">
                {contentLoading
                  ? "Updating news..."
                  : `${updates.length} published updates`}
              </span>

              {newsPageCount > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous news"
                    onClick={() => {
                      setNewsDirection(-1);
                      setNewsPage(
                        (page) => (page - 1 + newsPageCount) % newsPageCount
                      );
                    }}
                    className="rounded-full border border-slate-200 bg-white p-3 text-[#082C8B] transition hover:border-[#12B6AE]"
                  >
                    <ChevronLeft size={19} />
                  </button>

                  <button
                    type="button"
                    aria-label="Next news"
                    onClick={() => {
                      setNewsDirection(1);
                      setNewsPage((page) => (page + 1) % newsPageCount);
                    }}
                    className="rounded-full border border-slate-200 bg-white p-3 text-[#082C8B] transition hover:border-[#12B6AE]"
                  >
                    <ChevronRight size={19} />
                  </button>
                </>
              )}
            </div>
          </div>

          {updates.length > 0 ? (
            <div
              onMouseEnter={() => setNewsPaused(true)}
              onMouseLeave={() => setNewsPaused(false)}
              onFocusCapture={() => setNewsPaused(true)}
              onBlurCapture={(event) => {
                if (
                  !event.currentTarget.contains(
                    event.relatedTarget as Node | null
                  )
                ) {
                  setNewsPaused(false);
                }
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`news-${newsPage}-${cardsPerPage}`}
                  initial={{
                    opacity: 0,
                    x: newsDirection > 0 ? 25 : -25,
                  }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{
                    opacity: 0,
                    x: newsDirection > 0 ? -25 : 25,
                  }}
                  transition={{ duration: 0.35 }}
                  className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {visibleNews.map((item) => (
                    <article
                      key={item.id}
                      className="group flex min-h-[410px] flex-col overflow-hidden rounded-3xl border border-white bg-white shadow-[0_15px_45px_rgba(8,44,139,.06)] transition duration-500 hover:-translate-y-2 hover:shadow-[0_25px_60px_rgba(8,44,139,.13)]"
                    >
                      {item.media_url ? (
                        <div className="relative h-52 shrink-0 overflow-hidden bg-slate-100">
                          <img
                            src={item.media_url}
                            alt={item.title || "MedCraft update"}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-[#061B50]/40 to-transparent" />

                          <span className="absolute bottom-4 left-4 rounded-full border border-white/20 bg-[#061B50]/70 px-4 py-2 text-[10px] font-extrabold uppercase tracking-widest text-white backdrop-blur">
                            {item.category || "Academy News"}
                          </span>
                        </div>
                      ) : (
                        <div className="relative flex h-44 shrink-0 items-end overflow-hidden bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0D777D] p-6">
                          <div className="absolute -right-8 -top-16 h-48 w-48 rounded-full border-[24px] border-white/10" />

                          <span className="relative rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] font-extrabold uppercase tracking-widest text-teal-100">
                            {item.category || "Academy News"}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-1 flex-col p-6">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                          <CalendarDays size={14} />
                          {formatDate(item.created_at)}
                        </div>

                        <h3 className="mt-4 line-clamp-2 min-h-[3.5rem] text-lg font-black leading-7 text-[#082C8B]">
                          {item.title || "MedCraft Update"}
                        </h3>

                        <p className="mt-3 line-clamp-3 flex-1 whitespace-pre-line text-sm leading-7 text-slate-500">
                          {item.content}
                        </p>

                        <button
                          type="button"
                          onClick={() => setSelectedUpdate(item)}
                          className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 text-sm font-extrabold text-[#082C8B] transition hover:text-[#12B6AE]"
                        >
                          Read Full Update

                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 transition group-hover:bg-[#12B6AE] group-hover:text-white">
                            <ArrowRight size={16} />
                          </span>
                        </button>
                      </div>
                    </article>
                  ))}
                </motion.div>
              </AnimatePresence>

              {newsPageCount > 1 && (
                <div className="mt-9 flex justify-center gap-2">
                  {Array.from({ length: newsPageCount }).map(
                    (_, index) => (
                      <button
                        key={index}
                        type="button"
                        aria-label={`Show news page ${index + 1}`}
                        onClick={() => {
                          setNewsDirection(index >= newsPage ? 1 : -1);
                          setNewsPage(index);
                        }}
                        className={`h-2.5 rounded-full transition-all ${
                          newsPage === index
                            ? "w-9 bg-[#12B6AE]"
                            : "w-2.5 bg-slate-300"
                        }`}
                      />
                    )
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <BookOpen
                size={36}
                className="mx-auto text-slate-300"
              />

              <h3 className="mt-4 font-bold text-[#082C8B]">
                {contentLoading
                  ? "Loading academy news..."
                  : "New academy updates will appear here."}
              </h3>

              <p className="mt-3 text-sm text-slate-500">
                Published announcements and academy stories will
                appear in this section.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* =================================================
          ANNOUNCEMENT MODAL
      ================================================= */}

      <AnimatePresence>
        {selectedUpdate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setSelectedUpdate(null);
              }
            }}
            role="presentation"
          >
            <motion.section
              initial={{ opacity: 0, y: 25, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.25 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="update-dialog-title"
              className="max-h-[88svh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            >
              <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-slate-100 bg-white/95 p-6 backdrop-blur">
                <div className="min-w-0">
                  <span className="rounded-full bg-teal-50 px-4 py-2 text-[10px] font-extrabold uppercase tracking-widest text-teal-800">
                    {selectedUpdate.category || "Announcement"}
                  </span>

                  <h2
                    id="update-dialog-title"
                    className="mt-4 text-2xl font-black text-[#082C8B]"
                  >
                    {selectedUpdate.title || "MedCraft Update"}
                  </h2>

                  <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                    <CalendarDays size={14} />
                    {formatDate(selectedUpdate.created_at)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedUpdate(null)}
                  aria-label="Close announcement"
                  className="rounded-full border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50"
                >
                  <X size={19} />
                </button>
              </div>

              {selectedUpdate.media_url && (
                <div className="px-6 pt-6">
                  <img
                    src={selectedUpdate.media_url}
                    alt={selectedUpdate.title || "MedCraft announcement"}
                    className="max-h-[360px] w-full rounded-2xl bg-slate-50 object-contain"
                  />
                </div>
              )}

              <div className="whitespace-pre-wrap px-6 py-7 text-sm leading-8 text-slate-600">
                {selectedUpdate.content}
              </div>

              <div className="border-t border-slate-100 px-6 py-5 text-right">
                <button
                  type="button"
                  onClick={() => setSelectedUpdate(null)}
                  className="rounded-xl bg-[#082C8B] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#12B6AE] hover:text-[#062D4C]"
                >
                  Close
                </button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =================================================
          FREQUENTLY ASKED QUESTIONS
      ================================================= */}
      <section id="faqs" className="relative overflow-hidden bg-[#F5F9FC] py-24 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[.8fr_1.2fr] lg:px-8">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]"><Sparkles size={15}/> Helpful information</div>
            <h2 className="text-3xl font-black leading-tight text-[#082C8B] sm:text-4xl lg:text-5xl">Questions? We have answers.</h2>
            <p className="mt-5 max-w-md text-sm leading-8 text-slate-500">Learn more about studying with MedCraft, our training approach and how to begin.</p>
            <a href="mailto:medcraft.telehealthacademy@gmail.com" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-4 text-sm font-extrabold text-white transition hover:bg-[#12B6AE] hover:text-[#062D4C]">Contact the Academy <ArrowRight size={16}/></a>
          </div>
          <div className="space-y-3">
            {[
              ["What is MedCraft Telehealth Academy?", "MedCraft provides online education designed to help learners develop practical skills for supporting healthcare professionals and patients in digital healthcare environments."],
              ["Do I need a healthcare background to enrol?", "Our programmes welcome learners from different educational and professional backgrounds. Programme-specific entry guidance is provided during enrolment."],
              ["Are the classes conducted online?", "The academy delivers online learning. Details about live sessions, learning resources and cohort schedules are shared with registered learners."],
              ["What topics can I study?", "Depending on the programme, topics may include medical virtual assistance, healthcare administration, medical scribing, electronic health records, revenue cycle management and remote patient monitoring."],
              ["Will I receive a certificate?", "Certificate eligibility and completion requirements depend on the programme. The academy communicates the applicable requirements to learners before or during enrolment."],
              ["How do I register or ask a question?", "Use the Register Now button to begin the registration process, or email medcraft.telehealthacademy@gmail.com for enquiries."],
            ].map(([question, answer], index) => <details key={question} className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(8,44,139,.035)] transition open:border-teal-200 open:shadow-[0_15px_40px_rgba(8,44,139,.07)]" open={index === 0}><summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-left text-sm font-extrabold text-[#082C8B] sm:text-base"><span>{question}</span><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-[#0B9E99] transition group-open:rotate-45"><span className="text-xl font-normal">+</span></span></summary><p className="max-w-2xl pt-4 pr-10 text-sm leading-8 text-slate-500">{answer}</p></details>)}
          </div>
        </div>
      </section>

      {/* =================================================
          FINAL CALL TO ACTION
      ================================================= */}

      <section
        id="contact"
        className="relative overflow-hidden bg-white px-5 py-24 sm:py-32"
      >
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0C567C] px-7 py-16 text-center text-white shadow-[0_30px_90px_rgba(8,44,139,.20)] sm:px-14 sm:py-24">

          <div className="absolute -right-24 -top-28 h-80 w-80 rounded-full border-[40px] border-white/5" />

          <div className="absolute -bottom-36 -left-24 h-96 w-96 rounded-full border-[45px] border-white/5" />

          <div className="absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-[#12B6AE]/10 blur-3xl" />

          <div className="relative mx-auto max-w-3xl">

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-teal-200">
              <HeartPulse size={15} />
              Take the Next Step
            </div>

            <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-5xl lg:text-[56px]">
              Your Future in Virtual Healthcare Starts Here.
            </h2>

            <p className="mx-auto mt-6 max-w-2xl text-sm leading-8 text-blue-100 sm:text-base">
              Invest in your professional development. Connect
              with MedCraft Telehealth Academy and take the next
              step towards your goals.
            </p>

            <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">
              <Link
                href="/register"
                className="group inline-flex items-center justify-center gap-3 rounded-xl bg-[#12B6AE] px-8 py-4 text-sm font-extrabold text-[#062D4C] transition hover:-translate-y-1 hover:bg-white"
              >
                Register for Next Cohort

                <ArrowRight
                  size={18}
                  className="transition group-hover:translate-x-1"
                />
              </Link>

              <a
                href="mailto:medcraft.telehealthacademy@gmail.com"
                className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/40 px-8 py-4 text-sm font-bold text-white transition hover:bg-white hover:text-[#082C8B]"
              >
                Contact Our Team
                <Mail size={17} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer className="bg-[#061B50] text-white">

        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">

          {/* BRAND */}

          <div>
            <Image
              src="/logo/medcraft-logo.png"
              alt="MedCraft Telehealth Academy"
              width={220}
              height={80}
              className="h-16 w-48 object-contain object-left brightness-0 invert"
            />

            <p className="mt-6 max-w-xs text-sm leading-8 text-blue-200">
              Bridging Skills to Virtual Healthcare. Empowering
              learners through professional healthcare education
              and digital skills.
            </p>
          </div>

          {/* EXPLORE */}

          <div>
            <h3 className="mb-6 text-sm font-extrabold">
              Explore
            </h3>

            <div className="space-y-4 text-sm text-blue-200">
              <a href="#about" className="block transition hover:text-[#12B6AE]">
                About Us
              </a>

              <a href="#programmes" className="block transition hover:text-[#12B6AE]">
                Our Programme
              </a>

              <a href="#coaches" className="block transition hover:text-[#12B6AE]">
                Our Coaches
              </a>

              <a href="#testimonials" className="block transition hover:text-[#12B6AE]">
                Student Testimonials
              </a>

              <a href="#updates" className="block transition hover:text-[#12B6AE]">
                Latest Updates
              </a>
              <Link href="/privacy" className="block transition hover:text-[#12B6AE]">Privacy Policy</Link>
              <Link href="/terms" className="block transition hover:text-[#12B6AE]">Terms of Use</Link>
              <Link href="/refund-policy" className="block transition hover:text-[#12B6AE]">Enrolment & Refund Policy</Link>
            </div>
          </div>

          {/* PORTAL */}

          <div>
            <h3 className="mb-6 text-sm font-extrabold">
              Learning Portal
            </h3>

            <div className="space-y-4 text-sm text-blue-200">
              <Link
                href="/student/login"
                className="block transition hover:text-[#12B6AE]"
              >
                Student Login
              </Link>

              <Link
                href="/admin/login"
                className="block transition hover:text-[#12B6AE]"
              >
                Administration Portal
              </Link>

              <Link
                href="/register"
                className="block transition hover:text-[#12B6AE]"
              >
                Student Registration
              </Link>
            </div>
          </div>

          {/* CONTACT */}

          <div>
            <h3 className="mb-6 text-sm font-extrabold">
              Get in Touch
            </h3>

            <a href="mailto:medcraft.telehealthacademy@gmail.com" className="inline-flex items-center gap-3 break-all text-sm text-blue-200 transition hover:text-[#12B6AE]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10"><Mail size={17}/></span>
              medcraft.telehealthacademy@gmail.com
            </a>
            <a href="https://wa.me/?text=Hello%20MedCraft%20Telehealth%20Academy%2C%20I%20would%20like%20to%20make%20an%20enquiry." target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-3 text-sm text-blue-200 transition hover:text-[#12B6AE]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10"><MessageCircle size={17}/></span>
              Enquire on WhatsApp
            </a>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="https://www.instagram.com/medcraft_telehealth_academy/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="mc-social"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg></a>
              <a href="https://www.tiktok.com/@medcraft_academy" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="mc-social"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.2a4.2 4.2 0 1 1-3.5-4.1M14 3c.5 3.1 2.3 5 5.5 5.3"/></svg></a>
              <a href="https://ng.linkedin.com/in/medcrafttelehealth-academy" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="mc-social"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9v10M5 5v.1M10 19v-6a4 4 0 0 1 8 0v6M10 10v9"/></svg></a>
              <a href="https://www.youtube.com/@MedCraftTelehealthAcademy" target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="mc-social"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/></svg></a>
            </div>
          </div>
        </div>

        {/* COPYRIGHT */}

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 py-7 text-xs text-blue-300 sm:flex-row lg:px-8">
            <p>
              © 2026 MedCraft Telehealth Academy.
              All rights reserved.
            </p>

            <p>
              Bridging Skills to Virtual Healthcare.
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}
