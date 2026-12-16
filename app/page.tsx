
"use client";
import LiveClassBanner from "@/components/homepage/LiveClassBanner";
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
  Clock3,
  Globe2,
  GraduationCap,
  Mail,
  Phone,
  ArrowUp,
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

function InstagramIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="18" cy="6" r="1" fill="currentColor" stroke="none"/></svg>;
}
function LinkedInIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M5.2 8.5H2V21h3.2V8.5ZM3.6 2A1.9 1.9 0 1 0 3.6 5.8 1.9 1.9 0 0 0 3.6 2ZM21 13.8c0-3.8-2-5.6-4.7-5.6a4.1 4.1 0 0 0-3.7 2V8.5H9.4V21h3.2v-6.2c0-1.6.3-3.2 2.3-3.2s2 1.9 2 3.3V21H20.1l.9-7.2Z"/></svg>;
}
function YouTubeIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>;
}
function TikTokIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M19.6 7.2a6.8 6.8 0 0 1-4.2-1.5v8.1a6.1 6.1 0 1 1-5.3-6.1v3.3a2.9 2.9 0 1 0 2.1 2.8V2.5h3.2c.2 2 1.8 3.7 4.2 3.9v.8Z"/></svg>;
}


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

const navigation = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about", children: [
    { label: "About the Academy", href: "#about" },
    { label: "Why Choose MedCraft", href: "#why-us" },
  ] },
  { label: "Programmes", href: "#programmes", children: [
    { label: "Medical Virtual Assistant", href: "/programmes/medical-virtual-assistant" },
    { label: "Medical Scribing", href: "/programmes/medical-scribing" },
    { label: "Electronic Health Records", href: "/programmes/electronic-health-records" },
    { label: "Revenue Cycle Management", href: "/programmes/revenue-cycle-management" },
    { label: "Remote Patient Monitoring", href: "/programmes/remote-patient-monitoring" },
    { label: "Healthcare Administration", href: "/programmes/healthcare-administration" },
  ] },
  { label: "Our Coaches", href: "#coaches" },
  { label: "Student Stories", href: "#testimonials" },
  { label: "Resources", href: "#introduction", children: [
    { label: "Watch Introduction", href: "#introduction" },
    { label: "Latest Updates", href: "#updates" },
    { label: "FAQs", href: "#faqs" },
  ] },
  { label: "Contact", href: "#contact" },
];

const programmes = [
  { title: "Medical Virtual Assistant", description: "Practical remote healthcare support, patient coordination, scheduling and administrative skills.", image: "/images/pic1.png", href: "/programmes/medical-virtual-assistant", tag: "Virtual healthcare" },
  { title: "Medical Scribing", description: "Clinical documentation concepts, medical terminology and accurate note preparation.", image: "/images/pic2.png", href: "/programmes/medical-scribing", tag: "Clinical documentation" },
  { title: "Electronic Health Records", description: "Digital patient record workflows, data quality and privacy practices.", image: "/images/pic3.png", href: "/programmes/electronic-health-records", tag: "Digital health" },
  { title: "Revenue Cycle Management", description: "Healthcare billing, claims lifecycle and revenue operations.", image: "/images/pic4.png", href: "/programmes/revenue-cycle-management", tag: "Healthcare operations" },
  { title: "Remote Patient Monitoring", description: "Remote monitoring workflows, patient engagement and care coordination.", image: "/images/pic5.png", href: "/programmes/remote-patient-monitoring", tag: "Remote care" },
  { title: "Healthcare Administration", description: "Administrative, scheduling, organisation and communication skills.", image: "/images/pic6.png", href: "/programmes/healthcare-administration", tag: "Professional skills" },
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
  const [mobileSubmenu, setMobileSubmenu] = useState<string | null>(null);
  const [selectedUpdate, setSelectedUpdate] =
    useState<SiteUpdate | null>(null);

  const [newsPage, setNewsPage] = useState(0);
  const [testimonialPage, setTestimonialPage] = useState(0);
  const [cardsPerPage, setCardsPerPage] = useState(3);
  const [newsDirection, setNewsDirection] = useState(1);
  const [newsPaused, setNewsPaused] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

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

  const newsPageCount = Math.max(1, Math.ceil(updates.length / 3));

  const testimonialPageCount = Math.max(
    1,
    Math.ceil(testimonials.length / cardsPerPage)
  );

  const visibleNews = updates.slice(newsPage * 3, newsPage * 3 + 3);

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

  useEffect(() => {
    const updateScrollButton = () => setShowScrollTop(window.scrollY > 420);
    updateScrollButton();
    window.addEventListener("scroll", updateScrollButton, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollButton);
  }, []);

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
        html { scroll-behavior: smooth; }
        body { text-rendering: optimizeLegibility; -webkit-font-smoothing: antialiased; }
        a, button { -webkit-tap-highlight-color: transparent; }
        button:focus-visible, a:focus-visible { outline: 3px solid rgba(18,182,174,.65); outline-offset: 4px; }
        ::selection { background: rgba(18,182,174,.22); color: #082C8B; }
        @media (prefers-reduced-motion: no-preference) {
          .motion-float { animation: medcraft-float 7s ease-in-out infinite; }
          .motion-glow { animation: medcraft-glow 5s ease-in-out infinite alternate; }
        }
        @keyframes medcraft-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
        @keyframes medcraft-glow { from { opacity: .45; transform: scale(.96); } to { opacity: .8; transform: scale(1.04); } }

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

        /* MedCraft visual refresh: refined typography, surfaces and interactions */
        :root {
          color-scheme: light;
          --mc-navy: #071b49;
          --mc-blue: #123b91;
          --mc-teal: #12b6ae;
        }

        body {
          background: #fff;
          color: #243247;
          letter-spacing: -0.01em;
        }

        ::selection {
          color: #062d4c;
          background: rgba(18, 182, 174, 0.24);
        }

        a, button {
          -webkit-tap-highlight-color: transparent;
        }

        a:focus-visible, button:focus-visible {
          outline: 3px solid rgba(18, 182, 174, 0.75);
          outline-offset: 3px;
        }

        section[id] {
          scroll-margin-top: 96px;
        }

        header {
          box-shadow: 0 8px 32px rgba(7, 27, 73, 0.07) !important;
        }

        #programmes {
          background-image: radial-gradient(circle at 8% 12%, rgba(18,182,174,.09), transparent 27%), radial-gradient(circle at 92% 86%, rgba(18,59,145,.07), transparent 28%);
        }

        #programmes article {
          border-color: rgba(148, 163, 184, .18) !important;
          border-radius: 26px !important;
          box-shadow: 0 12px 36px rgba(7, 27, 73, .055) !important;
        }

        #programmes article:hover {
          border-color: rgba(18, 182, 174, .38) !important;
          box-shadow: 0 24px 55px rgba(7, 27, 73, .13) !important;
        }

        #programmes article > div:last-child {
          padding: 1.65rem;
        }

        #programmes article h3 {
          letter-spacing: -.035em;
          line-height: 1.2;
        }

        #programmes article a {
          text-decoration: none;
        }

        #programmes article a:hover {
          color: #087e8b;
        }

        #programmes article img {
          object-position: center;
        }

        #about, #why-us, #coaches, #updates, #testimonials {
          background-image: linear-gradient(135deg, rgba(239,248,250,.72), rgba(255,255,255,.96));
        }

        footer {
          background-image: radial-gradient(circle at 85% 15%, rgba(18,182,174,.13), transparent 28%);
        }

        @media (max-width: 640px) {
          #home h1 {
            font-size: clamp(2.35rem, 11vw, 3.5rem);
            line-height: 1.04;
          }
          #programmes article > div:first-child {
            height: 220px;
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

          <nav className="hidden items-center gap-4 lg:flex xl:gap-5">
            {navigation.map((item) => (
              <div key={item.label} className="group relative">
                <a href={item.href} className="inline-flex items-center gap-1.5 py-4 text-[12px] font-bold text-slate-600 transition hover:text-[#082C8B]">
                  {item.label}
                  {item.children && <ChevronRight size={13} className="rotate-90 transition group-hover:rotate-[270deg]" />}
                </a>
                {item.children && <div className="invisible absolute left-0 top-full z-50 min-w-[245px] translate-y-2 rounded-2xl border border-slate-100 bg-white p-2 opacity-0 shadow-[0_20px_55px_rgba(8,44,139,.16)] transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                  {item.children.map((child) => <a key={child.label} href={child.href} className="block rounded-xl px-4 py-3 text-xs font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-[#082C8B]">{child.label}</a>)}
                </div>}
              </div>
            ))}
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
                {navigation.map((item) => (
                  <div key={item.label} className="rounded-xl">
                    <div className="flex items-center">
                      <a href={item.href} onClick={() => !item.children && setMenuOpen(false)} className="flex-1 rounded-xl px-4 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-teal-50 hover:text-[#082C8B]">{item.label}</a>
                      {item.children && <button type="button" aria-label={`Toggle ${item.label} submenu`} aria-expanded={mobileSubmenu === item.label} onClick={() => setMobileSubmenu(mobileSubmenu === item.label ? null : item.label)} className="rounded-lg p-3 text-[#082C8B]"><ChevronRight size={17} className={mobileSubmenu === item.label ? "rotate-90" : ""} /></button>}
                    </div>
                    {item.children && mobileSubmenu === item.label && <div className="mb-2 ml-4 border-l-2 border-teal-100 pl-3">{item.children.map((child) => <a key={child.label} href={child.href} onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-xs font-medium text-slate-500 hover:bg-teal-50 hover:text-[#082C8B]">{child.label}</a>)}</div>}
                  </div>
                ))}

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
      <section id="programmes" className="relative overflow-hidden bg-[#F4F9FC] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <SectionHeading eyebrow="Academic Programmes" title="Build Skills for the Future of Virtual Healthcare" description="Explore practical learning pathways designed to prepare you for opportunities across digital healthcare and remote clinical support." />
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {programmes.map((programme, index) => (
              <article key={programme.title} className="group overflow-hidden rounded-[25px] border border-slate-100 bg-white shadow-[0_14px_45px_rgba(8,44,139,.07)] transition duration-500 hover:-translate-y-2 hover:shadow-[0_24px_60px_rgba(8,44,139,.14)]">
                <div className="relative h-[235px] overflow-hidden bg-gradient-to-br from-[#DDF3F4] via-[#E8F4F7] to-[#DCE7FA]">
                  {index === 4 && (
                    <div data-rpm-fallback className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#E0F7F5] via-[#E8F4F7] to-[#DCE7FA] text-center">
                      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/90 text-4xl shadow-lg" aria-hidden="true">
                        <svg viewBox="0 0 24 24" className="h-11 w-11" fill="none" stroke="#087E8B" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 12h3l2-5 4 10 2-5h7" />
                          <path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11Z" opacity=".28" />
                        </svg>
                      </div>
                      <span className="text-xs font-extrabold uppercase tracking-[.18em] text-[#087E8B]">Remote Patient Monitoring</span>
                      <span className="text-[11px] font-medium text-slate-500">Digital care • Patient monitoring • Coordination</span>
                    </div>
                  )}
                  <img src={programme.image} alt={`${programme.title} programme`} loading={index === 4 ? "eager" : "lazy"} fetchPriority={index === 4 ? "high" : "auto"} decoding="async" className="relative z-[1] h-full w-full object-cover transition duration-700 group-hover:scale-105" onLoad={(event) => { if (index === 4) { const fallback = event.currentTarget.parentElement?.querySelector("[data-rpm-fallback]"); fallback?.classList.add("hidden"); } }} onError={(event) => { event.currentTarget.hidden = true; }} />
                  <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#061B50]/65 via-transparent to-transparent pointer-events-none" />
                  <span className="absolute bottom-4 left-4 rounded-full border border-white/25 bg-[#061B50]/75 px-3 py-2 text-[9px] font-extrabold uppercase tracking-[.16em] text-white backdrop-blur">{programme.tag}</span>
                  <span className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-xs font-black text-[#082C8B]">0{index + 1}</span>
                </div>
                <div className="p-7">
                  <h3 className="text-xl font-black text-[#082C8B]">{programme.title}</h3>
                  <p className="mt-3 min-h-[84px] text-sm leading-7 text-slate-500">{programme.description}</p>
                  <Link href={programme.href} className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-[#0B9E99] transition group-hover:gap-3">Explore programme <ArrowRight size={16} /></Link>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-12 text-center"><Link href="/register" className="inline-flex items-center gap-3 rounded-xl bg-[#082C8B] px-8 py-4 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-1 hover:bg-[#12B6AE] hover:text-[#062D4C]">Enrol in a Programme <ArrowRight size={17} /></Link></div>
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
      <section id="updates" className="relative overflow-hidden bg-[#F4F8FC] py-20 sm:py-28">
        <div className="pointer-events-none absolute -right-32 top-0 h-96 w-96 rounded-full bg-[#12B6AE]/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-[#082C8B]/[0.06] blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-7 md:mb-12 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#12B6AE]/20 bg-white px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#078C89] shadow-sm">
                <span className="h-2 w-2 rounded-full bg-[#12B6AE]" />
                MedCraft newsroom
              </div>
              <h2 className="text-4xl font-black leading-[1.08] tracking-tight text-[#082C8B] sm:text-5xl lg:text-[3.5rem]">
                News, stories &amp;
                <span className="block text-[#12A9A2]">academy updates.</span>
              </h2>
              <p className="mt-5 max-w-xl text-sm leading-8 text-slate-500 sm:text-base">
                Explore the latest announcements, learner achievements,
                programme updates and opportunities from MedCraft.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_10px_35px_rgba(8,44,139,.06)]">
              <div className="px-2">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-400">Latest updates</p>
                <p className="mt-1 text-sm font-bold text-[#082C8B]">
                  {contentLoading ? "Loading stories…" : `${updates.length} ${updates.length === 1 ? "story" : "stories"} published`}
                </p>
              </div>
              {newsPageCount > 1 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Previous news stories"
                    onClick={() => { setNewsDirection(-1); setNewsPage((page) => (page - 1 + newsPageCount) % newsPageCount); }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-[#082C8B] transition hover:border-[#12B6AE] hover:bg-teal-50"
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next news stories"
                    onClick={() => { setNewsDirection(1); setNewsPage((page) => (page + 1) % newsPageCount); }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#082C8B] text-white transition hover:-translate-y-0.5 hover:bg-[#12A9A2]"
                  >
                    <ChevronRight size={19} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {updates.length > 0 ? (
            <div
              onMouseEnter={() => setNewsPaused(true)}
              onMouseLeave={() => setNewsPaused(false)}
              onFocusCapture={() => setNewsPaused(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setNewsPaused(false);
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`news-slide-${newsPage}`}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="grid gap-5 lg:grid-cols-12"
                >
                  {visibleNews[0] && (
                    <article className="group flex min-h-[450px] flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-[0_18px_55px_rgba(8,44,139,.08)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_26px_65px_rgba(8,44,139,.14)] lg:col-span-7">
                      <div className="relative min-h-[230px] flex-1 overflow-hidden bg-gradient-to-br from-[#082C8B] via-[#0C547C] to-[#12B6AE]">
                        {visibleNews[0].media_url ? (
                          <img src={visibleNews[0].media_url} alt={visibleNews[0].title || "MedCraft academy news"} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="absolute -right-12 -top-20 h-72 w-72 rounded-full border-[35px] border-white/10" />
                            <div className="absolute -bottom-24 -left-12 h-64 w-64 rounded-full bg-[#12B6AE]/25 blur-2xl" />
                            <BookOpen size={58} className="relative text-white/85" strokeWidth={1.3} />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#061B50]/75 via-transparent to-[#061B50]/10" />
                        <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-[#061B50]/60 px-3.5 py-2 text-[9px] font-extrabold uppercase tracking-[0.15em] text-white backdrop-blur-md">
                          {visibleNews[0].category || "Featured news"}
                        </span>
                        <span className="absolute bottom-5 left-5 text-[10px] font-bold uppercase tracking-[0.17em] text-white/80">
                          Featured story · {formatDate(visibleNews[0].created_at)}
                        </span>
                      </div>
                      <div className="p-6 sm:p-8">
                        <h3 className="text-2xl font-black leading-tight tracking-tight text-[#082C8B] transition-colors group-hover:text-[#0A9692] sm:text-3xl">
                          {visibleNews[0].title || "MedCraft Update"}
                        </h3>
                        <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-7 text-slate-500">
                          {visibleNews[0].content || "Discover the latest news and announcements from MedCraft Telehealth Academy."}
                        </p>
                        <button type="button" onClick={() => setSelectedUpdate(visibleNews[0])} className="mt-6 inline-flex items-center gap-3 text-sm font-extrabold text-[#082C8B] transition hover:text-[#0A9692]">
                          Read full story <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8F8F7] transition group-hover:bg-[#12B6AE] group-hover:text-white"><ArrowRight size={16} /></span>
                        </button>
                      </div>
                    </article>
                  )}

                  <div className="flex flex-col gap-5 lg:col-span-5">
                    {visibleNews.slice(1).map((item) => (
                      <article key={item.id} className="group flex min-h-[205px] flex-1 flex-col overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white shadow-[0_14px_40px_rgba(8,44,139,.06)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_22px_50px_rgba(8,44,139,.12)] sm:flex-row">
                        <div className="relative h-44 shrink-0 overflow-hidden bg-gradient-to-br from-[#082C8B] to-[#12B6AE] sm:h-auto sm:w-[38%]">
                          {item.media_url ? (
                            <img src={item.media_url} alt={item.title || "MedCraft update"} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                          ) : (
                            <div className="flex h-full min-h-[150px] items-center justify-center text-white/85"><BookOpen size={35} strokeWidth={1.4} /></div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#061B50]/35 to-transparent" />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-center p-5 sm:p-6">
                          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                            <CalendarDays size={13} className="text-[#12B6AE]" />
                            {formatDate(item.created_at)}
                          </div>
                          <h3 className="mt-3 line-clamp-2 text-lg font-black leading-snug text-[#082C8B] transition-colors group-hover:text-[#0A9692]">
                            {item.title || "MedCraft Update"}
                          </h3>
                          <p className="mt-2 line-clamp-2 text-xs leading-6 text-slate-500">
                            {item.content || "Read the latest from MedCraft Telehealth Academy."}
                          </p>
                          <button type="button" onClick={() => setSelectedUpdate(item)} className="mt-4 inline-flex items-center gap-2 self-start text-xs font-extrabold text-[#078C89] transition hover:gap-3">
                            Read story <ArrowRight size={14} />
                          </button>
                        </div>
                      </article>
                    ))}
                    {visibleNews.length === 1 && (
                      <div className="flex flex-1 flex-col justify-center rounded-[1.5rem] border border-dashed border-[#12B6AE]/40 bg-white/70 p-8 text-center">
                        <Sparkles size={28} className="mx-auto text-[#12A9A2]" />
                        <p className="mt-3 text-sm font-bold text-[#082C8B]">More academy stories coming soon</p>
                        <p className="mt-1 text-xs leading-6 text-slate-500">Check back for new announcements and learner highlights.</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>

              {newsPageCount > 1 && (
                <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
                  <p className="text-xs font-semibold text-slate-400">Stories update automatically · Hover to pause</p>
                  <div className="flex items-center gap-2">
                    {Array.from({ length: newsPageCount }).map((_, index) => (
                      <button key={index} type="button" aria-label={`Show news slide ${index + 1}`} aria-current={newsPage === index ? "page" : undefined} onClick={() => { setNewsDirection(index >= newsPage ? 1 : -1); setNewsPage(index); }} className={`h-2.5 rounded-full transition-all duration-300 ${newsPage === index ? "w-9 bg-[#12A9A2]" : "w-2.5 bg-slate-300 hover:bg-slate-400"}`} />
                    ))}
                    <span className="ml-2 text-xs font-bold tabular-nums text-[#082C8B]">{String(newsPage + 1).padStart(2, "0")} / {String(newsPageCount).padStart(2, "0")}</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[1.75rem] border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-[#12A9A2]"><BookOpen size={30} /></div>
              <h3 className="mt-5 text-xl font-black text-[#082C8B]">{contentLoading ? "Loading academy news…" : "Good things are on the way."}</h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-500">{contentLoading ? "Please wait while we bring you the latest from MedCraft." : "Published announcements, academy stories and important updates will appear here."}</p>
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
      <section id="faqs" className="bg-white py-24 sm:py-28">
        <div className="mx-auto max-w-5xl px-5 lg:px-8">
          <SectionHeading eyebrow="Need to Know" title="Frequently Asked Questions" description="Helpful answers to common questions about learning with MedCraft Telehealth Academy." />
          <div className="space-y-4">
            {[
              ["Do I need a medical or healthcare background to enrol?", "No. Many of our learning pathways are suitable for beginners and people transitioning from other professional backgrounds. A willingness to learn and practise is important."],
              ["Are the programmes delivered online?", "Yes. MedCraft provides online learning, allowing learners to participate remotely. Programme-specific schedules and delivery details are shared during registration."],
              ["Will I receive practical training?", "Our training approach includes practical activities, guided exercises and learning materials designed to help you understand real healthcare support workflows."],
              ["Will I receive a certificate after completing a programme?", "Certificate and completion requirements depend on the programme. The academy shares the applicable requirements and details with enrolled learners."],
              ["Can I join if I am outside Nigeria?", "Yes. Online learning makes the academy accessible to learners in different locations, subject to programme schedules and connectivity requirements."],
              ["How do I register for the next cohort?", "Use the Register Now or Enrol buttons on this website to visit the registration page. You can also contact the academy by email for assistance."],
            ].map(([question, answer], index) => (
              <details key={question} className="group rounded-2xl border border-slate-200 bg-[#F8FBFD] p-5 open:border-teal-200 open:bg-white open:shadow-[0_12px_35px_rgba(8,44,139,.07)] sm:p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-left text-sm font-extrabold text-[#082C8B]"><span className="flex items-start gap-4"><span className="text-xs font-black text-[#12B6AE]">0{index + 1}</span>{question}</span><ChevronRight size={18} className="shrink-0 text-[#12B6AE] transition group-open:rotate-90" /></summary>
                <p className="mt-5 border-t border-slate-100 pt-4 pl-9 text-sm leading-8 text-slate-600">{answer}</p>
              </details>
            ))}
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

      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            aria-label="Scroll back to top"
            title="Back to top"
            initial={{ opacity: 0, y: 18, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.85 }}
            transition={{ duration: 0.2 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="fixed bottom-6 right-5 z-[90] flex h-12 w-12 items-center justify-center rounded-full bg-[#082C8B] text-white shadow-[0_12px_35px_rgba(8,44,139,.3)] transition hover:-translate-y-1 hover:bg-[#12A9A2] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#12B6AE] sm:bottom-8 sm:right-8 sm:h-14 sm:w-14"
          >
            <ArrowUp size={21} />
          </motion.button>
        )}
      </AnimatePresence>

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
              <a href="#faqs" className="block transition hover:text-[#12B6AE]">
                Frequently Asked Questions
              </a>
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

            <a
              href="mailto:medcraft.telehealthacademy@gmail.com"
              className="inline-flex items-center gap-2 break-all text-sm text-blue-200 transition hover:text-[#12B6AE]"
            >
              <Mail size={16} className="shrink-0" />
              medcraft.telehealthacademy@gmail.com
            </a>

            <a
              href="https://wa.me/2349119213075"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#B8F7E9] transition hover:text-white"
              aria-label="Chat with MedCraft on WhatsApp at +234 911 921 3075"
            >
              <Phone size={16} className="shrink-0" />
              WhatsApp: +234 911 921 3075
            </a>

            <div className="mt-7 flex flex-wrap gap-3">

              <a
                href="https://www.instagram.com/medcraft_telehealth_academy/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram MedCraft Telehealth Academy"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold transition hover:-translate-y-1 hover:bg-[#12B6AE]"
              >
                <InstagramIcon />
              </a>

              <a
                href="https://www.tiktok.com/@medcraft_academy"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold transition hover:-translate-y-1 hover:bg-[#12B6AE]"
              >
                <TikTokIcon />
              </a>

              <a
                href="https://ng.linkedin.com/in/medcrafttelehealth-academy"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold transition hover:-translate-y-1 hover:bg-[#12B6AE]"
              >
                <LinkedInIcon />
              </a>

              <a
                href="https://www.youtube.com/@MedCraftTelehealthAcademy"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold transition hover:-translate-y-1 hover:bg-[#12B6AE]"
              >
                <YouTubeIcon />
              </a>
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
