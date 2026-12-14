"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, Award, BookOpen, BriefcaseMedical, CalendarDays,
  CheckCircle2, ChevronLeft, ChevronRight, Clock3, Globe2,
  GraduationCap, Mail, Menu, MessageSquareQuote, Monitor, Play, Quote, ShieldCheck,
  Star, Stethoscope, Users, Video, X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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

const defaultSettings: HomepageSettings = {
  id: 1,
  hero_kicker: "MEDCRAFT TELEHEALTH ACADEMY",
  hero_title: "Become a Certified Medical Virtual Assistant From Anywhere in the World.",
  hero_description: "Gain practical, industry-relevant telehealth skills through expert-led online training and prepare for a rewarding career in virtual healthcare.",
  video_title: "Discover MedCraft Telehealth Academy",
  video_description: "Explore the academy, meet the learning community and see how our training prepares students for virtual healthcare support.",
  video_url: null,
};

const heroSlides = [
  {
    image: "/images/medcraft-hero-premium.webp",
    kicker: "MEDCRAFT TELEHEALTH ACADEMY",
    title: "Become a Certified Medical Virtual Assistant From Anywhere in the World.",
    description: "Gain practical, industry-relevant telehealth skills through expert-led online training and prepare for a rewarding career in virtual healthcare.",
  },
  {
    image: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=2000&q=85",
    kicker: "LEARN. DEVELOP. EXCEL.",
    title: "Build Skills That Transform Healthcare Support.",
    description: "Develop practical knowledge in medical administration, patient coordination, healthcare communication and essential digital workflows.",
  },
  {
    image: "https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=2000&q=85",
    kicker: "YOUR FUTURE STARTS HERE",
    title: "Prepare for Opportunities in Virtual Healthcare.",
    description: "Strengthen your professional confidence and develop the competencies needed to support modern healthcare teams.",
  },
];

const features = [
  { icon: GraduationCap, title: "Expert-Led Education", description: "Learn through structured programmes designed around modern healthcare support workflows." },
  { icon: Monitor, title: "Practical Digital Skills", description: "Build hands-on knowledge of telehealth systems and digital healthcare administration." },
  { icon: ShieldCheck, title: "Professional Standards", description: "Develop an understanding of privacy, confidentiality and professional communication." },
  { icon: BriefcaseMedical, title: "Career Preparation", description: "Strengthen the skills and confidence needed to support virtual healthcare teams." },
];

const benefits = [
  "Live online instructor-led sessions",
  "Practical assignments and training",
  "Industry-relevant learning materials",
  "Professional certification opportunities",
  "Career guidance and development",
];

function getVideoEmbed(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube.com/embed/${id}?playsinline=1&rel=0&modestbranding=1` : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const id = parsed.searchParams.get("v") ||
        (segments[0] === "embed" || segments[0] === "shorts" || segments[0] === "live" ? segments[1] : null);
      return id ? `https://www.youtube.com/embed/${id}?playsinline=1&rel=0&modestbranding=1` : null;
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const id = host === "player.vimeo.com" ? segments[1] : segments[0];
      return id ? `https://player.vimeo.com/video/${id}?title=0&byline=0&portrait=0` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function isDirectVideo(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /\.(mp4|webm|ogg|mov)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}
function getExternalVideoUrl(url: string) {
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}


function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos",
  }).format(date);
}

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const db = supabase as any;
  const [settings, setSettings] = useState<HomepageSettings>(defaultSettings);
  const [updates, setUpdates] = useState<SiteUpdate[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [videos, setVideos] = useState<HomepageVideo[]>([]);
  const [testimonials, setTestimonials] = useState<HomepageTestimonial[]>([]);
  const [contentLoading, setContentLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedUpdate, setSelectedUpdate] = useState<SiteUpdate | null>(null);
  const [newsPage, setNewsPage] = useState(0);
  const [newsCardsPerPage, setNewsCardsPerPage] = useState(3);
  const [newsDirection, setNewsDirection] = useState(1);
  const [newsPaused, setNewsPaused] = useState(false);
  const [testimonialPage, setTestimonialPage] = useState(0);

  const loadHomepageContent = useCallback(async (showLoader = false) => {
    if (showLoader) setContentLoading(true);

    try {
      const [settingsResult, updatesResult, coachesResult, videosResult, testimonialsResult] = await Promise.all([
        db.from("site_homepage_settings").select("id,hero_kicker,hero_title,hero_description,video_title,video_description,video_url").eq("id", 1).maybeSingle(),
        db.from("site_updates").select("id,title,content,category,status,media_url,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(18),
        db.from("site_coaches").select("id,full_name,role_title,biography,photo_url,display_order").eq("is_published", true).order("display_order", { ascending: true }).limit(12),
        db.from("site_homepage_videos").select("id,title,description,video_url,display_order").eq("is_published", true).order("display_order", { ascending: true }).limit(4),
        db.from("student_testimonials").select("id,student_name,programme,cohort,testimonial,photo_url,rating,status,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(18),
      ]);

      if (!settingsResult.error && settingsResult.data) {
        setSettings({ ...defaultSettings, ...settingsResult.data });
      } else if (settingsResult.error) {
        console.warn("Homepage settings could not be loaded:", settingsResult.error.message);
      }

      if (!updatesResult.error) setUpdates((updatesResult.data || []) as SiteUpdate[]);
      else console.warn("Published academy news could not be loaded:", updatesResult.error.message);

      if (!coachesResult.error) setCoaches((coachesResult.data || []) as Coach[]);
      else console.warn("Published coach profiles could not be loaded:", coachesResult.error.message);

      if (!videosResult.error) {
        const listed = (videosResult.data || []) as HomepageVideo[];
        if (listed.length) {
          setVideos(listed);
        } else if (!settingsResult.error && settingsResult.data?.video_url) {
          setVideos([{
            id: "legacy-homepage-video",
            title: settingsResult.data.video_title || "MedCraft Introduction",
            description: settingsResult.data.video_description || "",
            video_url: settingsResult.data.video_url,
            display_order: 1,
          }]);
        } else {
          setVideos([]);
        }
      } else {
        console.warn("Homepage video gallery could not be loaded:", videosResult.error.message);
      }

      if (!testimonialsResult.error) {
        setTestimonials((testimonialsResult.data || []) as HomepageTestimonial[]);
      } else {
        // Keep the public homepage working if the testimonials migration has
        // not yet been applied; the admin testimonials manager uses this table.
        setTestimonials([]);
        console.warn("Published testimonials could not be loaded:", testimonialsResult.error.message);
      }
    } catch (error) {
      console.warn("MedCraft homepage content refresh failed:", error);
    } finally {
      setContentLoading(false);
    }
  }, [db]);

  useEffect(() => { void loadHomepageContent(true); }, [loadHomepageContent]);

  // Reflect changes made in Admin > Website Updates without requiring visitors
  // to hard-refresh the page. Refresh on a timer and when the tab regains focus.
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadHomepageContent(false);
    };
    const timer = window.setInterval(refreshWhenVisible, 60_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadHomepageContent]);

  useEffect(() => {
    const updateNewsCardsPerPage = () => {
      const width = window.innerWidth;
      setNewsCardsPerPage(width >= 1024 ? 3 : width >= 640 ? 2 : 1);
    };
    updateNewsCardsPerPage();
    window.addEventListener("resize", updateNewsCardsPerPage);
    return () => window.removeEventListener("resize", updateNewsCardsPerPage);
  }, []);

  const newsPageCount = Math.max(1, Math.ceil(updates.length / newsCardsPerPage));
  const testimonialPageCount = Math.max(1, Math.ceil(testimonials.length / newsCardsPerPage));
  const visibleNews = updates.slice(newsPage * newsCardsPerPage, newsPage * newsCardsPerPage + newsCardsPerPage);
  const visibleTestimonials = testimonials.slice(testimonialPage * newsCardsPerPage, testimonialPage * newsCardsPerPage + newsCardsPerPage);

  useEffect(() => {
    if (newsPage >= newsPageCount) setNewsPage(0);
    if (testimonialPage >= testimonialPageCount) setTestimonialPage(0);
  }, [newsPage, newsPageCount, testimonialPage, testimonialPageCount]);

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
      setTestimonialPage((previous) => (previous + 1) % testimonialPageCount);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [testimonialPageCount]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentSlide((previous) => (previous + 1) % heroSlides.length), 6500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("mc-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("mc-visible");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [updates, coaches, videos, testimonials, newsPage, testimonialPage]);

  useEffect(() => {
    if (!selectedUpdate) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setSelectedUpdate(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedUpdate]);

  const slide = heroSlides[currentSlide];
  const navigation = [
    ["Home", "#home"], ["About", "#about"], ["Programmes", "#programmes"],
    ["Our Coaches", "#coaches"], ["Videos", "#introduction"], ["Testimonials", "#testimonials"], ["Updates", "#updates"], ["Contact", "#contact"],
  ];

  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-800">
      <style>{`
        @keyframes mc-hero-zoom { from { transform: scale(1.065); } to { transform: scale(1); } }
        @keyframes mc-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
        @keyframes mc-glow { 0%,100% { opacity:.22; transform:scale(1); } 50% { opacity:.42; transform:scale(1.12); } }
        @keyframes mc-shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        .mc-hero-image { animation: mc-hero-zoom 9s cubic-bezier(.2,.7,.2,1) both; }
        .mc-float { animation: mc-float 8s ease-in-out infinite; }
        .mc-glow { animation: mc-glow 8s ease-in-out infinite; }
        .mc-reveal { opacity:0; transform:translate3d(0,26px,0); transition:opacity .8s cubic-bezier(.2,.7,.2,1), transform .8s cubic-bezier(.2,.7,.2,1); }
        .mc-reveal.mc-visible { opacity:1; transform:translate3d(0,0,0); }
        @media (prefers-reduced-motion: reduce) { .mc-hero-image,.mc-float,.mc-glow { animation:none !important; } .mc-reveal { opacity:1; transform:none; transition:none; } }
      `}</style>
      <div className="bg-[#061B50] px-4 py-2 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-blue-100 sm:text-[11px]">
        <span className="text-[#12B6AE]">MedCraft Telehealth Academy</span><span className="mx-3 text-white/30">•</span>Bridging Skills to Virtual Healthcare
      </div>

      <header className="sticky top-0 z-50 border-b border-white/60 bg-white/90 shadow-[0_8px_30px_rgba(8,44,139,0.06)] backdrop-blur-2xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 lg:px-8">
          <Link href="/" aria-label="MedCraft home" className="flex items-center">
            <Image src="/logo/medcraft-logo.png" alt="MedCraft Telehealth Academy" width={230} height={82} priority className="h-14 w-44 object-contain object-left sm:w-48" />
          </Link>
          <nav className="hidden items-center gap-5 xl:gap-6 lg:flex">
            {navigation.map(([label, href]) => <a key={label} href={href} className="relative text-[13px] font-semibold text-slate-600 transition duration-300 hover:text-[#082C8B] after:absolute after:-bottom-2 after:left-0 after:h-0.5 after:w-0 after:rounded-full after:bg-[#12B6AE] after:transition-all hover:after:w-full">{label}</a>)}
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Link href="/student/login" className="rounded-lg px-4 py-2.5 text-sm font-bold text-[#082C8B] hover:bg-blue-50">Student Login</Link>
            <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#12B6AE] hover:text-[#062D4C]">Register Now <ArrowRight size={16} /></Link>
          </div>
          <button type="button" onClick={() => setMenuOpen((value) => !value)} className="rounded-lg p-2 text-[#082C8B] lg:hidden" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen}>{menuOpen ? <X size={25} /> : <Menu size={25} />}</button>
        </div>
        {menuOpen && <nav className="border-t border-slate-100 bg-white px-5 py-4 lg:hidden"><div className="flex flex-col gap-1">{navigation.map(([label, href]) => <a key={label} href={href} onClick={() => setMenuOpen(false)} className="rounded-lg px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-teal-50">{label}</a>)}<Link href="/register" onClick={() => setMenuOpen(false)} className="mt-2 rounded-xl bg-[#082C8B] px-5 py-3.5 text-center text-sm font-bold text-white">Register for Next Cohort</Link><Link href="/student/login" onClick={() => setMenuOpen(false)} className="rounded-xl px-5 py-3 text-center text-sm font-bold text-[#082C8B]">Student Login</Link></div></nav>}
      </header>

      <section id="home" className="relative isolate min-h-[720px] overflow-hidden bg-[#061B50] sm:min-h-[680px] lg:min-h-[760px]">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <img key={currentSlide} src={slide.image} alt="MedCraft healthcare and telehealth learning environment" className="mc-hero-image h-full w-full object-cover object-[78%_center] sm:object-center" fetchPriority="high" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,15,45,.97)_0%,rgba(5,28,79,.90)_38%,rgba(8,44,139,.43)_72%,rgba(8,44,139,.12)_100%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_30%,rgba(18,182,174,.25),transparent_32%)]" />
          <div className="mc-glow absolute -left-24 top-20 h-72 w-72 rounded-full bg-[#12B6AE]/20 blur-3xl" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#061B50] to-transparent" />
        </div>
        <div className="pointer-events-none absolute right-[8%] top-[16%] hidden h-56 w-56 rounded-full border border-white/15 lg:block" />
        <div className="pointer-events-none absolute right-[12%] top-[22%] hidden h-40 w-40 rounded-full border border-teal-300/20 lg:block" />
        <div className="mx-auto flex min-h-[720px] max-w-7xl items-center px-5 pb-24 pt-16 sm:min-h-[680px] sm:py-20 lg:min-h-[760px] lg:px-8">
          <div data-reveal className="mc-reveal relative max-w-3xl text-white">
            <div className="mb-7 inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 shadow-lg shadow-blue-950/10 backdrop-blur-xl"><span className="h-2 w-2 rounded-full bg-[#12B6AE]" /><span className="text-[11px] font-extrabold tracking-[0.18em] text-teal-100">{currentSlide === 0 ? (settings.hero_kicker || slide.kicker) : slide.kicker}</span></div>
            <h1 className="max-w-[820px] text-[2.55rem] font-black leading-[1.04] tracking-[-0.045em] sm:text-5xl lg:text-[66px]">{currentSlide === 0 ? (settings.hero_title || slide.title) : slide.title}</h1>
            <p className="mt-7 max-w-2xl text-[15px] leading-7 text-blue-100 sm:text-lg sm:leading-8">{currentSlide === 0 ? (settings.hero_description || slide.description) : slide.description}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"><Link href="/register" className="group inline-flex items-center justify-center gap-3 rounded-xl bg-[#12B6AE] px-7 py-4 font-extrabold text-[#062D4C] shadow-[0_16px_45px_rgba(18,182,174,0.23)] transition duration-300 hover:-translate-y-1 hover:bg-white">Register for Next Cohort <ArrowRight size={18} /></Link><a href="#introduction" className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/50 px-7 py-4 font-bold text-white transition hover:bg-white hover:text-[#082C8B]"><Play size={17} /> Watch Introduction</a></div>
            <div className="mt-12 grid max-w-xl grid-cols-3 gap-4 border-t border-white/20 pt-6 sm:gap-7"><div><p className="text-xl font-extrabold text-white sm:text-2xl">100%</p><p className="mt-1 text-xs text-blue-200">Online learning</p></div><div><p className="text-xl font-extrabold text-white sm:text-2xl">Practical</p><p className="mt-1 text-xs text-blue-200">Skills development</p></div><div><p className="text-xl font-extrabold text-white sm:text-2xl">Global</p><p className="mt-1 text-xs text-blue-200">Learning access</p></div></div>
          </div>
        </div>
        <div className="absolute bottom-6 left-0 right-0 mx-auto flex max-w-7xl items-center justify-between px-5 lg:px-8"><div className="flex gap-2">{heroSlides.map((_, index) => <button key={index} type="button" onClick={() => setCurrentSlide(index)} aria-label={`Show hero slide ${index + 1}`} aria-current={currentSlide === index} className={`h-2 rounded-full transition-all ${currentSlide === index ? "w-9 bg-[#12B6AE]" : "w-3 bg-white/50"}`} />)}</div><div className="flex gap-2"><button type="button" onClick={() => setCurrentSlide((currentSlide - 1 + heroSlides.length) % heroSlides.length)} aria-label="Previous hero slide" className="rounded-full border border-white/40 p-2.5 text-white hover:bg-white/15"><ChevronLeft size={20} /></button><button type="button" onClick={() => setCurrentSlide((currentSlide + 1) % heroSlides.length)} aria-label="Next hero slide" className="rounded-full border border-white/40 p-2.5 text-white hover:bg-white/15"><ChevronRight size={20} /></button></div></div>
      </section>

      <section className="relative z-10 mx-auto -mt-1 max-w-7xl px-5 lg:px-8"><div className="grid gap-5 rounded-2xl bg-white p-7 shadow-xl md:grid-cols-3 md:p-9"><div className="flex items-center gap-4"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#12B6AE]"><Globe2 size={24} /></div><div><h3 className="font-bold text-[#082C8B]">Learn Anywhere</h3><p className="mt-1 text-xs text-slate-500">Flexible online education</p></div></div><div className="flex items-center gap-4"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#082C8B]"><Clock3 size={24} /></div><div><h3 className="font-bold text-[#082C8B]">Structured Training</h3><p className="mt-1 text-xs text-slate-500">Organised learning experience</p></div></div><div className="flex items-center gap-4"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#12B6AE]"><Award size={24} /></div><div><h3 className="font-bold text-[#082C8B]">Professional Development</h3><p className="mt-1 text-xs text-slate-500">Career-focused competencies</p></div></div></div></section>

      <section id="about" data-reveal className="mc-reveal relative overflow-hidden py-24 sm:py-28"><div className="pointer-events-none absolute -right-32 top-8 h-80 w-80 rounded-full bg-teal-100/60 blur-3xl" /><div className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-blue-100/70 blur-3xl" /><div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2 lg:gap-16 lg:px-8"><div className="relative"><img src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=85" alt="Healthcare professional working in a clinical environment" className="h-[360px] w-full rounded-3xl object-cover shadow-xl sm:h-[430px]" loading="lazy" /><div className="absolute -bottom-5 -right-3 hidden rounded-2xl bg-[#082C8B] p-6 text-white shadow-xl sm:block"><Stethoscope size={28} className="mb-3 text-[#12B6AE]" /><p className="text-lg font-bold">Healthcare Education</p><p className="mt-1 text-xs text-blue-200">Skills for a digital world</p></div></div><div><p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#12B6AE]">About MedCraft</p><h2 className="mt-5 text-3xl font-extrabold leading-tight text-[#082C8B] sm:text-4xl">Bridging Skills to Virtual Healthcare.</h2><p className="mt-6 text-base leading-8 text-slate-600">MedCraft Telehealth Academy is dedicated to equipping learners with practical, industry-relevant competencies for the evolving world of virtual healthcare.</p><p className="mt-4 text-base leading-8 text-slate-600">Through structured online education, practical training and professional development, we prepare learners to confidently support healthcare professionals and patients in digital healthcare environments.</p><div className="mt-8 space-y-4">{benefits.map((benefit) => <div key={benefit} className="flex items-center gap-3"><CheckCircle2 size={19} className="shrink-0 text-[#12B6AE]" /><span className="text-sm font-medium text-slate-700">{benefit}</span></div>)}</div><Link href="#programmes" className="mt-8 inline-flex items-center gap-3 rounded-xl bg-[#082C8B] px-7 py-4 font-bold text-white transition hover:bg-[#12B6AE] hover:text-[#062D4C]">Explore Our Programme <ArrowRight size={18} /></Link></div></div></section>

      <section id="why-us" data-reveal className="mc-reveal relative overflow-hidden bg-[#F5F9FC] py-24 sm:py-28"><div className="pointer-events-none absolute inset-0 opacity-50" style={{ backgroundImage: "radial-gradient(#12B6AE 0.7px, transparent 0.7px)", backgroundSize: "22px 22px" }} /><div className="relative mx-auto max-w-7xl px-5 lg:px-8"><div className="mx-auto mb-14 max-w-2xl text-center"><p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#12B6AE]">The MedCraft Advantage</p><h2 className="mt-5 text-3xl font-extrabold text-[#082C8B] sm:text-4xl">Education Designed for the Future of Healthcare</h2><p className="mt-5 leading-8 text-slate-500">More than theoretical learning. We focus on practical competencies, professional confidence and relevant industry skills.</p></div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{features.map((feature) => <article key={feature.title} data-reveal className="mc-reveal group rounded-2xl border border-white bg-white/90 p-7 shadow-[0_12px_40px_rgba(8,44,139,0.06)] backdrop-blur transition duration-500 hover:-translate-y-2 hover:shadow-[0_24px_55px_rgba(8,44,139,0.12)]"><div className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-[#E8F8F6] text-[#082C8B] transition group-hover:bg-[#082C8B] group-hover:text-white"><feature.icon size={26} /></div><h3 className="text-lg font-extrabold text-[#082C8B]">{feature.title}</h3><p className="mt-3 text-sm leading-7 text-slate-500">{feature.description}</p></article>)}</div></div></section>

      <section id="programmes" data-reveal className="mc-reveal relative overflow-hidden bg-white py-24 sm:py-28"><div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-teal-50 blur-3xl" /><div className="relative mx-auto max-w-7xl px-5 lg:px-8"><div className="mb-12 text-center"><p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#12B6AE]">Academic Programmes</p><h2 className="mt-5 text-3xl font-extrabold text-[#082C8B] sm:text-4xl">Learn Skills That Open New Opportunities</h2><p className="mx-auto mt-5 max-w-2xl leading-8 text-slate-500">Professional training designed to prepare learners for the growing digital healthcare industry.</p></div><div className="mx-auto max-w-4xl overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-xl lg:grid lg:grid-cols-[0.85fr_1.15fr]"><div className="relative flex min-h-[280px] items-center justify-center overflow-hidden bg-[#082C8B] lg:min-h-full"><img src="https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1100&q=85" alt="Healthcare professional working with digital records" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-50" /><div className="absolute inset-0 bg-gradient-to-br from-[#061B50]/95 via-[#082C8B]/80 to-[#12B6AE]/65" /><div className="absolute -right-14 -top-14 h-56 w-56 rounded-full border-[28px] border-white/10" /><div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-white/30 bg-white/10 text-white backdrop-blur-lg"><BriefcaseMedical size={46} /></div><div className="absolute bottom-5 left-7 text-[10px] font-bold tracking-[0.22em] text-teal-100">MEDCRAFT PROFESSIONAL TRAINING</div></div><div className="p-7 sm:p-9"><span className="rounded-full bg-teal-50 px-4 py-2 text-xs font-bold text-teal-700">FEATURED PROGRAMME</span><h3 className="mt-6 text-2xl font-extrabold text-[#082C8B]">Medical Virtual Assistant Bootcamp</h3><p className="mt-4 leading-8 text-slate-500">Develop practical knowledge and professional competencies required to support healthcare professionals through virtual healthcare services.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><div className="flex items-center gap-3 text-sm text-slate-600"><Monitor size={18} className="text-[#12B6AE]" /> Online learning</div><div className="flex items-center gap-3 text-sm text-slate-600"><Users size={18} className="text-[#12B6AE]" /> Instructor-led sessions</div><div className="flex items-center gap-3 text-sm text-slate-600"><ShieldCheck size={18} className="text-[#12B6AE]" /> HIPAA education</div><div className="flex items-center gap-3 text-sm text-slate-600"><Award size={18} className="text-[#12B6AE]" /> Certification opportunities</div></div><Link href="/register" className="mt-8 inline-flex items-center justify-center gap-3 rounded-xl bg-[#082C8B] px-7 py-4 font-bold text-white transition hover:bg-[#12B6AE] hover:text-[#062D4C]">Register for Next Cohort <ArrowRight size={18} /></Link></div></div></div></section>

      <section id="coaches" data-reveal className="mc-reveal relative overflow-hidden bg-[#F3F8FC] py-24 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#12B6AE]">Meet the Team</p>
            <h2 className="mt-5 text-3xl font-black tracking-tight text-[#082C8B] sm:text-4xl lg:text-5xl">Learn with Experienced Coaches</h2>
            <p className="mt-4 leading-7 text-slate-500">Meet the professionals guiding the MedCraft learning experience.</p>
          </div>

          {coaches.length > 0 ? (
            <div className="mx-auto max-w-5xl space-y-7">
              {coaches.map((coach, index) => {
                const imageOnLeft = index % 2 === 0;

                return (
                  <article
                    key={coach.id}
                    className="group grid overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_18px_55px_rgba(8,44,139,0.09)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_25px_70px_rgba(8,44,139,0.15)] md:min-h-[440px] md:grid-cols-[minmax(300px,0.95fr)_minmax(0,1.05fr)]"
                  >
                    <div
                      className={`relative min-h-[340px] overflow-hidden bg-[radial-gradient(circle_at_30%_20%,#1a6b82_0%,#102d56_48%,#071b3a_100%)] md:min-h-[440px] ${
                        imageOnLeft ? "md:order-1" : "md:order-2"
                      }`}
                    >
                      {coach.photo_url ? (
                        <img
                          src={coach.photo_url}
                          alt={`Portrait of ${coach.full_name}`}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-contain object-center p-3 transition-transform duration-700 group-hover:scale-[1.025] sm:p-5"
                        />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-teal-100">
                          <Users size={58} strokeWidth={1.4} />
                          <span className="mt-3 text-xs font-semibold uppercase tracking-[0.18em]">Coach portrait</span>
                        </div>
                      )}
                    </div>

                    <div
                      className={`relative flex flex-col justify-center bg-[linear-gradient(145deg,#ffffff_0%,#fbfdff_60%,#f0fbfa_100%)] px-7 py-9 sm:px-10 sm:py-12 lg:px-14 ${
                        imageOnLeft ? "md:order-2" : "md:order-1"
                      }`}
                    >
                      <span className="inline-flex w-fit items-center rounded-full bg-teal-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-teal-800">
                        Meet your coach
                      </span>
                      <h3 className="mt-5 text-2xl font-extrabold leading-tight text-[#082C8B] sm:text-3xl">
                        {coach.full_name}
                      </h3>
                      <p className="mt-2 text-sm font-bold uppercase tracking-wide text-[#12B6AE]">
                        {coach.role_title}
                      </p>
                      <div className="mt-5 h-1 w-14 rounded-full bg-[#12B6AE]" />
                      {coach.biography && (
                        <p className="mt-6 whitespace-pre-line text-sm leading-7 text-slate-600 sm:text-[15px]">
                          {coach.biography}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <Users size={36} className="mx-auto text-slate-300" />
              <h3 className="mt-3 font-bold text-[#082C8B]">Our lead coaches</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                Coach profiles and photographs will appear here when they are added and published through the admin Homepage Content Manager.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* PUBLISHED STUDENT TESTIMONIALS */}
      <section id="testimonials" data-reveal className="mc-reveal relative overflow-hidden bg-white py-24 sm:py-28">
        <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-teal-100/50 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#12B6AE]">Student Voices</p>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-[#082C8B] sm:text-4xl lg:text-5xl">Stories from the MedCraft Community</h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">Experiences shared by learners from the MedCraft Telehealth Academy.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="mr-2 text-xs font-semibold text-slate-400">{testimonials.length} published stories</span>
              {testimonialPageCount > 1 && <>
                <button type="button" aria-label="Previous testimonials" onClick={() => setTestimonialPage((page) => (page - 1 + testimonialPageCount) % testimonialPageCount)} className="rounded-full border border-slate-200 bg-white p-2.5 text-[#082C8B] shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE]"><ChevronLeft size={19}/></button>
                <button type="button" aria-label="Next testimonials" onClick={() => setTestimonialPage((page) => (page + 1) % testimonialPageCount)} className="rounded-full border border-slate-200 bg-white p-2.5 text-[#082C8B] shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE]"><ChevronRight size={19}/></button>
              </>}
            </div>
          </div>
          {testimonials.length > 0 ? (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`testimonials-${testimonialPage}-${newsCardsPerPage}`} initial={{ opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -22 }} transition={{ duration: 0.35, ease: "easeOut" }} className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTestimonials.map((item) => (
                  <article key={item.id} className="flex h-full min-h-[300px] flex-col rounded-3xl border border-slate-100 bg-[linear-gradient(145deg,#ffffff_0%,#f8fbff_72%,#effbf9_100%)] p-6 shadow-[0_16px_45px_rgba(8,44,139,0.07)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_24px_55px_rgba(8,44,139,0.12)] sm:p-7">
                    <div className="flex items-center justify-between">
                      <Quote size={26} className="text-[#12B6AE]"/>
                      <div className="flex gap-0.5" aria-label={`${item.rating || 5} out of 5 stars`}>
                        {Array.from({ length: Math.max(0, Math.min(5, item.rating || 5)) }).map((_, index) => <Star key={index} size={14} fill="currentColor" className="text-amber-400"/>)}
                      </div>
                    </div>
                    <p className="mt-5 flex-1 whitespace-pre-line text-sm leading-7 text-slate-600">“{item.testimonial}”</p>
                    <div className="mt-6 flex items-center gap-3 border-t border-slate-200/80 pt-5">
                      {item.photo_url ? <img src={item.photo_url} alt={item.student_name} loading="lazy" className="h-12 w-12 rounded-full object-cover"/> : <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#082C8B] text-sm font-black text-white">{item.student_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div>}
                      <div className="min-w-0"><h3 className="truncate text-sm font-extrabold text-[#082C8B]">{item.student_name}</h3><p className="mt-0.5 truncate text-xs text-slate-500">{item.programme || "MedCraft Learner"}{item.cohort ? ` · ${item.cohort}` : ""}</p></div>
                    </div>
                  </article>
                ))}
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F7FAFC] p-9 text-center"><MessageSquareQuote size={32} className="mx-auto text-slate-300"/><p className="mt-3 text-sm font-semibold text-slate-600">Approved student testimonials will appear here when published by the academy.</p></div>
          )}
          {testimonialPageCount > 1 && <div className="mt-7 flex justify-center gap-2">{Array.from({ length: testimonialPageCount }).map((_, index) => <button key={index} type="button" aria-label={`Show testimonial page ${index + 1}`} aria-current={testimonialPage === index} onClick={() => setTestimonialPage(index)} className={`h-2.5 rounded-full transition-all ${testimonialPage === index ? "w-8 bg-[#12B6AE]" : "w-2.5 bg-slate-300 hover:bg-slate-400"}`}/>)}</div>}
        </div>
      </section>

      <section id="introduction" data-reveal className="mc-reveal relative overflow-hidden bg-[#061B50] py-24 text-white sm:py-28">
        <div className="pointer-events-none absolute -right-32 -top-24 h-[420px] w-[420px] rounded-full bg-[#12B6AE]/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-40 bottom-0 h-[380px] w-[380px] rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#12B6AE]">Watch & Explore</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">{settings.video_title}</h2>
            <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">{settings.video_description}</p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-teal-100 backdrop-blur"><Video size={14} /> Official academy videos · Up to 4 videos</p>
          </div>

          {videos.length > 0 ? (
            <div className="grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-8">
              {videos.slice(0, 4).map((item, index) => {
                const embed = getVideoEmbed(item.video_url);
                const direct = isDirectVideo(item.video_url);
                const externalUrl = getExternalVideoUrl(item.video_url);
                return (
                  <article key={item.id} className="group overflow-hidden rounded-[26px] border border-white/10 bg-white text-slate-800 shadow-[0_22px_65px_rgba(0,0,0,0.25)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_30px_75px_rgba(0,0,0,0.35)]">
                    <div className="relative w-full overflow-hidden bg-black" style={{ aspectRatio: "16 / 9" }}>
                      {direct ? (
                        <video key={item.video_url} src={item.video_url} controls playsInline preload="metadata" className="absolute inset-0 block h-full w-full bg-black object-contain" aria-label={item.title} />
                      ) : embed ? (
                        <iframe
                          src={embed}
                          title={item.title}
                          width="100%"
                          height="100%"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          loading="lazy"
                          referrerPolicy="strict-origin-when-cross-origin"
                          className="absolute inset-0 block h-full w-full border-0 bg-black"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950 p-5 text-center text-sm text-white">This video link could not be embedded. Use the original video link below.</div>
                      )}
                      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-white/20 bg-slate-950/55 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white backdrop-blur">Video {String(index + 1).padStart(2, "0")}</div>
                    </div>
                    <div className="p-5 sm:p-6">
                      <div className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]"><span>MedCraft Academy</span><span className="text-slate-300">/</span><span>Watch</span></div>
                      <h3 className="text-lg font-extrabold leading-snug text-[#082C8B] sm:text-xl">{item.title}</h3>
                      {item.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">{item.description}</p>}
                      {externalUrl && !direct && <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] transition hover:text-[#12B6AE]">Open on original video platform <ArrowRight size={15} /></a>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl rounded-3xl border border-dashed border-white/20 bg-white/5 p-10 text-center backdrop-blur">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-[#12B6AE]"><Play size={27} /></div>
              <h3 className="mt-4 text-lg font-bold text-white">Introduction videos coming soon</h3>
              <p className="mt-2 text-sm leading-6 text-blue-100">Upload up to four academy videos from Admin → Website Updates → Video Gallery.</p>
            </div>
          )}
        </div>
      </section>

      {/* SHORT NEWS CARDS WITH READ MORE MODAL */}
      {/* ACADEMY NEWS CAROUSEL — RESPONSIVE 3 / 2 / 1 CARD SLIDES */}
      <section id="updates" data-reveal className="mc-reveal relative overflow-hidden bg-[#F5F9FC] py-24 sm:py-28">
        <div className="pointer-events-none absolute -right-28 top-8 h-80 w-80 rounded-full bg-teal-100/60 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#12B6AE]">News & Announcements</p>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-[#082C8B] sm:text-4xl lg:text-5xl">Latest from MedCraft</h2>
              <p className="mt-3 max-w-xl leading-7 text-slate-500">Academy news, cohort notices, learning updates and important announcements.</p>
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-semibold text-slate-400">{contentLoading ? "Updating news…" : `${updates.length} published update${updates.length === 1 ? "" : "s"}`}</span>
              {newsPageCount > 1 && <div className="flex items-center gap-2">
                <button type="button" aria-label="Previous news" onClick={() => { setNewsDirection(-1); setNewsPage((page) => (page - 1 + newsPageCount) % newsPageCount); }} className="rounded-full border border-slate-200 bg-white p-2.5 text-[#082C8B] shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md"><ChevronLeft size={19}/></button>
                <button type="button" aria-label="Next news" onClick={() => { setNewsDirection(1); setNewsPage((page) => (page + 1) % newsPageCount); }} className="rounded-full border border-slate-200 bg-white p-2.5 text-[#082C8B] shadow-sm transition hover:-translate-y-0.5 hover:border-[#12B6AE] hover:shadow-md"><ChevronRight size={19}/></button>
              </div>}
            </div>
          </div>

          {updates.length > 0 ? (
            <div onMouseEnter={() => setNewsPaused(true)} onMouseLeave={() => setNewsPaused(false)} onFocusCapture={() => setNewsPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setNewsPaused(false); }}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={`news-${newsPage}-${newsCardsPerPage}`} initial={{ opacity: 0, x: newsDirection > 0 ? 28 : -28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: newsDirection > 0 ? -28 : 28 }} transition={{ duration: 0.38, ease: "easeOut" }} className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
                  {visibleNews.map((item) => (
                    <article key={item.id} className="group flex h-full min-h-[390px] flex-col overflow-hidden rounded-3xl border border-white bg-white shadow-[0_16px_45px_rgba(8,44,139,0.07)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_26px_60px_rgba(8,44,139,0.13)]">
                      {item.media_url ? (
                        <div className="relative h-44 shrink-0 overflow-hidden bg-slate-100">
                          <img src={item.media_url} alt={item.title || "MedCraft academy news"} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105"/>
                          <div className="absolute inset-0 bg-gradient-to-t from-[#061B50]/45 to-transparent"/>
                          <span className="absolute bottom-3 left-4 rounded-full border border-white/30 bg-[#061B50]/65 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">{item.category || "Academy News"}</span>
                        </div>
                      ) : (
                        <div className="relative flex h-36 shrink-0 items-end overflow-hidden bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0D777D] p-5">
                          <div className="absolute -right-8 -top-16 h-44 w-44 rounded-full border-[22px] border-white/10"/>
                          <div className="absolute -bottom-16 right-1/3 h-36 w-36 rounded-full bg-[#12B6AE]/20 blur-2xl"/>
                          <span className="relative rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-100 backdrop-blur">{item.category || "Academy News"}</span>
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-5 sm:p-6">
                        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400"><CalendarDays size={13}/>{formatDate(item.created_at)}</div>
                        <h3 className="mt-3 line-clamp-2 min-h-[3.5rem] text-lg font-extrabold leading-7 text-[#082C8B]">{item.title || "MedCraft Update"}</h3>
                        <p className="mt-3 line-clamp-3 flex-1 whitespace-pre-line text-sm leading-6 text-slate-600">{item.content}</p>
                        <button type="button" onClick={() => setSelectedUpdate(item)} className="mt-5 inline-flex w-full items-center justify-between border-t border-slate-100 pt-4 text-sm font-extrabold text-[#082C8B] transition hover:text-[#12B6AE]">Read full update <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 transition group-hover:bg-[#12B6AE] group-hover:text-white"><ArrowRight size={15}/></span></button>
                      </div>
                    </article>
                  ))}
                </motion.div>
              </AnimatePresence>

              {newsPageCount > 1 && <div className="mt-8 flex items-center justify-center gap-2">
                {Array.from({ length: newsPageCount }).map((_, index) => <button key={index} type="button" aria-label={`Show news page ${index + 1}`} aria-current={newsPage === index} onClick={() => { setNewsDirection(index >= newsPage ? 1 : -1); setNewsPage(index); }} className={`h-2.5 rounded-full transition-all duration-300 ${newsPage === index ? "w-9 bg-[#12B6AE]" : "w-2.5 bg-slate-300 hover:bg-slate-400"}`}/>)}</div>}
              <div className="mt-3 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">{newsPage + 1} of {newsPageCount} pages · Slides automatically</div>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center"><BookOpen size={34} className="mx-auto text-slate-300"/><h3 className="mt-3 font-bold text-[#082C8B]">{contentLoading ? "Loading academy news…" : "New academy updates will appear here."}</h3><p className="mt-2 text-sm text-slate-500">Published announcements and academy stories will appear in this carousel.</p></div>
          )}
        </div>
      </section>

      {selectedUpdate && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedUpdate(null); }}><section role="dialog" aria-modal="true" aria-labelledby="update-dialog-title" className="max-h-[88svh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"><div className="sticky top-0 flex items-start justify-between gap-4 border-b border-slate-100 bg-white/95 p-5 backdrop-blur sm:p-7"><div className="min-w-0"><span className="rounded-full bg-teal-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-800">{selectedUpdate.category || "Announcement"}</span><h2 id="update-dialog-title" className="mt-3 text-2xl font-extrabold leading-tight text-[#082C8B]">{selectedUpdate.title || "MedCraft Update"}</h2><p className="mt-2 flex items-center gap-2 text-xs text-slate-400"><CalendarDays size={13} />{formatDate(selectedUpdate.created_at)}</p></div><button type="button" onClick={() => setSelectedUpdate(null)} aria-label="Close announcement" className="shrink-0 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-[#082C8B]"><X size={19} /></button></div>{selectedUpdate.media_url && (
          <div className="px-5 pt-6 sm:px-7">
            <img src={selectedUpdate.media_url} alt={selectedUpdate.title || "MedCraft announcement"} className="max-h-[360px] w-full rounded-2xl bg-slate-50 object-contain" />
          </div>
        )}
        <div className="whitespace-pre-wrap px-5 py-6 text-sm leading-7 text-slate-600 sm:px-7 sm:py-7">{selectedUpdate.content}</div><div className="border-t border-slate-100 px-5 py-4 text-right sm:px-7"><button type="button" onClick={() => setSelectedUpdate(null)} className="rounded-xl bg-[#082C8B] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-900">Close</button></div></section></div>}

      <section id="contact" data-reveal className="mc-reveal relative overflow-hidden px-5 py-24 sm:py-28"><div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0C567C] px-7 py-16 text-center text-white shadow-[0_30px_90px_rgba(8,44,139,0.22)] sm:px-14 sm:py-20"><div className="absolute -right-20 -top-24 h-72 w-72 rounded-full border-[38px] border-white/5" /><div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full border-[45px] border-white/5" /><div className="relative"><p className="text-xs font-extrabold uppercase tracking-[0.22em] text-teal-200">Take the Next Step</p><h2 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">Your Future in Virtual Healthcare Starts Here.</h2><p className="mx-auto mt-5 max-w-2xl leading-8 text-blue-100">Invest in your professional development. Connect with MedCraft Telehealth Academy and take the next step towards your goals.</p><div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/register" className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#12B6AE] px-8 py-4 font-bold text-[#062D4C] transition hover:bg-white">Register for Next Cohort <ArrowRight size={18} /></Link><a href="mailto:medcraft.telehealthacademy@gmail.com" className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/40 px-8 py-4 font-bold text-white transition hover:bg-white hover:text-[#082C8B]">Contact Our Team <Mail size={18} /></a></div></div></div></section>

      <footer className="bg-[#061B50] text-white"><div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-2 lg:grid-cols-4 lg:px-8"><div><Image src="/logo/medcraft-logo.png" alt="MedCraft Telehealth Academy" width={220} height={80} className="h-16 w-48 object-contain object-left brightness-0 invert" /><p className="mt-5 max-w-xs text-sm leading-7 text-blue-200">Bridging Skills to Virtual Healthcare. Empowering learners through professional healthcare education and digital skills.</p></div><div><h3 className="mb-5 font-bold">Explore</h3><div className="space-y-3 text-sm text-blue-200"><a href="#about" className="block hover:text-[#12B6AE]">About Us</a><a href="#programmes" className="block hover:text-[#12B6AE]">Our Programme</a><a href="#coaches" className="block hover:text-[#12B6AE]">Our Coaches</a><a href="#testimonials" className="block hover:text-[#12B6AE]">Student Testimonials</a><a href="#updates" className="block hover:text-[#12B6AE]">Latest Updates</a></div></div><div><h3 className="mb-5 font-bold">Learning Portal</h3><div className="space-y-3 text-sm text-blue-200"><Link href="/student/login" className="block hover:text-[#12B6AE]">Student Login</Link><Link href="/admin/login" className="block hover:text-[#12B6AE]">Administration Portal</Link><Link href="/register" className="block hover:text-[#12B6AE]">Registration</Link></div></div><div><h3 className="mb-5 font-bold">Get in Touch</h3><a href="mailto:medcraft.telehealthacademy@gmail.com" className="break-all text-sm text-blue-200 hover:text-[#12B6AE]">medcraft.telehealthacademy@gmail.com</a><div className="mt-6 flex flex-wrap gap-3">
          <a href="https://www.instagram.com/medcraft_academy/" target="_blank" rel="noopener noreferrer" aria-label="Instagram MedCraft Academy" className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[11px] font-bold hover:bg-[#12B6AE]">IG</a>
          <a href="https://www.instagram.com/medcraft_telehealth_academy/" target="_blank" rel="noopener noreferrer" aria-label="Instagram MedCraft Telehealth Academy" className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[11px] font-bold hover:bg-[#12B6AE]">IG2</a>
          <a href="https://www.tiktok.com/@medcraft_academy" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[11px] font-bold hover:bg-[#12B6AE]">TT</a>
          <a href="https://ng.linkedin.com/in/medcrafttelehealth-academy" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[11px] font-bold transition hover:-translate-y-1 hover:bg-[#12B6AE]" >in</a>
          <a href="https://www.youtube.com/@MedCraftTelehealthAcademy" target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[11px] font-bold hover:bg-[#12B6AE]">YT</a>
        </div></div></div><div className="border-t border-white/10"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 py-6 text-xs text-blue-300 sm:flex-row lg:px-8"><p>© 2026 MedCraft Telehealth Academy. All rights reserved.</p><p>Bridging Skills to Virtual Healthcare.</p></div></div></footer>
    </main>
  );
}
