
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
  Award,
  Search,
  RefreshCw,
  Plus,
  X,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Ban,
  AlertCircle,
  Download,
  Eye,
  RotateCcw,
  FileWarning,
  CreditCard,
  GraduationCap,
  FileCheck2,
  Trash2,
} from "lucide-react";

type Certificate = {
  id: string;
  student_id: string;
  student_name: string;
  programme_name: string;
  cohort_name: string | null;
  certificate_id: string;
  verification_token: string;
  issue_date: string | null;
  exam_score: number | null;
  pass_mark: number | null;
  certificate_url: string | null;
  status: string;
  created_at: string;
};

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status: string | null;
};

type ApiResponse<T> = {
  success?: boolean;
  error?: string;
  message?: string;
  warning?: string;
} & T;

async function parseApiResponse<T>(
  response: Response
): Promise<T> {
  const result = await response.json().catch(() => ({
    error: "The server returned an invalid response.",
  }));

  if (!response.ok) {
    throw new Error(
      result.error || "The requested operation failed."
    );
  }

  return result as T;
}

function formatDate(date: string | null) {
  if (!date) return "Not available";

  const parsedDate = new Date(
    `${date.slice(0, 10)}T00:00:00`
  );

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusStyle(status: string) {
  switch (status?.toLowerCase()) {
    case "issued":
      return "bg-green-100 text-green-700";
    case "pending":
      return "bg-amber-100 text-amber-700";
    case "revoked":
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

function eligibilityStyle(value: string | null) {
  if (
    value?.toLowerCase() === "active" ||
    value?.toLowerCase() === "paid"
  ) {
    return "text-green-700 bg-green-50";
  }

  return "text-red-700 bg-red-50";
}

export default function AdminCertificatesPage() {
  const router = useRouter();

  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");

  // -----------------------------------------------
  // LOAD ADMIN DATA
  // -----------------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/certificates",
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
        setError("Administrator access is required.");
        return;
      }

      const result = await parseApiResponse<
        ApiResponse<{
          certificates: Certificate[];
          students: Student[];
        }>
      >(response);

      setCertificates(result.certificates || []);
      setStudents(result.students || []);
    } catch (err) {
      console.error("Admin certificate loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load certificate management data."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // -----------------------------------------------
  // STATISTICS
  // -----------------------------------------------

  const issued = certificates.filter(
    (item) => item.status?.toLowerCase() === "issued"
  ).length;

  const pending = certificates.filter(
    (item) => item.status?.toLowerCase() === "pending"
  ).length;

  const revoked = certificates.filter(
    (item) => item.status?.toLowerCase() === "revoked"
  ).length;

  const missingPdf = certificates.filter(
    (item) =>
      item.status?.toLowerCase() === "issued" &&
      !item.certificate_url?.trim()
  ).length;

  const activeStudents = students.filter(
    (item) =>
      item.enrollment_status?.toLowerCase() === "active"
  ).length;

  const paidStudents = students.filter(
    (item) =>
      item.payment_status?.toLowerCase() === "paid"
  ).length;

  const selectedStudent = students.find(
    (student) => student.id === selectedStudentId
  );

  // -----------------------------------------------
  // SEARCH AND FILTER
  // -----------------------------------------------

  const filteredCertificates = useMemo(() => {
    return certificates.filter((certificate) => {
      const query = search.toLowerCase().trim();

      const matchesSearch = [
        certificate.student_name,
        certificate.certificate_id,
        certificate.programme_name,
        certificate.cohort_name || "",
      ].some((value) =>
        (value || "").toLowerCase().includes(query)
      );

      const matchesStatus =
        statusFilter === "all" ||
        certificate.status?.toLowerCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [certificates, search, statusFilter]);

  // -----------------------------------------------
  // ISSUE CERTIFICATE
  // -----------------------------------------------

  async function createCertificate(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedStudentId) {
      setError("Please select a student.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        "/api/admin/certificates",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            action: "issue",
            student_id: selectedStudentId,
          }),
        }
      );

      const result = await parseApiResponse<
        ApiResponse<{ certificate: Certificate }>
      >(response);

      setSuccess(
        `Certificate ${result.certificate.certificate_id} was issued successfully. Payment, enrolment and examination eligibility were verified.`
      );

      setSelectedStudentId("");
      setShowForm(false);

      await loadData();
    } catch (err) {
      console.error("Certificate issuance error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to issue certificate."
      );
    } finally {
      setSaving(false);
    }
  }

  // -----------------------------------------------
  // PREVIEW OR DOWNLOAD PDF
  // -----------------------------------------------

  async function openCertificate(
    certificate: Certificate,
    action: "preview" | "download"
  ) {
    setBusyId(certificate.id);
    setError("");
    setSuccess("");

    const previewWindow =
      action === "preview"
        ? window.open("about:blank", "_blank")
        : null;

    if (action === "preview" && !previewWindow) {
      setBusyId(null);
      setError(
        "Allow pop-ups in your browser to preview certificates."
      );
      return;
    }

    try {
      if (!certificate.certificate_url?.trim()) {
        throw new Error(
          "This certificate PDF is missing. Regenerate it first."
        );
      }

      const response = await fetch(
        `/api/admin/certificates?action=${action}&id=${encodeURIComponent(
          certificate.id
        )}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await parseApiResponse<
        ApiResponse<{ url: string }>
      >(response);

      if (!result.url) {
        throw new Error(
          "Certificate access link was not returned."
        );
      }

      if (action === "preview" && previewWindow) {
        previewWindow.location.href = result.url;
      } else {
        window.location.assign(result.url);
      }

      setSuccess(
        action === "preview"
          ? "Opening official certificate preview."
          : "Certificate download has started."
      );
    } catch (err) {
      previewWindow?.close();

      console.error("Certificate access error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to access certificate PDF."
      );
    } finally {
      setBusyId(null);
    }
  }

  // -----------------------------------------------
  // REGENERATE PDF
  // -----------------------------------------------

  async function regenerateCertificate(
    certificate: Certificate
  ) {
    const confirmed = window.confirm(
      `Regenerate the certificate for ${certificate.student_name}?\n\nThe existing certificate ID and verification token will be preserved.`
    );

    if (!confirmed) return;

    setBusyId(certificate.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/admin/certificates",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            action: "regenerate",
            certificateId: certificate.certificate_id,
          }),
        }
      );

      const result = await parseApiResponse<
        ApiResponse<{ certificate: Certificate }>
      >(response);

      setCertificates((previous) =>
        previous.map((item) =>
          item.id === certificate.id
            ? result.certificate
            : item
        )
      );

      setSuccess(
        `Latest certificate PDF generated for ${certificate.student_name}.`
      );
    } catch (err) {
      console.error("Regeneration error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to regenerate certificate."
      );
    } finally {
      setBusyId(null);
    }
  }

  // -----------------------------------------------
  // REVOKE OR REINSTATE
  // -----------------------------------------------

  async function changeStatus(
    certificate: Certificate,
    newStatus: "issued" | "revoked"
  ) {
    const confirmed = window.confirm(
      `Are you sure you want to ${
        newStatus === "revoked" ? "revoke" : "reinstate"
      } certificate ${certificate.certificate_id}?`
    );

    if (!confirmed) return;

    setBusyId(certificate.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/admin/certificates",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify({
            id: certificate.id,
            status: newStatus,
          }),
        }
      );

      const result = await parseApiResponse<
        ApiResponse<{ certificate: Certificate }>
      >(response);

      setCertificates((previous) =>
        previous.map((item) =>
          item.id === certificate.id
            ? result.certificate
            : item
        )
      );

      setSuccess(
        `Certificate status changed to ${newStatus}.`
      );
    } catch (err) {
      console.error("Certificate status error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update certificate status."
      );
    } finally {
      setBusyId(null);
    }
  }

  // -----------------------------------------------
  // PERMANENTLY DELETE CERTIFICATE
  // -----------------------------------------------

  async function deleteCertificate(
    certificate: Certificate
  ) {
    const confirmed = window.confirm(
      `PERMANENTLY DELETE CERTIFICATE?\n\nStudent: ${certificate.student_name}\nCertificate ID: ${certificate.certificate_id}\nStatus: ${certificate.status}\n\nThis will delete the certificate record and attempt to delete its stored PDF. This action cannot be undone.\n\nContinue?`
    );

    if (!confirmed) return;

    setBusyId(certificate.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/admin/certificates",
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            id: certificate.id,
          }),
        }
      );

      const result = await parseApiResponse<
        ApiResponse<{ deletedId: string }>
      >(response);

      setCertificates((previous) =>
        previous.filter(
          (item) => item.id !== certificate.id
        )
      );

      setSuccess(
        result.warning
          ? `Certificate ${certificate.certificate_id} was deleted from the database. Warning: ${result.warning}`
          : `Certificate ${certificate.certificate_id} and its stored PDF were deleted successfully.`
      );
    } catch (err) {
      console.error("Certificate deletion error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete certificate."
      );
    } finally {
      setBusyId(null);
    }
  }

  // -----------------------------------------------
  // PAGE DESIGN
  // -----------------------------------------------

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Certificate Management
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-gray-500">
            Issue, verify, regenerate and manage official
            student certificates with automatic eligibility checks.
          </p>
        </header>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="shrink-0" />
            <p className="break-words">{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle2 size={19} className="shrink-0" />
            <p className="break-words">{success}</p>
          </div>
        )}

        {/* STATISTICS */}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: "Total Certificates",
              value: certificates.length,
              icon: Award,
            },
            {
              label: "Issued",
              value: issued,
              icon: CheckCircle2,
            },
            {
              label: "Pending",
              value: pending,
              icon: Clock,
            },
            {
              label: "Revoked",
              value: revoked,
              icon: Ban,
            },
            {
              label: "Missing PDFs",
              value: missingPdf,
              icon: FileWarning,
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

        {/* STUDENT ELIGIBILITY OVERVIEW */}

        <section className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <GraduationCap
              className="mb-3 text-[#12B6AE]"
              size={27}
            />

            <p className="text-sm text-gray-500">
              Active Student Enrolments
            </p>

            <p className="mt-2 text-2xl font-extrabold text-[#082C8B]">
              {activeStudents}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <CreditCard
              className="mb-3 text-[#12B6AE]"
              size={27}
            />

            <p className="text-sm text-gray-500">
              Students With Confirmed Payment
            </p>

            <p className="mt-2 text-2xl font-extrabold text-[#082C8B]">
              {paidStudents}
            </p>
          </div>
        </section>

        {/* ACTIONS */}

        <section className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setShowForm(!showForm);
              setError("");
              setSuccess("");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 font-bold text-white transition hover:bg-[#12B6AE]"
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
            {showForm ? "Close Form" : "Issue New Certificate"}
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 font-bold text-[#082C8B] disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh Records
          </button>
        </section>

        {/* ISSUE FORM */}

        {showForm && (
          <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
                <Award className="text-[#12B6AE]" size={25} />
              </div>

              <div>
                <h2 className="text-xl font-bold text-[#082C8B]">
                  Issue Student Certificate
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Select a student. The system checks eligibility automatically.
                </p>
              </div>
            </div>

            <form
              onSubmit={createCertificate}
              className="space-y-5"
            >
              <div>
                <label className="mb-2 block text-sm font-bold text-gray-800">
                  Select Student *
                </label>

                <select
                  required
                  value={selectedStudentId}
                  onChange={(event) =>
                    setSelectedStudentId(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white p-3 text-black outline-none focus:border-[#12B6AE]"
                >
                  <option value="">Choose student</option>

                  {students.map((student) => (
                    <option
                      key={student.id}
                      value={student.id}
                    >
                      {student.full_name ||
                        student.email ||
                        student.id}
                      {student.programme
                        ? ` — ${student.programme}`
                        : ""}
                    </option>
                  ))}
                </select>

                {students.length === 0 && !loading && (
                  <p className="mt-2 text-sm text-amber-700">
                    No student profiles were found.
                  </p>
                )}
              </div>

              {selectedStudent && (
                <div className="rounded-xl border border-gray-200 bg-[#F7FAFC] p-5">
                  <h3 className="mb-4 font-bold text-[#082C8B]">
                    Student Eligibility Information
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold uppercase text-gray-400">
                        Student
                      </p>
                      <p className="mt-1 font-semibold text-gray-800">
                        {selectedStudent.full_name ||
                          selectedStudent.email ||
                          "Student"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase text-gray-400">
                        Programme
                      </p>
                      <p className="mt-1 font-semibold text-gray-800">
                        {selectedStudent.programme || "Not assigned"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase text-gray-400">
                        Enrolment
                      </p>
                      <span
                        className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${eligibilityStyle(
                          selectedStudent.enrollment_status
                        )}`}
                      >
                        {selectedStudent.enrollment_status || "Not set"}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase text-gray-400">
                        Payment
                      </p>
                      <span
                        className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${eligibilityStyle(
                          selectedStudent.payment_status
                        )}`}
                      >
                        {selectedStudent.payment_status || "Not set"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-gray-200 pt-4">
                    <div className="flex items-start gap-3">
                      <ShieldCheck
                        className="shrink-0 text-[#12B6AE]"
                        size={22}
                      />
                      <p className="text-sm leading-6 text-gray-600">
                        The server will independently verify the student's
                        payment, active enrolment and latest actual examination
                        result before issuing a certificate. The score and
                        pass mark cannot be manually overridden in this form.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-teal-100 bg-teal-50 p-4">
                <div className="flex items-start gap-3">
                  <FileCheck2
                    size={22}
                    className="shrink-0 text-[#12B6AE]"
                  />
                  <div>
                    <p className="font-bold text-[#082C8B]">
                      Automatic PDF generation
                    </p>
                    <p className="mt-1 text-sm leading-6 text-gray-600">
                      After eligibility is confirmed, MedCraft will generate
                      the official certificate using the approved template,
                      insert the student's details, add the QR verification
                      code and save the PDF in private Supabase Storage.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || loading || students.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-6 py-4 font-bold text-white transition hover:bg-[#0E9E97] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <RefreshCw
                      size={19}
                      className="animate-spin"
                    />
                    Checking Eligibility & Generating...
                  </>
                ) : (
                  <>
                    <Award size={19} />
                    Verify Eligibility & Issue Certificate
                  </>
                )}
              </button>
            </form>
          </section>
        )}

        {/* CERTIFICATE RECORDS */}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#082C8B]">
              Certificate Records
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Search and manage all officially issued certificates.
            </p>
          </div>

          {/* SEARCH */}

          <div className="mb-6 grid gap-3 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search
                className="absolute left-3 top-3.5 text-gray-400"
                size={18}
              />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search student, programme or certificate ID..."
                className="w-full rounded-xl border border-gray-300 p-3 pl-10 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className="rounded-xl border border-gray-300 bg-white p-3 text-black"
            >
              <option value="all">All Statuses</option>
              <option value="issued">Issued</option>
              <option value="pending">Pending</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>

          {/* RECORDS */}

          {loading ? (
            <div className="py-14 text-center">
              <RefreshCw
                className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                size={32}
              />
              <p className="text-sm text-gray-500">
                Loading certificate records...
              </p>
            </div>
          ) : filteredCertificates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center">
              <Award
                size={42}
                className="mx-auto mb-3 text-gray-400"
              />
              <p className="font-bold text-gray-700">
                No certificate records found.
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Try another search or issue a new certificate.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCertificates.map((certificate) => {
                const isIssued =
                  certificate.status?.toLowerCase() === "issued";

                const isRevoked =
                  certificate.status?.toLowerCase() === "revoked";

                const hasPdf =
                  Boolean(certificate.certificate_url?.trim());

                const busy = busyId === certificate.id;

                return (
                  <article
                    key={certificate.id}
                    className="rounded-xl border border-gray-200 p-5 transition hover:border-gray-300"
                  >
                    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                      {/* DETAILS */}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-lg font-bold text-[#082C8B]">
                            {certificate.student_name}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyle(
                              certificate.status
                            )}`}
                          >
                            {(certificate.status || "unknown").toUpperCase()}
                          </span>
                        </div>

                        <p className="mt-2 font-semibold text-gray-700">
                          {certificate.programme_name}
                        </p>

                        <p className="mt-2 break-all text-xs text-gray-500">
                          Certificate ID: {certificate.certificate_id}
                        </p>

                        <div className="mt-4 grid gap-3 text-sm text-gray-600 sm:grid-cols-2">
                          <p>
                            <span className="font-semibold text-gray-800">
                              Cohort:
                            </span>{" "}
                            {certificate.cohort_name || "Not specified"}
                          </p>

                          <p>
                            <span className="font-semibold text-gray-800">
                              Issue Date:
                            </span>{" "}
                            {formatDate(certificate.issue_date)}
                          </p>

                          <p>
                            <span className="font-semibold text-gray-800">
                              Examination Score:
                            </span>{" "}
                            {certificate.exam_score ?? "Not recorded"}
                            {certificate.exam_score !== null ? "%" : ""}
                          </p>

                          <p>
                            <span className="font-semibold text-gray-800">
                              Pass Mark:
                            </span>{" "}
                            {certificate.pass_mark ?? "Not recorded"}
                            {certificate.pass_mark !== null ? "%" : ""}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center gap-2 text-xs font-semibold">
                          {hasPdf ? (
                            <>
                              <CheckCircle2
                                size={15}
                                className="text-green-600"
                              />
                              <span className="text-green-700">
                                Official PDF available in secure storage
                              </span>
                            </>
                          ) : (
                            <>
                              <FileWarning
                                size={15}
                                className="text-amber-600"
                              />
                              <span className="text-amber-700">
                                PDF missing – regeneration required
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* ADMIN ACTIONS */}

                      <div className="flex w-full flex-col gap-2 lg:w-60">
                        <button
                          type="button"
                          onClick={() =>
                            void openCertificate(certificate, "preview")
                          }
                          disabled={busy || !isIssued || !hasPdf}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-bold text-[#082C8B] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Eye size={16} />
                          Preview PDF
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void openCertificate(certificate, "download")
                          }
                          disabled={busy || !isIssued || !hasPdf}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#082C8B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Download size={16} />
                          Download PDF
                        </button>

                        {isIssued && (
                          <button
                            type="button"
                            onClick={() =>
                              void regenerateCertificate(certificate)
                            }
                            disabled={busy}
                            className="inline-flex items-center justify-center gap-2 rounded-lg border border-teal-200 px-4 py-2.5 text-sm font-bold text-[#087E74] hover:bg-teal-50 disabled:opacity-50"
                          >
                            <RotateCcw size={16} />
                            Regenerate PDF
                          </button>
                        )}

                        {isIssued && (
                          <button
                            type="button"
                            onClick={() =>
                              void changeStatus(certificate, "revoked")
                            }
                            disabled={busy}
                            className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Ban size={16} />
                            Revoke Certificate
                          </button>
                        )}

                        {isRevoked && (
                          <button
                            type="button"
                            onClick={() =>
                              void changeStatus(certificate, "issued")
                            }
                            disabled={busy}
                            className="inline-flex items-center justify-center gap-2 rounded-lg border border-green-200 px-4 py-2.5 text-sm font-bold text-green-700 hover:bg-green-50 disabled:opacity-50"
                          >
                            <RotateCcw size={16} />
                            Reinstate Certificate
                          </button>
                        )}

                        {/* DELETE CERTIFICATE */}

                        <button
                          type="button"
                          onClick={() =>
                            void deleteCertificate(certificate)
                          }
                          disabled={busy}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                          Delete Certificate
                        </button>

                        {busy && (
                          <p className="text-center text-xs text-gray-500">
                            Processing certificate...
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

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
            Certificate Management System
          </p>
        </footer>
      </div>
    </main>
  );
}
