
"use client";

import Link from "next/link";

const adminSections = [
  {
    title: "Courses",
    description: "Create and manage courses, modules and lessons.",
    link: "/admin/courses",
    icon: "📚",
  },
  {
    title: "Students",
    description: "Manage student accounts and enrolments.",
    link: "/admin/students",
    icon: "👨‍🎓",
  },
   {
    title: "Cohort Management",
    description:
      "Create and manage student cohorts, enrolments, schedules, and cohort status.",
    link: "/admin/cohorts",
    icon: "👥",
  },
  {
    title: "Live Classes & Zoom Meetings",
    description: "Create Zoom meetings, schedule live classes, manage meeting links, reschedule and cancel classes.",
    link: "/admin/dashboard/live-classes",
    icon: "🎥",
    featured: true,
  },
  {
    title: "Student Testimonials",
    description: "Review and manage student testimonials.",
    link: "/admin/dashboard/testimonials",
    icon: "⭐",
  },
  {
    title: "Website Updates",
    description: "Publish announcements and website updates.",
    link: "/admin/dashboard/updates",
    icon: "📢",
  },
  {
    title: "Class Recordings & PDFs",
    description: "Upload completed Zoom recordings and learning materials for each cohort.",
   link: "/admin/dashboard/resources",
    icon: "🎬",
  },
  {
    title: "Homepage Video Gallery",
    description: "Manage videos shown on the public homepage.",
    link: "/admin/dashboard/videos",
    icon: "▶️",
  },
  {
    title: "Frequently Asked Questions",
    description: "Manage the questions and answers displayed on the homepage.",
    link: "/admin/dashboard/faqs",
    icon: "❔",
  },
  {
    title: "Website Settings",
    description: "Manage public contact details and social media links.",
    link: "/admin/dashboard/settings",
    icon: "⚙️",
  },
  {
    title: "Assessment Management",
    description: "Create assessments, add questions, manage marks and evaluate student performance.",
    link: "/admin/dashboard/assessments/bulk-upload",
    icon: "📝",
  },
  {
    title: "Examination Results",
    description: "Review student examination scores, pass marks and examination outcomes.",
    link: "/admin/exam-results",
    icon: "📊",
  },
  {
    title: "Assessment Results",
    description: "Monitor student assessment submissions and performance.",
    link: "/admin/assessment-results",
    icon: "📋",
  },
  {
    title: "Certificate Management",
    description: "Issue, regenerate, verify, download and revoke student certificates.",
    link: "/admin/certificates",
    icon: "🏆",
  },
];

export default function AdminDashboard() {
  return (
    <main className="min-h-screen bg-[#F7FAFC] p-6 sm:p-10">
      <div className="mx-auto max-w-6xl">

        <header className="mb-10">
          <p className="font-semibold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-3 text-3xl font-bold text-[#082C8B]">
            Admin Dashboard
          </h1>

          <p className="mt-2 text-gray-600">
            Welcome to your academy management portal.
            Manage courses, students, live classes, assessments,
            examinations, certificates and website content.
          </p>
        </header>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {adminSections.map((section) => (
            <Link
              key={section.title}
              href={section.link}
              className={`group rounded-xl border bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-[#12B6AE] hover:shadow-lg ${
                section.featured
                  ? "border-[#12B6AE] ring-1 ring-[#12B6AE]/20"
                  : "border-gray-200"
              }`}
            >
              <div className="mb-4 text-3xl">
                {section.icon}
              </div>

              <h2 className="text-xl font-bold text-[#082C8B] group-hover:text-[#12B6AE]">
                {section.title}
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-600">
                {section.description}
              </p>

              <p className="mt-5 font-semibold text-[#12B6AE]">
                Manage section →
              </p>
            </Link>
          ))}
        </div>

        <footer className="mt-12 border-t border-gray-200 pt-6 text-sm text-gray-500">
          © 2026 MedCraft Telehealth Academy. Admin Portal.
        </footer>

      </div>
    </main>
  );
}
