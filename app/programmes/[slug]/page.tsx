
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseMedical,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock3,
  GraduationCap,
  HeartPulse,
  Laptop,
  Mail,
  MapPin,
  Monitor,
  Play,
  ShieldCheck,
  Stethoscope,
  Users,
  Video,
} from "lucide-react";

/* =========================================================
   TYPES
========================================================= */

type FAQ = {
  question: string;
  answer: string;
};

type Programme = {
  title: string;
  subtitle: string;
  category: string;
  icon: typeof BriefcaseMedical;
  intro: string;
  description: string;
  duration: string;
  level: string;
  modules: string[];
  outcomes: string[];
  career: string[];
  faqs: FAQ[];
};

/* =========================================================
   PROGRAMME DATA
========================================================= */

const programmes: Record<string, Programme> = {
  "medical-virtual-assistant": {
    title: "Medical Virtual Assistant",
    subtitle: "Build the skills to support healthcare professionals remotely.",
    category: "Virtual Healthcare Support",
    icon: BriefcaseMedical,

    intro:
      "Develop the practical knowledge and digital skills required to support healthcare providers, clinics and medical practices remotely. Learn how to manage administrative workflows, communicate professionally and deliver reliable virtual healthcare support.",

    description:
      "This programme introduces learners to the responsibilities of a Medical Virtual Assistant, combining administrative support, patient communication, scheduling and healthcare technology.",

    duration: "Programme schedule provided during registration",
    level: "Beginner Friendly",

    modules: [
      "Introduction to Medical Virtual Assistance",
      "Healthcare Terminology and Medical Office Operations",
      "Patient Communication and Customer Service",
      "Appointment Scheduling and Calendar Management",
      "Electronic Health Records Fundamentals",
      "Medical Documentation and Data Management",
      "HIPAA Awareness and Patient Confidentiality",
      "Email Management and Administrative Support",
      "Telehealth Platforms and Virtual Communication",
      "Professional Development and Job Readiness",
    ],

    outcomes: [
      "Understand the role of a Medical Virtual Assistant.",
      "Manage patient enquiries and appointment schedules.",
      "Support healthcare professionals with administrative tasks.",
      "Navigate common digital healthcare workflows.",
      "Apply patient confidentiality principles.",
      "Prepare for remote healthcare support opportunities.",
    ],

    career: [
      "Medical Virtual Assistant",
      "Healthcare Administrative Assistant",
      "Patient Support Representative",
      "Medical Appointment Coordinator",
      "Remote Healthcare Support Specialist",
    ],

    faqs: [
      {
        question: "Do I need a medical background?",
        answer:
          "No. The programme is designed to accommodate beginners and individuals transitioning into virtual healthcare support.",
      },
      {
        question: "Will I learn practical skills?",
        answer:
          "Yes. Learning activities cover administrative workflows, communication, scheduling and healthcare technology.",
      },
      {
        question: "Can I work remotely after training?",
        answer:
          "The skills are relevant to remote healthcare support opportunities. Employment depends on your skills, experience and individual employer requirements.",
      },
    ],
  },

  "medical-scribing": {
    title: "Medical Scribing",
    subtitle: "Learn the art of accurate healthcare documentation.",
    category: "Clinical Documentation",
    icon: ClipboardList,

    intro:
      "Build foundational skills in medical documentation, clinical terminology and healthcare record management. Understand how medical scribes support healthcare professionals by documenting patient encounters accurately and efficiently.",

    description:
      "This programme introduces the principles of medical scribing, including clinical documentation workflows, SOAP notes, patient encounter records and professional documentation practices.",

    duration: "Programme schedule provided during registration",
    level: "Beginner Friendly",

    modules: [
      "Introduction to Medical Scribing",
      "Medical Terminology and Abbreviations",
      "Understanding Clinical Workflows",
      "Patient History and Clinical Encounters",
      "SOAP Notes and Clinical Documentation",
      "History of Present Illness (HPI)",
      "Review of Systems (ROS)",
      "Physical Examination Documentation",
      "Assessment and Plan Documentation",
      "Medical Transcription and Quality Assurance",
      "Patient Privacy and HIPAA Awareness",
      "Practical Documentation Exercises",
    ],

    outcomes: [
      "Understand medical scribing responsibilities.",
      "Recognise common medical terminology.",
      "Understand SOAP documentation structure.",
      "Organise clinical encounter information.",
      "Improve medical documentation accuracy.",
      "Understand confidentiality in clinical documentation.",
    ],

    career: [
      "Medical Scribe",
      "Virtual Medical Scribe",
      "Clinical Documentation Assistant",
      "Medical Transcription Support",
      "Healthcare Documentation Specialist",
    ],

    faqs: [
      {
        question: "Is medical scribing the same as medical transcription?",
        answer:
          "They are related but different. Medical scribing involves documenting clinical encounters, while transcription generally involves converting recorded speech into written text.",
      },
      {
        question: "Do I need to be a nurse?",
        answer:
          "No. The programme introduces documentation concepts suitable for learners from different professional backgrounds.",
      },
      {
        question: "Will I practise writing SOAP notes?",
        answer:
          "Yes. SOAP notes and other clinical documentation formats are included in the learning modules.",
      },
    ],
  },

  "electronic-health-records": {
    title: "Electronic Health Records",
    subtitle: "Understand the digital systems powering modern healthcare.",
    category: "Healthcare Technology",
    icon: Monitor,

    intro:
      "Explore the digital systems used to collect, organise, manage and maintain patient health information. Develop an understanding of electronic health records, clinical data workflows and responsible health information management.",

    description:
      "This programme introduces learners to EHR and EMR concepts, patient chart navigation, digital documentation, data accuracy and healthcare information security.",

    duration: "Programme schedule provided during registration",
    level: "Beginner Friendly",

    modules: [
      "Introduction to Electronic Health Records",
      "Understanding EHR and EMR Systems",
      "Patient Registration and Demographics",
      "Patient Chart Navigation",
      "Clinical Documentation",
      "Medical History and Medication Records",
      "Laboratory and Diagnostic Records",
      "EHR Data Entry and Accuracy",
      "Healthcare Interoperability Fundamentals",
      "Patient Privacy and Data Security",
      "EHR Workflow Simulation",
      "Quality Assurance and Documentation Review",
    ],

    outcomes: [
      "Understand EHR and EMR systems.",
      "Navigate basic patient record workflows.",
      "Understand patient chart organisation.",
      "Recognise the importance of accurate data entry.",
      "Understand healthcare data privacy principles.",
      "Support digital healthcare documentation workflows.",
    ],

    career: [
      "EHR Support Assistant",
      "Medical Records Assistant",
      "Health Information Support Specialist",
      "Clinical Data Entry Assistant",
      "Healthcare Documentation Assistant",
    ],

    faqs: [
      {
        question: "What is the difference between EHR and EMR?",
        answer:
          "An EMR generally refers to a digital record within one healthcare practice, while an EHR is designed to support broader sharing of patient health information across authorised care settings.",
      },
      {
        question: "Will I learn how to use EHR systems?",
        answer:
          "The programme introduces EHR workflows and practical learning activities. Specific software access depends on the training resources available.",
      },
      {
        question: "Is this suitable for beginners?",
        answer:
          "Yes. Foundational concepts are introduced before progressing to more detailed workflows.",
      },
    ],
  },

  "revenue-cycle-management": {
    title: "Revenue Cycle Management",
    subtitle: "Understand the financial workflows behind healthcare delivery.",
    category: "Healthcare Finance",
    icon: Award,

    intro:
      "Gain an understanding of the administrative and financial processes that help healthcare organisations manage payments and maintain sustainable operations. Explore the revenue cycle from patient registration through billing and payment collection.",

    description:
      "This programme introduces healthcare revenue cycle management, medical billing fundamentals, insurance verification, claims processing, denial management and payment posting.",

    duration: "Programme schedule provided during registration",
    level: "Beginner Friendly",

    modules: [
      "Introduction to Revenue Cycle Management",
      "Healthcare Billing Fundamentals",
      "Patient Registration and Demographics",
      "Insurance Verification and Eligibility",
      "Medical Terminology for Billing",
      "Introduction to Medical Coding",
      "Charge Capture and Claim Preparation",
      "Claims Submission and Processing",
      "Payment Posting and Reconciliation",
      "Denial Management and Appeals",
      "Accounts Receivable Management",
      "Revenue Cycle Reporting and Quality Assurance",
    ],

    outcomes: [
      "Understand the healthcare revenue cycle.",
      "Recognise the stages of medical billing.",
      "Understand insurance verification processes.",
      "Identify common claims processing issues.",
      "Understand payment posting and reconciliation.",
      "Recognise revenue cycle performance indicators.",
    ],

    career: [
      "Medical Billing Assistant",
      "Revenue Cycle Management Associate",
      "Insurance Verification Specialist",
      "Claims Processing Assistant",
      "Accounts Receivable Specialist",
    ],

    faqs: [
      {
        question: "Do I need an accounting background?",
        answer:
          "No. The programme introduces healthcare financial workflows from the fundamentals.",
      },
      {
        question: "Will I learn medical billing?",
        answer:
          "Yes. Medical billing, claims processing, insurance verification and payment posting are covered.",
      },
      {
        question: "Is medical coding included?",
        answer:
          "The programme introduces medical coding concepts as part of the revenue cycle. It should not be confused with a separate professional coding certification.",
      },
    ],
  },

  "remote-patient-monitoring": {
    title: "Remote Patient Monitoring",
    subtitle: "Explore technology-enabled patient monitoring and virtual care.",
    category: "Digital Health",
    icon: HeartPulse,

    intro:
      "Discover how remote patient monitoring supports healthcare delivery through connected devices, digital platforms and the collection of patient health information. Understand the workflows involved in supporting patients and healthcare teams remotely.",

    description:
      "This programme introduces remote patient monitoring concepts, digital health technologies, patient engagement, vital signs monitoring workflows and responsible handling of patient information.",

    duration: "Programme schedule provided during registration",
    level: "Beginner Friendly",

    modules: [
      "Introduction to Remote Patient Monitoring",
      "Understanding Telehealth and Digital Health",
      "Remote Monitoring Devices and Technologies",
      "Vital Signs and Basic Health Measurements",
      "Patient Onboarding and Engagement",
      "Remote Monitoring Platforms",
      "Patient Data Collection and Documentation",
      "Monitoring Workflows and Escalation Protocols",
      "Patient Communication and Follow-up",
      "HIPAA Awareness and Data Security",
      "RPM Reporting and Documentation",
      "Practical Remote Monitoring Scenarios",
    ],

    outcomes: [
      "Understand remote patient monitoring concepts.",
      "Recognise common monitoring technologies.",
      "Understand basic vital signs terminology.",
      "Support patient onboarding and engagement.",
      "Understand remote monitoring documentation.",
      "Recognise the importance of escalation protocols.",
    ],

    career: [
      "Remote Patient Monitoring Assistant",
      "Patient Monitoring Coordinator",
      "Telehealth Support Assistant",
      "Digital Health Support Specialist",
      "Patient Engagement Assistant",
    ],

    faqs: [
      {
        question: "Do I need a healthcare background?",
        answer:
          "No. The programme introduces foundational concepts and is suitable for learners interested in digital healthcare support.",
      },
      {
        question: "Will I learn about monitoring devices?",
        answer:
          "Yes. The programme introduces common remote monitoring technologies and their role in virtual care.",
      },
      {
        question: "Does this qualify me to diagnose patients?",
        answer:
          "No. This is a non-clinical support training programme. Diagnosis and clinical treatment remain the responsibility of appropriately licensed healthcare professionals.",
      },
    ],
  },

  "healthcare-administration": {
    title: "Healthcare Administration",
    subtitle: "Develop the administrative skills that keep healthcare organisations running.",
    category: "Healthcare Operations",
    icon: Stethoscope,

    intro:
      "Build an understanding of the administrative systems and operational workflows that support healthcare organisations. Learn about patient coordination, medical office operations, communication, scheduling and healthcare records management.",

    description:
      "This programme introduces healthcare administration fundamentals and the administrative responsibilities involved in supporting clinics, hospitals and other healthcare organisations.",

    duration: "Programme schedule provided during registration",
    level: "Beginner Friendly",

    modules: [
      "Introduction to Healthcare Administration",
      "Healthcare Systems and Organisational Structures",
      "Medical Office Management",
      "Patient Registration and Coordination",
      "Appointment Scheduling and Management",
      "Healthcare Communication and Customer Service",
      "Medical Records Management",
      "Healthcare Documentation",
      "Administrative Technology and Digital Tools",
      "Patient Confidentiality and Data Protection",
      "Healthcare Operations and Workflow Management",
      "Professional Development and Career Readiness",
    ],

    outcomes: [
      "Understand healthcare administrative operations.",
      "Support patient registration and coordination.",
      "Manage basic scheduling workflows.",
      "Understand medical records administration.",
      "Communicate professionally in healthcare environments.",
      "Support efficient healthcare office operations.",
    ],

    career: [
      "Healthcare Administrative Assistant",
      "Medical Office Assistant",
      "Patient Care Coordinator",
      "Clinic Administrative Assistant",
      "Healthcare Operations Support Assistant",
    ],

    faqs: [
      {
        question: "Is this programme suitable for beginners?",
        answer:
          "Yes. It introduces the fundamentals of healthcare administration and medical office operations.",
      },
      {
        question: "Can non-medical professionals enrol?",
        answer:
          "Yes. The programme is suitable for people interested in transitioning into healthcare administration.",
      },
      {
        question: "Can I work in a hospital after completing it?",
        answer:
          "The skills may support applications for relevant administrative positions. Employment requirements vary by organisation and role.",
      },
    ],
  },
};

/* =========================================================
   SHARED PROGRAMME LINKS
========================================================= */

const programmeLinks = [
  ["Medical Virtual Assistant", "/programmes/medical-virtual-assistant"],
  ["Medical Scribing", "/programmes/medical-scribing"],
  ["Electronic Health Records", "/programmes/electronic-health-records"],
  ["Revenue Cycle Management", "/programmes/revenue-cycle-management"],
  ["Remote Patient Monitoring", "/programmes/remote-patient-monitoring"],
  ["Healthcare Administration", "/programmes/healthcare-administration"],
];

/* =========================================================
   HEADER
========================================================= */

function ProgrammeHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 lg:px-8">

        <Link href="/" className="shrink-0">
          <Image
            src="/logo/medcraft-logo.png"
            alt="MedCraft Telehealth Academy"
            width={220}
            height={80}
            priority
            className="h-14 w-44 object-contain object-left sm:w-52"
          />
        </Link>

        <nav className="hidden items-center gap-8 lg:flex">
          <Link href="/" className="text-sm font-semibold text-slate-600 transition hover:text-[#12B6AE]">
            Home
          </Link>

          <Link href="/#about" className="text-sm font-semibold text-slate-600 transition hover:text-[#12B6AE]">
            About Us
          </Link>

          <Link href="/#programmes" className="text-sm font-semibold text-slate-600 transition hover:text-[#12B6AE]">
            Programmes
          </Link>

          <Link href="/#coaches" className="text-sm font-semibold text-slate-600 transition hover:text-[#12B6AE]">
            Our Coaches
          </Link>

          <Link href="/#faqs" className="text-sm font-semibold text-slate-600 transition hover:text-[#12B6AE]">
            FAQs
          </Link>

          <Link href="/#contact" className="text-sm font-semibold text-slate-600 transition hover:text-[#12B6AE]">
            Contact
          </Link>
        </nav>

        <div className="hidden items-center gap-4 lg:flex">
          <Link
            href="/student/login"
            className="text-sm font-bold text-[#082C8B] transition hover:text-[#12B6AE]"
          >
            Student Login
          </Link>

          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-3 text-sm font-extrabold text-[#062D4C] transition hover:-translate-y-0.5 hover:bg-[#0FA39C]"
          >
            Register Now
            <ArrowRight size={17} />
          </Link>
        </div>

        <Link
          href="/register"
          className="rounded-lg bg-[#12B6AE] px-4 py-2.5 text-xs font-extrabold text-[#062D4C] lg:hidden"
        >
          Register
        </Link>
      </div>
    </header>
  );
}

/* =========================================================
   FOOTER
========================================================= */

function ProgrammeFooter() {
  const socials = [
    {
      name: "Instagram",
      href: "https://www.instagram.com/medcraft_academy/",
      icon: <Camera size={19} />,
    },
    {
      name: "LinkedIn",
      href: "https://ng.linkedin.com/in/medcrafttelehealth-academy",
      icon: <span className="text-sm font-black">in</span>,
    },
    {
      name: "YouTube",
      href: "https://www.youtube.com/@MedCraftTelehealthAcademy",
      icon: <Play size={18} />,
    },
    {
      name: "TikTok",
      href: "https://www.tiktok.com/@medcraft_academy",
      icon: <span className="text-xs font-black">TT</span>,
    },
  ];

  return (
    <footer className="bg-[#061B50] text-white">

      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">

        {/* BRAND */}
        <div>
          <Link href="/" className="inline-block">
            <Image
              src="/logo/medcraft-logo.png"
              alt="MedCraft Telehealth Academy"
              width={220}
              height={80}
              className="h-16 w-52 object-contain object-left brightness-0 invert"
            />
          </Link>

          <p className="mt-6 max-w-xs text-sm leading-8 text-blue-200">
            Bridging Skills to Virtual Healthcare. Empowering learners
            with practical knowledge, professional training and digital
            healthcare skills.
          </p>

          <div className="mt-6 flex gap-3">
            {socials.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={social.name}
                title={social.name}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition hover:-translate-y-1 hover:bg-[#12B6AE] hover:text-[#062D4C]"
              >
                {social.icon}
              </a>
            ))}
          </div>
        </div>

        {/* QUICK LINKS */}
        <div>
          <h3 className="mb-6 text-sm font-extrabold">
            Quick Links
          </h3>

          <div className="space-y-4 text-sm text-blue-200">
            <Link href="/" className="block transition hover:text-[#12B6AE]">
              Home
            </Link>

            <Link href="/#about" className="block transition hover:text-[#12B6AE]">
              About the Academy
            </Link>

            <Link href="/#coaches" className="block transition hover:text-[#12B6AE]">
              Our Coaches
            </Link>

            <Link href="/#testimonials" className="block transition hover:text-[#12B6AE]">
              Student Testimonials
            </Link>

            <Link href="/#faqs" className="block transition hover:text-[#12B6AE]">
              FAQs
            </Link>

            <Link href="/student/login" className="block transition hover:text-[#12B6AE]">
              Student Login
            </Link>
          </div>
        </div>

        {/* PROGRAMMES */}
        <div>
          <h3 className="mb-6 text-sm font-extrabold">
            Our Programmes
          </h3>

          <div className="space-y-4 text-sm text-blue-200">
            {programmeLinks.map(([name, href]) => (
              <Link
                key={href}
                href={href}
                className="block transition hover:translate-x-1 hover:text-[#12B6AE]"
              >
                {name}
              </Link>
            ))}
          </div>
        </div>

        {/* CONTACT */}
        <div>
          <h3 className="mb-6 text-sm font-extrabold">
            Get in Touch
          </h3>

          <div className="space-y-5 text-sm text-blue-200">

            <a
              href="mailto:medcraft.telehealthacademy@gmail.com"
              className="flex items-start gap-3 break-all transition hover:text-[#12B6AE]"
            >
              <Mail size={18} className="mt-0.5 shrink-0" />
              medcraft.telehealthacademy@gmail.com
            </a>

            <p className="flex items-start gap-3">
              <MapPin size={18} className="mt-0.5 shrink-0" />
              Online Learning. Accessible Globally.
            </p>

            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3 font-extrabold text-[#062D4C] transition hover:bg-white"
            >
              Join Our Academy
              <ArrowRight size={17} />
            </Link>

          </div>
        </div>
      </div>

      {/* COPYRIGHT */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 py-7 text-xs text-blue-300 sm:flex-row lg:px-8">

          <p>
            © {new Date().getFullYear()} MedCraft Telehealth Academy.
            All rights reserved.
          </p>

          <p>
            Bridging Skills to Virtual Healthcare.
          </p>

        </div>
      </div>

    </footer>
  );
}

/* =========================================================
   STATIC ROUTES
========================================================= */

export function generateStaticParams() {
  return Object.keys(programmes).map((slug) => ({
    slug,
  }));
}

/* =========================================================
   SEO METADATA
========================================================= */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const programme = programmes[slug];

  return {
    title: programme
      ? `${programme.title} | MedCraft Telehealth Academy`
      : "Programme | MedCraft Telehealth Academy",

    description: programme?.subtitle,

    openGraph: {
      title: programme
        ? `${programme.title} | MedCraft Telehealth Academy`
        : "MedCraft Telehealth Academy",

      description: programme?.subtitle,
      siteName: "MedCraft Telehealth Academy",
      type: "website",
    },
  };
}

/* =========================================================
   MAIN PROGRAMME PAGE
========================================================= */

export default async function ProgrammePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const programme = programmes[slug];

  if (!programme) {
    notFound();
  }

  const ProgrammeIcon = programme.icon;

  return (
    <main className="min-h-screen bg-white text-slate-800">

      {/* HEADER */}
      <ProgrammeHeader />

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0C567C] px-5 py-24 text-white sm:py-32">

        <div className="absolute -right-32 -top-24 h-96 w-96 rounded-full border-[45px] border-white/5" />

        <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-[#12B6AE]/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl">

          <Link
            href="/#programmes"
            className="mb-10 inline-flex items-center gap-2 text-sm font-semibold text-blue-200 transition hover:text-[#12B6AE]"
          >
            <ArrowLeft size={16} />
            Back to all programmes
          </Link>

          <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_.8fr]">

            {/* HERO CONTENT */}
            <div>

              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-teal-200">
                <GraduationCap size={16} />
                {programme.category}
              </div>

              <h1 className="max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                {programme.title}
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-8 text-blue-100 sm:text-lg">
                {programme.subtitle}
              </p>

              <p className="mt-5 max-w-2xl text-sm leading-8 text-blue-200">
                {programme.intro}
              </p>

              <div className="mt-9 flex flex-wrap gap-4">

                <Link
                  href="/register"
                  className="inline-flex items-center gap-3 rounded-xl bg-[#12B6AE] px-7 py-4 text-sm font-extrabold text-[#062D4C] transition hover:-translate-y-1 hover:bg-white"
                >
                  Enrol in This Programme
                  <ArrowRight size={18} />
                </Link>

                <Link
                  href="/#contact"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-7 py-4 text-sm font-bold text-white transition hover:bg-white hover:text-[#082C8B]"
                >
                  Contact Us
                </Link>

              </div>
            </div>

            {/* PROGRAMME INFORMATION CARD */}
            <div className="mx-auto w-full max-w-md">

              <div className="relative rounded-[32px] border border-white/15 bg-white/10 p-8 shadow-2xl backdrop-blur-md sm:p-10">

                <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-[#12B6AE] text-[#062D4C]">
                  <ProgrammeIcon size={42} />
                </div>

                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-200">
                  Explore Your Potential
                </p>

                <h2 className="mt-4 text-3xl font-black">
                  Learn. Practise. Grow.
                </h2>

                <p className="mt-4 text-sm leading-8 text-blue-100">
                  Develop relevant digital healthcare skills through
                  structured learning and practical activities.
                </p>

                <div className="mt-8 space-y-4 border-t border-white/15 pt-7">

                  <div className="flex items-start gap-3 text-sm text-blue-100">
                    <Clock3 size={18} className="shrink-0 text-[#12B6AE]" />
                    {programme.duration}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-blue-100">
                    <GraduationCap size={18} className="text-[#12B6AE]" />
                    {programme.level}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-blue-100">
                    <Video size={18} className="text-[#12B6AE]" />
                    Online learning
                  </div>

                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* PROGRAMME OVERVIEW */}
      <section className="px-5 py-24 sm:py-28">

        <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-2">

          <div>

            <p className="mb-5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
              Programme Overview
            </p>

            <h2 className="text-3xl font-black leading-tight text-[#082C8B] sm:text-4xl">
              Build Skills for a Changing Healthcare Industry
            </h2>

            <p className="mt-6 text-sm leading-8 text-slate-600">
              {programme.description}
            </p>

            <p className="mt-5 text-sm leading-8 text-slate-600">
              At MedCraft Telehealth Academy, our learning approach
              focuses on helping learners understand relevant concepts,
              practise important workflows and develop professional
              confidence.
            </p>

          </div>

          <div className="grid gap-5 sm:grid-cols-2">

            {[
              {
                icon: BookOpen,
                title: "Structured Learning",
                text: "Understand key concepts through organised learning modules.",
              },
              {
                icon: Laptop,
                title: "Digital Skills",
                text: "Explore technologies and tools used in virtual healthcare.",
              },
              {
                icon: Users,
                title: "Professional Growth",
                text: "Develop communication and workplace readiness skills.",
              },
              {
                icon: ShieldCheck,
                title: "Responsible Practice",
                text: "Understand confidentiality and responsible data handling.",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-3xl border border-slate-100 bg-[#F7FAFC] p-7 transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <Icon size={30} className="text-[#12B6AE]" />

                  <h3 className="mt-5 font-black text-[#082C8B]">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-slate-500">
                    {item.text}
                  </p>
                </div>
              );
            })}

          </div>
        </div>
      </section>

      {/* CURRICULUM */}
      <section className="bg-[#F5F9FC] px-5 py-24 sm:py-28">

        <div className="mx-auto max-w-7xl">

          <div className="mx-auto mb-14 max-w-3xl text-center">

            <p className="mb-5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
              What You Will Learn
            </p>

            <h2 className="text-3xl font-black text-[#082C8B] sm:text-4xl">
              Programme Curriculum
            </h2>

            <p className="mt-5 text-sm leading-8 text-slate-500">
              Explore the learning areas covered in this programme.
              Modules may be organised according to the cohort schedule.
            </p>

          </div>

          <div className="grid gap-4 md:grid-cols-2">

            {programme.modules.map((module, index) => (

              <div
                key={module}
                className="flex items-start gap-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >

                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-black text-[#12B6AE]">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div>

                  <h3 className="font-bold leading-7 text-[#082C8B]">
                    {module}
                  </h3>

                  <p className="mt-2 text-xs text-slate-400">
                    Programme learning module
                  </p>

                </div>

              </div>

            ))}

          </div>
        </div>
      </section>

      {/* LEARNING OUTCOMES AND CAREERS */}
      <section className="px-5 py-24 sm:py-28">

        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">

          <div>

            <p className="mb-5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
              Your Learning Journey
            </p>

            <h2 className="text-3xl font-black leading-tight text-[#082C8B] sm:text-4xl">
              What You Will Gain
            </h2>

            <p className="mt-5 text-sm leading-8 text-slate-500">
              By completing the learning activities, you will develop
              an understanding of the following skills and concepts:
            </p>

            <div className="mt-9 space-y-5">

              {programme.outcomes.map((outcome) => (

                <div key={outcome} className="flex items-start gap-4">

                  <CheckCircle2
                    size={21}
                    className="mt-0.5 shrink-0 text-[#12B6AE]"
                  />

                  <p className="text-sm leading-7 text-slate-600">
                    {outcome}
                  </p>

                </div>

              ))}

            </div>
          </div>

          {/* CAREER OPPORTUNITIES */}
          <div className="rounded-[32px] bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0C567C] p-8 text-white shadow-2xl sm:p-12">

            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#12B6AE] text-[#062D4C]">
              <BriefcaseMedical size={32} />
            </div>

            <h3 className="mt-7 text-2xl font-black">
              Career Opportunities
            </h3>

            <p className="mt-4 text-sm leading-8 text-blue-100">
              The knowledge and skills introduced in this programme
              may support your preparation for roles such as:
            </p>

            <div className="mt-8 space-y-4">

              {programme.career.map((career) => (

                <div key={career} className="flex items-center gap-3">

                  <CheckCircle2
                    size={18}
                    className="shrink-0 text-[#12B6AE]"
                  />

                  <span className="text-sm font-semibold text-blue-50">
                    {career}
                  </span>

                </div>

              ))}

            </div>

            <p className="mt-8 border-t border-white/15 pt-6 text-xs leading-7 text-blue-200">
              Career opportunities depend on individual qualifications,
              experience, employer requirements and applicable professional
              regulations.
            </p>

          </div>
        </div>
      </section>

      {/* LEARNING APPROACH */}
      <section className="bg-[#F5F9FC] px-5 py-24">

        <div className="mx-auto max-w-7xl text-center">

          <p className="mb-5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
            The MedCraft Experience
          </p>

          <h2 className="text-3xl font-black text-[#082C8B] sm:text-4xl">
            Learn with Purpose
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-8 text-slate-500">
            Our approach combines knowledge, practical activities and
            professional development to help learners build relevant skills.
          </p>

          <div className="mt-14 grid gap-7 md:grid-cols-3">

            {[
              {
                icon: BookOpen,
                title: "Learn",
                text: "Build foundational knowledge through structured lessons and guided learning materials.",
              },
              {
                icon: Monitor,
                title: "Practise",
                text: "Explore realistic workflows and practical exercises relevant to virtual healthcare.",
              },
              {
                icon: GraduationCap,
                title: "Grow",
                text: "Strengthen your professional confidence and prepare for career opportunities.",
              },
            ].map((item) => {

              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-3xl bg-white p-9 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                >

                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-[#12B6AE]">
                    <Icon size={32} />
                  </div>

                  <h3 className="mt-6 text-xl font-black text-[#082C8B]">
                    {item.title}
                  </h3>

                  <p className="mt-4 text-sm leading-8 text-slate-500">
                    {item.text}
                  </p>

                </div>
              );

            })}

          </div>
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <section className="px-5 py-24 sm:py-28">

        <div className="mx-auto max-w-4xl">

          <div className="mb-12 text-center">

            <p className="mb-5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#12B6AE]">
              Need to Know
            </p>

            <h2 className="text-3xl font-black text-[#082C8B] sm:text-4xl">
              Programme FAQs
            </h2>

          </div>

          <div className="space-y-4">

            {programme.faqs.map((faq, index) => (

              <details
                key={faq.question}
                className="group rounded-2xl border border-slate-200 bg-[#F8FBFD] p-6 open:bg-white open:shadow-lg"
              >

                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-sm font-extrabold text-[#082C8B]">

                  <span className="flex items-start gap-4">

                    <span className="text-[#12B6AE]">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    {faq.question}

                  </span>

                  <ArrowRight
                    size={18}
                    className="shrink-0 text-[#12B6AE] transition group-open:rotate-90"
                  />

                </summary>

                <p className="mt-5 border-t border-slate-100 pt-5 text-sm leading-8 text-slate-500">
                  {faq.answer}
                </p>

              </details>

            ))}

          </div>
        </div>
      </section>

      {/* FINAL CALL TO ACTION */}
      <section className="px-5 pb-24">

        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-gradient-to-br from-[#061B50] via-[#082C8B] to-[#0C567C] px-7 py-16 text-center text-white sm:px-14 sm:py-24">

          <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full border-[35px] border-white/5" />

          <div className="relative mx-auto max-w-3xl">

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-xs font-bold text-teal-200">

              <CalendarDays size={16} />

              Start Your Learning Journey

            </div>

            <h2 className="text-3xl font-black leading-tight sm:text-5xl">
              Ready to Take the Next Step?
            </h2>

            <p className="mx-auto mt-6 max-w-2xl text-sm leading-8 text-blue-100">
              Register your interest in {programme.title} and take
              a step towards building relevant skills for the evolving
              world of virtual healthcare.
            </p>

            <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">

              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#12B6AE] px-8 py-4 text-sm font-extrabold text-[#062D4C] transition hover:bg-white"
              >
                Register Now
                <ArrowRight size={18} />
              </Link>

              <Link
                href="/#contact"
                className="inline-flex items-center justify-center rounded-xl border border-white/40 px-8 py-4 text-sm font-bold text-white transition hover:bg-white hover:text-[#082C8B]"
              >
                Contact the Academy
              </Link>

            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <ProgrammeFooter />

    </main>
  );
}
