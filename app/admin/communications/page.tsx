
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  Mail,
  Users,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  GraduationCap,
  Megaphone,
  ShieldCheck,
  Clock,
  Info,
} from "lucide-react";

type CampaignType =
  | "onboarding"
  | "cohort_announcement"
  | "payment_reminder";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status: string | null;
};

type Cohort = {
  id: string;
  name: string;
};

type Report = {
  success: boolean;
  message?: string;
  recipientCount?: number;
  validRecipientCount?: number;
  sentCount?: number;
  failedCount?: number;
  skippedCount?: number;
  failures?: Array<{
    studentName: string;
    reason: string;
  }>;
};

type CampaignDefaults = {
  subject: string;
  message: string;
};

const campaignDefaults: Record<
  CampaignType,
  CampaignDefaults
> = {
  onboarding: {
    subject: "Welcome to MedCraft Telehealth Academy",
    message:
      "Welcome to MedCraft Telehealth Academy!\n\nYour student dashboard is your central place for programme information, learning activities and academy updates.\n\nPlease sign in regularly and follow the instructions provided by your programme team.\n\nWe look forward to supporting your learning journey.",
  },

  cohort_announcement: {
    subject: "Important Announcement from MedCraft Telehealth Academy",
    message:
      "Hello {{studentName}},\n\nWe have an important update for {{cohortName}}.\n\n[Add your announcement here.]\n\nPlease check your student dashboard for further information.\n\nThank you.\nMedCraft Telehealth Academy",
  },

  payment_reminder: {
    subject: "Programme Payment Reminder - MedCraft Telehealth Academy",
    message:
      "Hello {{studentName}},\n\nOur records indicate that your programme payment has not yet been marked as paid.\n\nIf you have already completed payment, please contact the academy with your payment confirmation so that your record can be updated.\n\nThank you for your attention.\nMedCraft Telehealth Academy",
  },
};

function isValidEmail(email: string | null) {
  return Boolean(
    email &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({
    error: "The server returned an invalid response.",
  }));

  if (!response.ok) {
    throw new Error(
      result.error || "The request could not be completed."
    );
  }

  return result;
}

export default function AdminCommunicationsPage() {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [campaignType, setCampaignType] =
    useState<CampaignType>("onboarding");

  const [studentId, setStudentId] = useState("");
  const [cohortId, setCohortId] = useState("");

  const [subject, setSubject] = useState(
    campaignDefaults.onboarding.subject
  );

  const [message, setMessage] = useState(
    campaignDefaults.onboarding.message
  );

  const [report, setReport] = useState<Report | null>(null);

  // ---------------------------------------------
  // LOAD STUDENTS AND COHORTS
  // ---------------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/communications",
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      if (response.status === 403) {
        throw new Error("Administrator access is required.");
      }

      const result = await readResponse(response);

      setStudents(result.students || []);
      setCohorts(result.cohorts || []);

    } catch (err) {
      console.error("Communications loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load communications data."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ---------------------------------------------
  // SELECTED STUDENT
  // ---------------------------------------------

  const selectedStudent = students.find(
    (student) => student.id === studentId
  );

  // ---------------------------------------------
  // RECIPIENT GROUPS
  // ---------------------------------------------

  const unpaidStudents = useMemo(
    () =>
      students.filter(
        (student) =>
          student.payment_status?.toLowerCase() !== "paid"
      ),
    [students]
  );

  const activeStudents = students.filter(
    (student) =>
      student.enrollment_status?.toLowerCase() === "active"
  );

  const cohortStudents = useMemo(
    () =>
      students.filter(
        (student) => student.cohort_id === cohortId
      ),
    [students, cohortId]
  );

  const validEmailCount = students.filter(
    (student) => isValidEmail(student.email)
  ).length;

  const missingEmailCount =
    students.length - validEmailCount;

  // ---------------------------------------------
  // ESTIMATE CAMPAIGN RECIPIENTS
  // ---------------------------------------------

  const estimatedRecipients = useMemo(() => {
    let audience: Student[] = [];

    if (campaignType === "onboarding") {
      audience = selectedStudent ? [selectedStudent] : [];
    }

    if (campaignType === "cohort_announcement") {
      audience = cohortStudents;
    }

    if (campaignType === "payment_reminder") {
      audience = unpaidStudents;
    }

    const valid = audience.filter((student) =>
      isValidEmail(student.email)
    );

    const missing = audience.length - valid.length;

    return {
      total: audience.length,
      valid: valid.length,
      missing,
    };
  }, [
    campaignType,
    selectedStudent,
    cohortStudents,
    unpaidStudents,
  ]);

  // ---------------------------------------------
  // CHANGE CAMPAIGN TYPE
  // ---------------------------------------------

  function changeCampaignType(value: CampaignType) {
    setCampaignType(value);

    setSubject(campaignDefaults[value].subject);
    setMessage(campaignDefaults[value].message);

    setReport(null);
    setError("");
    setSuccess("");

    setStudentId("");
    setCohortId("");
  }

  // ---------------------------------------------
  // SEND CAMPAIGN
  // ---------------------------------------------

  async function sendCampaign(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setReport(null);

    if (!subject.trim()) {
      setError("Email subject is required.");
      return;
    }

    if (!message.trim()) {
      setError("Email message is required.");
      return;
    }

    if (estimatedRecipients.valid === 0) {
      setError(
        "No valid recipient email address was found. Select a student with an email address or check the Supabase Authentication account."
      );
      return;
    }

    if (estimatedRecipients.valid > 100) {
      setError(
        "This campaign has more than 100 valid recipients. Please split it into smaller batches."
      );
      return;
    }

    let audienceDescription = "";

    if (campaignType === "onboarding") {
      audienceDescription =
        selectedStudent?.full_name || "Selected student";
    }

    if (campaignType === "cohort_announcement") {
      audienceDescription =
        cohorts.find((item) => item.id === cohortId)?.name ||
        "Selected cohort";
    }

    if (campaignType === "payment_reminder") {
      audienceDescription = "Unpaid students";
    }

    const confirmed = window.confirm(
      `Send this communication?\n\nType: ${campaignType.replaceAll("_", " ")}\nAudience: ${audienceDescription}\nValid recipients: ${estimatedRecipients.valid}\nMissing email addresses: ${estimatedRecipients.missing}\n\nEach student will receive an individual email.`
    );

    if (!confirmed) return;

    setSending(true);

    try {
      const response = await fetch(
        "/api/admin/communications",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            campaignType,

            studentId:
              campaignType === "onboarding"
                ? studentId
                : undefined,

            cohortId:
              campaignType === "cohort_announcement"
                ? cohortId
                : undefined,

            subject,
            message,
          }),
        }
      );

      const result = await readResponse(response);

      setReport(result);

      if (result.sentCount > 0) {
        setSuccess(
          `${result.sentCount} email(s) sent successfully.`
        );
      } else {
        setError(result.message || "No emails were sent.");
      }

    } catch (err) {
      console.error("Email campaign error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to send email campaign."
      );
    } finally {
      setSending(false);
    }
  }

  // ---------------------------------------------
  // PAGE DESIGN
  // ---------------------------------------------

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        {/* NAVIGATION */}

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        {/* HEADER */}

        <header className="mb-8">
          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Communications Centre
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
            Manage student onboarding, cohort announcements
            and payment reminders.
          </p>
        </header>

        {/* ALERTS */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle2 size={19} className="shrink-0" />
            <p>{success}</p>
          </div>
        )}

        {/* OVERVIEW */}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          {[
            {
              label: "Total Students",
              value: students.length,
              icon: Users,
            },
            {
              label: "Active Enrolments",
              value: activeStudents.length,
              icon: GraduationCap,
            },
            {
              label: "Valid Email Addresses",
              value: validEmailCount,
              icon: Mail,
            },
            {
              label: "Missing Email Addresses",
              value: missingEmailCount,
              icon: AlertCircle,
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <Icon
                  className="mb-4 text-[#12B6AE]"
                  size={27}
                />

                <p className="text-sm text-gray-500">
                  {item.label}
                </p>

                <p className="mt-2 text-3xl font-extrabold text-[#082C8B]">
                  {item.value}
                </p>
              </div>
            );
          })}

        </section>

        {/* EMAIL COMPOSER */}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">

          <div className="mb-7 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
              <Mail
                className="text-[#12B6AE]"
                size={27}
              />
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#082C8B]">
                Compose Communication
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Choose recipients and compose your email.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center">
              <RefreshCw
                className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                size={32}
              />
              Loading students and email addresses...
            </div>
          ) : (
            <form
              onSubmit={sendCampaign}
              className="space-y-6"
            >

              {/* CAMPAIGN TYPE */}

              <div>
                <label className="mb-2 block text-sm font-bold text-gray-800">
                  Communication Type *
                </label>

                <select
                  value={campaignType}
                  onChange={(event) =>
                    changeCampaignType(
                      event.target.value as CampaignType
                    )
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
                >
                  <option value="onboarding">
                    Student Onboarding Email
                  </option>

                  <option value="cohort_announcement">
                    Cohort Announcement
                  </option>

                  <option value="payment_reminder">
                    Payment Reminder
                  </option>
                </select>
              </div>

              {/* ONBOARDING */}

              {campaignType === "onboarding" && (
                <div>
                  <label className="mb-2 block text-sm font-bold text-gray-800">
                    Select Student *
                  </label>

                  <select
                    required
                    value={studentId}
                    onChange={(event) =>
                      setStudentId(event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
                  >
                    <option value="">
                      Choose student
                    </option>

                    {students.map((student) => (
                      <option
                        key={student.id}
                        value={student.id}
                      >
                        {student.full_name ||
                          student.email ||
                          student.id}
                        {" — "}
                        {student.email || "No email available"}
                      </option>
                    ))}
                  </select>

                  {selectedStudent && (
                    <div className="mt-3 rounded-xl bg-[#F7FAFC] p-4 text-sm">
                      <p className="font-bold text-[#082C8B]">
                        Selected Student
                      </p>

                      <p className="mt-2 text-gray-600">
                        Name: {selectedStudent.full_name || "Not provided"}
                      </p>

                      <p className="mt-1 text-gray-600">
                        Email: {selectedStudent.email || "Missing from both profile and authentication"}
                      </p>

                      <p className="mt-1 text-gray-600">
                        Programme: {selectedStudent.programme || "Not assigned"}
                      </p>

                      <span
                        className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                          isValidEmail(selectedStudent.email)
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {isValidEmail(selectedStudent.email)
                          ? "Email verified"
                          : "Email address missing"}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* COHORT ANNOUNCEMENT */}

              {campaignType === "cohort_announcement" && (
                <div>
                  <label className="mb-2 block text-sm font-bold text-gray-800">
                    Select Cohort *
                  </label>

                  <select
                    required
                    value={cohortId}
                    onChange={(event) =>
                      setCohortId(event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
                  >
                    <option value="">
                      Choose cohort
                    </option>

                    {cohorts.map((cohort) => (
                      <option
                        key={cohort.id}
                        value={cohort.id}
                      >
                        {cohort.name}
                      </option>
                    ))}
                  </select>

                  {cohortId && (
                    <p className="mt-2 text-sm text-gray-600">
                      {cohortStudents.length} student(s) in this cohort.
                    </p>
                  )}
                </div>
              )}

              {/* PAYMENT REMINDER */}

              {campaignType === "payment_reminder" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                  <div className="flex items-start gap-3">
                    <CreditCard
                      className="shrink-0 text-amber-600"
                      size={24}
                    />

                    <div>
                      <p className="font-bold text-amber-800">
                        Payment Reminder Audience
                      </p>

                      <p className="mt-2 text-sm leading-6 text-amber-700">
                        Students whose payment status is not marked
                        as paid will be selected automatically.
                      </p>

                      <p className="mt-3 text-sm font-bold text-amber-800">
                        {unpaidStudents.length} student(s) match.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* RECIPIENT SUMMARY */}

              <div className="rounded-xl border border-teal-100 bg-teal-50 p-5">

                <div className="flex items-start gap-3">
                  <Users
                    className="shrink-0 text-[#12B6AE]"
                    size={23}
                  />

                  <div className="flex-1">
                    <p className="font-bold text-[#082C8B]">
                      Recipient Summary
                    </p>

                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <div>
                        <p className="text-xs text-gray-500">
                          Selected
                        </p>
                        <p className="mt-1 text-xl font-extrabold text-[#082C8B]">
                          {estimatedRecipients.total}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-500">
                          Valid emails
                        </p>
                        <p className="mt-1 text-xl font-extrabold text-green-700">
                          {estimatedRecipients.valid}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-gray-500">
                          Missing emails
                        </p>
                        <p className="mt-1 text-xl font-extrabold text-amber-700">
                          {estimatedRecipients.missing}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-5 text-gray-500">
                      Email addresses are retrieved from student
                      profiles first, then Supabase Authentication
                      when necessary. Each student receives a
                      separate email.
                    </p>
                  </div>
                </div>
              </div>

              {/* SEND BUTTON EXPLANATION */}

              {estimatedRecipients.valid === 0 && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  <Info size={19} className="shrink-0" />

                  <p>
                    {estimatedRecipients.total === 0
                      ? campaignType === "onboarding"
                        ? "Select a student to activate sending."
                        : "Select a cohort or choose a campaign with eligible recipients."
                      : "No valid email addresses were found. Check that the students have email addresses in their Supabase Authentication accounts."}
                  </p>
                </div>
              )}

              {/* SUBJECT */}

              <div>
                <label className="mb-2 block text-sm font-bold text-gray-800">
                  Email Subject *
                </label>

                <input
                  required
                  maxLength={180}
                  value={subject}
                  onChange={(event) =>
                    setSubject(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 p-3 text-black outline-none focus:border-[#12B6AE]"
                  placeholder="Enter email subject"
                />
              </div>

              {/* MESSAGE */}

              <div>
                <label className="mb-2 block text-sm font-bold text-gray-800">
                  Email Message *
                </label>

                <textarea
                  required
                  maxLength={5000}
                  rows={9}
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value)
                  }
                  className="w-full resize-y rounded-xl border border-gray-300 p-4 text-sm leading-7 text-black outline-none focus:border-[#12B6AE]"
                  placeholder="Write your communication..."
                />

                <p className="mt-2 text-xs text-gray-400">
                  {message.length}/5,000 characters.
                </p>
              </div>

              {/* PERSONALIZATION */}

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="flex items-start gap-3">
                  <Info
                    size={19}
                    className="shrink-0 text-[#12B6AE]"
                  />

                  <div>
                    <p className="text-sm font-bold text-[#082C8B]">
                      Email personalization
                    </p>

                    <p className="mt-2 text-xs leading-6 text-gray-600">
                      These placeholders are automatically replaced
                      for each recipient:
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {[
                        "{{studentName}}",
                        "{{programmeName}}",
                        "{{cohortName}}",
                      ].map((item) => (
                        <code
                          key={item}
                          className="rounded bg-white px-2 py-1 text-xs text-[#082C8B]"
                        >
                          {item}
                        </code>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* SUBMIT */}

              <button
                type="submit"
                disabled={
                  sending ||
                  loading ||
                  estimatedRecipients.valid === 0 ||
                  estimatedRecipients.valid > 100
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-6 py-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:bg-gray-400 disabled:opacity-70"
              >
                {sending ? (
                  <>
                    <RefreshCw
                      size={19}
                      className="animate-spin"
                    />
                    Sending Emails...
                  </>
                ) : (
                  <>
                    <Send size={19} />
                    Send Communication ({estimatedRecipients.valid})
                  </>
                )}
              </button>

            </form>
          )}

        </section>

        {/* DELIVERY REPORT */}

        {report && (
          <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">

            <div className="mb-5 flex items-center gap-3">
              <CheckCircle2
                className="text-[#12B6AE]"
                size={27}
              />

              <h2 className="text-xl font-bold text-[#082C8B]">
                Email Delivery Report
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Total Recipients",
                  value: report.recipientCount ?? 0,
                },
                {
                  label: "Successfully Sent",
                  value: report.sentCount ?? 0,
                },
                {
                  label: "Failed",
                  value: report.failedCount ?? 0,
                },
                {
                  label: "Skipped",
                  value: report.skippedCount ?? 0,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#F7FAFC] p-4"
                >
                  <p className="text-xs text-gray-500">
                    {item.label}
                  </p>

                  <p className="mt-2 text-2xl font-extrabold text-[#082C8B]">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            {report.message && (
              <p className="mt-5 text-sm text-gray-600">
                {report.message}
              </p>
            )}

            {report.failures && report.failures.length > 0 && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                <h3 className="font-bold text-red-800">
                  Failed Deliveries
                </h3>

                <div className="mt-3 space-y-3">
                  {report.failures.map((failure, index) => (
                    <div
                      key={`${failure.studentName}-${index}`}
                      className="text-sm"
                    >
                      <p className="font-semibold text-red-800">
                        {failure.studentName}
                      </p>

                      <p className="mt-1 text-xs text-red-600">
                        {failure.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </section>
        )}

        {/* FOOTER */}

        <footer className="mt-10 border-t border-gray-200 py-7 text-center">
          <ShieldCheck
            className="mx-auto mb-2 text-[#12B6AE]"
            size={25}
          />

          <p className="text-sm font-semibold text-[#082C8B]">
            MedCraft Telehealth Academy
          </p>

          <p className="mt-1 text-xs text-gray-500">
            Bridging Skills to Virtual Healthcare
          </p>

          <p className="mt-2 text-xs text-gray-400">
            Admin Communications Centre
          </p>
        </footer>

      </div>
    </main>
  );
}
