
"use client";

import Link from "next/link";

const adminSections = [
  {
    title: "Courses",
    description: "Create and manage courses, modules and lessons.",
    link: "/admin/courses",
    icon: "ðŸ“š",
  },
  {
    title: "Students",
    description: "Manage student accounts and enrolments.",
    link: "/admin/students",
    icon: "ðŸ‘¨â€ðŸŽ“",
  },
  {
    title: "Student Testimonials",
    description: "Review and manage student testimonials.",
    link: "/admin/testimonials",
    icon: "â­",
  },
  {
    title: "Website Updates",
    description: "Publish announcements and website updates.",
    link: "/admin/updates",
    icon: "ðŸ“¢",
  },
  {
    title: "Assessment Management",
    description: "Create assessments, add questions, manage marks and evaluate student performance.",
    link: "/admin/assessments",
    icon: "ðŸ“",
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
            Manage your courses, students, assessments and website content.
          </p>
        </header>

        <div className="grid gap-6 sm:grid-cols-2">
          {adminSections.map((section) => (
            <Link
              key={section.title}
              href={section.link}
              className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-4 text-3xl">
                {section.icon}
              </div>

              <h2 className="text-xl font-bold text-[#082C8B]">
                {section.title}
              </h2>

              <p className="mt-3 text-gray-600">
                {section.description}
              </p>

              <p className="mt-5 font-semibold text-[#12B6AE]">
                Manage section â†’
              </p>
            </Link>
          ))}
        </div>

        <footer className="mt-12 border-t border-gray-200 pt-6 text-sm text-gray-500">
          Â© 2026 MedCraft Telehealth Academy. Admin Portal.
        </footer>
      </div>
    </main>
  );
}
