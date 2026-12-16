
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Users,
  UserCheck,
  Clock,
  CreditCard,
  Loader2,
  Download,
  Eye,
  X,
  GraduationCap,
  Mail,
  Phone,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  programme: string | null;
  cohort_id: string | null;
  cohort: string | null;
  payment_status: string;
  enrollment_status: string;
  created_at: string;
  paid_at: string | null;
  notes: string | null;
  source: string;
};

type Cohort = {
  id: string;
  name: string;
};

const PAGE_SIZE = 20;

const normalize = (value: unknown) =>
  String(value ?? "").trim().toLowerCase();

const formatDate = (value: string | null) => {
  if (!value) return "Not recorded";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

export default function StudentsPage() {
  const supabase = createClient();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [selectedStudent, setSelectedStudent] =
    useState<Student | null>(null);
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        registrationResult,
        cohortResult,
        transactionResult,
        profileResult,
        manualStudentResult,
      ] = await Promise.all([
        supabase
          .from("student_registrations")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase
          .from("cohorts")
          .select("id, name"),

        supabase
          .from("payment_transactions")
          .select("*")
          .order("created_at", { ascending: false }),

        supabase
          .from("profiles")
          .select("*")
          .eq("role", "student")
          .order("created_at", { ascending: false }),

        supabase
          .from("students")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      // Registration records are the primary source.
      if (registrationResult.error) {
        throw new Error(
          "Could not load registrations: " +
          registrationResult.error.message
        );
      }

      const cohortData = cohortResult.error
        ? []
        : cohortResult.data ?? [];

      const transactionData = transactionResult.error
        ? []
        : transactionResult.data ?? [];

      const profileData = profileResult.error
        ? []
        : profileResult.data ?? [];

      const manualData = manualStudentResult.error
        ? []
        : manualStudentResult.data ?? [];

      const cohortMap = new Map<string, string>();

      (cohortData as Cohort[]).forEach((cohort) => {
        cohortMap.set(cohort.id, cohort.name);
      });

      setCohorts(cohortData as Cohort[]);

      // Keep the latest transaction for each registration.
      const transactionMap = new Map<string, any>();

      transactionData.forEach((transaction: any) => {
        const registrationId = transaction.registration_id;

        if (
          registrationId &&
          !transactionMap.has(registrationId)
        ) {
          transactionMap.set(registrationId, transaction);
        }
      });

      const registrationStudents: Student[] = (
        registrationResult.data ?? []
      ).map((registration: any) => {
        const transaction = transactionMap.get(registration.id);

        const paid =
          normalize(transaction?.status) === "paid" ||
          Boolean(registration.paid_at);

        const paymentStatus = paid
          ? "paid"
          : normalize(transaction?.status) === "failed"
            ? "failed"
            : "pending";

        const rawStatus = normalize(registration.status);

        let enrollmentStatus = "pending";

        if (rawStatus === "completed") {
          enrollmentStatus = "completed";
        } else if (rawStatus === "suspended") {
          enrollmentStatus = "suspended";
        } else if (
          rawStatus === "invitation_sent" ||
          rawStatus === "active"
        ) {
          enrollmentStatus = "active";
        } else if (rawStatus === "activation_pending") {
          enrollmentStatus = "activation_pending";
        } else if (paid) {
          enrollmentStatus = "processing";
        } else if (rawStatus === "failed") {
          enrollmentStatus = "failed";
        }

        const cohortId = registration.cohort_id ?? null;

        return {
          id: String(registration.id),
          full_name: registration.full_name ?? null,
          email: registration.email ?? null,
          phone: registration.phone ?? null,
          programme:
            registration.programme_name ??
            registration.programme ??
            registration.course_name ??
            null,
          cohort_id: cohortId,
          cohort:
            cohortMap.get(cohortId) ??
            registration.cohort ??
            "Not assigned",
          payment_status: paymentStatus,
          enrollment_status: enrollmentStatus,
          created_at: registration.created_at,
          paid_at:
            transaction?.paid_at ??
            registration.paid_at ??
            null,
          notes: registration.last_error ?? null,
          source: "Registration",
        };
      });

      const profileStudents: Student[] = profileData.map(
        (profile: any) => ({
          id: String(profile.id),
          full_name: profile.full_name ?? null,
          email: profile.email ?? null,
          phone: profile.phone ?? null,
          programme:
            profile.programme ??
            profile.course_name ??
            null,
          cohort_id: profile.cohort_id ?? null,
          cohort:
            cohortMap.get(profile.cohort_id) ??
            profile.cohort ??
            "Not assigned",
          payment_status:
            normalize(profile.payment_status) || "pending",
          enrollment_status:
            normalize(profile.enrollment_status) || "pending",
          created_at: profile.created_at,
          paid_at: profile.paid_at ?? null,
          notes: profile.notes ?? null,
          source: "Profile",
        })
      );

      const manualStudents: Student[] = manualData.map(
        (student: any) => ({
          id: String(student.id),
          full_name: student.full_name ?? null,
          email: student.email ?? null,
          phone: student.phone ?? null,
          programme:
            student.programme ??
            student.course_name ??
            null,
          cohort_id: student.cohort_id ?? null,
          cohort:
            cohortMap.get(student.cohort_id) ??
            student.cohort ??
            "Not assigned",
          payment_status:
            normalize(student.payment_status) || "pending",
          enrollment_status:
            normalize(student.enrollment_status) || "pending",
          created_at: student.created_at,
          paid_at: student.paid_at ?? null,
          notes: student.notes ?? null,
          source: "Manual",
        })
      );

      // Combine records without showing the same email twice.
      const combined = [
        ...registrationStudents,
        ...profileStudents,
        ...manualStudents,
      ];

      const uniqueStudents = new Map<string, Student>();

      combined.forEach((student) => {
        const email = normalize(student.email);

        const key = email || student.id;

        const existing = uniqueStudents.get(key);

        if (!existing) {
          uniqueStudents.set(key, student);
          return;
        }

        // Prefer registration data because it contains
        // the original registration and payment information.
        const priority: Record<string, number> = {
          Registration: 3,
          Profile: 2,
          Manual: 1,
        };

        if (
          priority[student.source] >
          priority[existing.source]
        ) {
          uniqueStudents.set(key, {
            ...existing,
            ...student,
            full_name:
              student.full_name || existing.full_name,
            email: student.email || existing.email,
            phone: student.phone || existing.phone,
            programme:
              student.programme || existing.programme,
            cohort:
              student.cohort !== "Not assigned"
                ? student.cohort
                : existing.cohort,
            payment_status:
              student.payment_status === "paid" ||
              existing.payment_status !== "paid"
                ? student.payment_status
                : existing.payment_status,
            paid_at: student.paid_at || existing.paid_at,
          });
        }
      });

      const finalStudents = Array.from(
        uniqueStudents.values()
      ).sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      );

      setStudents(finalStudents);
    } catch (err: any) {
      console.error("MedCraft student loading error:", err);

      setError(
        err?.message ||
        "Unable to load registered students."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStudents = useMemo(() => {
    const term = normalize(search);

    return students.filter((student) => {
      const matchesSearch =
        !term ||
        normalize(student.full_name).includes(term) ||
        normalize(student.email).includes(term) ||
        normalize(student.phone).includes(term) ||
        normalize(student.programme).includes(term) ||
        normalize(student.cohort).includes(term);

      const matchesStatus =
        statusFilter === "all" ||
        student.enrollment_status === statusFilter;

      const matchesPayment =
        paymentFilter === "all" ||
        student.payment_status === paymentFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPayment
      );
    });
  }, [
    students,
    search,
    statusFilter,
    paymentFilter,
  ]);

  const stats = useMemo(
    () => ({
      total: students.length,
      active: students.filter(
        (s) => s.enrollment_status === "active"
      ).length,
      pending: students.filter(
        (s) =>
          s.enrollment_status === "pending" ||
          s.enrollment_status === "activation_pending" ||
          s.enrollment_status === "processing"
      ).length,
      paid: students.filter(
        (s) => s.payment_status === "paid"
      ).length,
    }),
    [students]
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, paymentFilter]);

  function exportCSV() {
    const headers = [
      "Full Name",
      "Email",
      "Phone",
      "Programme",
      "Cohort",
      "Enrollment Status",
      "Payment Status",
      "Registration Date",
      "Payment Date",
    ];

    const rows = filteredStudents.map((s) => [
      s.full_name || "",
      s.email || "",
      s.phone || "",
      s.programme || "",
      s.cohort || "",
      s.enrollment_status,
      s.payment_status,
      s.created_at,
      s.paid_at || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "medcraft-registered-students.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  function statusBadge(status: string) {
    const styles: Record<string, string> = {
      active: "bg-green-100 text-green-700",
      pending: "bg-amber-100 text-amber-700",
      processing: "bg-blue-100 text-blue-700",
      activation_pending: "bg-orange-100 text-orange-700",
      completed: "bg-indigo-100 text-indigo-700",
      suspended: "bg-red-100 text-red-700",
      failed: "bg-red-100 text-red-700",
    };

    return (
      <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          styles[status] ||
          "bg-slate-100 text-slate-600"
        }`}
      >
        {status.replace(/_/g, " ")}
      </span>
    );
  }

  function paymentBadge(status: string) {
    const styles: Record<string, string> = {
      paid: "bg-green-100 text-green-700",
      pending: "bg-amber-100 text-amber-700",
      failed: "bg-red-100 text-red-700",
      unpaid: "bg-slate-100 text-slate-600",
    };

    return (
      <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          styles[status] ||
          "bg-slate-100 text-slate-600"
        }`}
      >
        {status}
      </span>
    );
  }

  const statCards = [
    {
      title: "Total Students",
      value: stats.total,
      icon: Users,
      color: "text-blue-700 bg-blue-50",
    },
    {
      title: "Active Students",
      value: stats.active,
      icon: UserCheck,
      color: "text-green-700 bg-green-50",
    },
    {
      title: "Pending Enrolments",
      value: stats.pending,
      icon: Clock,
      color: "text-amber-700 bg-amber-50",
    },
    {
      title: "Paid Students",
      value: stats.paid,
      icon: CreditCard,
      color: "text-teal-700 bg-teal-50",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        {/* Navigation */}
        <div className="mb-7 flex items-center justify-between gap-3">
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B]"
          >
            <ArrowLeft size={18} />
            Back to Dashboard
          </Link>

          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold tracking-wider text-[#12B6AE]">
              MEDCRAFT ADMINISTRATION
            </p>

            <h1 className="text-3xl font-bold text-[#082C8B]">
              Registered Students
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              View and monitor all student registrations,
              enrolments and payments.
            </p>
          </div>

          <button
            onClick={exportCSV}
            disabled={!filteredStudents.length}
            className="inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <Download size={17} />
            Export CSV
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} className="shrink-0" />
            <div>
              <p className="font-semibold">
                Unable to load student records
              </p>
              <p className="mt-1">{error}</p>
              <button
                onClick={loadData}
                className="mt-2 font-bold underline"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {/* Statistics */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-xl border bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">
                      {item.title}
                    </p>
                    <h2 className="mt-2 text-3xl font-bold">
                      {loading ? "—" : item.value}
                    </h2>
                  </div>

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.color}`}
                  >
                    <Icon size={23} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Search and Filters */}
        <div className="mb-5 rounded-xl border bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative">
              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone or programme..."
                className="w-full rounded-lg border px-4 py-3 pl-10 text-sm text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border px-4 py-3 text-sm text-black outline-none focus:border-[#12B6AE]"
            >
              <option value="all">All Enrollment Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="activation_pending">Activation Pending</option>
              <option value="completed">Completed</option>
              <option value="suspended">Suspended</option>
              <option value="failed">Failed</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border px-4 py-3 text-sm text-black outline-none focus:border-[#12B6AE]"
            >
              <option value="all">All Payment Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>
        </div>

        {/* Student Table */}
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b p-5">
            <div>
              <h2 className="font-bold text-[#082C8B]">
                Student Records
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Showing {paginatedStudents.length} of{" "}
                {filteredStudents.length} matching students
                {" "}({students.length} total records)
              </p>
            </div>

            <GraduationCap
              className="text-[#12B6AE]"
              size={27}
            />
          </div>

          {loading ? (
            <div className="flex flex-col items-center py-16">
              <Loader2
                size={32}
                className="mb-3 animate-spin text-[#12B6AE]"
              />
              <p className="text-sm text-slate-500">
                Loading registered students...
              </p>
            </div>
          ) : paginatedStudents.length === 0 ? (
            <div className="py-16 text-center">
              <Users
                size={45}
                className="mx-auto mb-3 text-slate-300"
              />

              <h3 className="font-bold text-slate-700">
                No registered students found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Check your search filters or confirm that
                registrations exist in the database.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-4">Student</th>
                      <th className="px-5 py-4">Programme</th>
                      <th className="px-5 py-4">Cohort</th>
                      <th className="px-5 py-4">Enrollment</th>
                      <th className="px-5 py-4">Payment</th>
                      <th className="px-5 py-4">Registered</th>
                      <th className="px-5 py-4">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {paginatedStudents.map((student) => (
                      <tr
                        key={`${student.source}-${student.id}`}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold">
                            {student.full_name || "Unnamed Student"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {student.email || "No email"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          {student.programme || "Not assigned"}
                        </td>

                        <td className="px-5 py-4">
                          {student.cohort || "Not assigned"}
                        </td>

                        <td className="px-5 py-4">
                          {statusBadge(student.enrollment_status)}
                        </td>

                        <td className="px-5 py-4">
                          {paymentBadge(student.payment_status)}
                        </td>

                        <td className="px-5 py-4 text-slate-500">
                          {formatDate(student.created_at)}
                        </td>

                        <td className="px-5 py-4">
                          <button
                            onClick={() =>
                              setSelectedStudent(student)
                            }
                            className="rounded-lg border p-2 text-blue-700 transition hover:bg-blue-50"
                            title="View student"
                          >
                            <Eye size={17} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4">
                <p className="text-xs text-slate-500">
                  Page {currentPage} of {totalPages}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setPage((p) => Math.max(1, p - 1))
                    }
                    disabled={currentPage === 1}
                    className="rounded-lg border p-2 disabled:opacity-40"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <button
                    onClick={() =>
                      setPage((p) =>
                        Math.min(totalPages, p + 1)
                      )
                    }
                    disabled={currentPage === totalPages}
                    className="rounded-lg border p-2 disabled:opacity-40"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Student Profile */}
        {selectedStudent && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setSelectedStudent(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold tracking-wider text-[#12B6AE]">
                    MEDCRAFT STUDENT
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#082C8B]">
                    Student Profile
                  </h2>
                </div>

                <button
                  onClick={() => setSelectedStudent(null)}
                  className="rounded-lg p-2 hover:bg-slate-100"
                >
                  <X size={21} />
                </button>
              </div>

              <h3 className="text-xl font-bold">
                {selectedStudent.full_name || "Unnamed Student"}
              </h3>

              <div className="mt-2 space-y-2 text-sm text-slate-500">
                <p className="flex items-center gap-2">
                  <Mail size={15} />
                  {selectedStudent.email || "No email"}
                </p>

                <p className="flex items-center gap-2">
                  <Phone size={15} />
                  {selectedStudent.phone || "No phone number"}
                </p>
              </div>

              <div className="mt-7 space-y-4 text-sm">
                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Programme</span>
                  <strong className="text-right">
                    {selectedStudent.programme || "Not assigned"}
                  </strong>
                </div>

                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Cohort</span>
                  <strong className="text-right">
                    {selectedStudent.cohort}
                  </strong>
                </div>

                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Enrollment</span>
                  {statusBadge(selectedStudent.enrollment_status)}
                </div>

                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Payment</span>
                  {paymentBadge(selectedStudent.payment_status)}
                </div>

                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Registration Date</span>
                  <strong>
                    {formatDate(selectedStudent.created_at)}
                  </strong>
                </div>

                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Payment Date</span>
                  <strong>
                    {formatDate(selectedStudent.paid_at)}
                  </strong>
                </div>

                <div className="flex justify-between gap-3 border-b pb-3">
                  <span className="text-slate-500">Record Source</span>
                  <strong>{selectedStudent.source}</strong>
                </div>

                {selectedStudent.notes && (
                  <div className="rounded-lg bg-amber-50 p-3">
                    <p className="mb-1 font-semibold text-amber-800">
                      Registration Notes
                    </p>
                    <p className="text-amber-700">
                      {selectedStudent.notes}
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedStudent(null)}
                className="mt-7 w-full rounded-lg bg-[#082C8B] py-3 font-semibold text-white transition hover:bg-blue-900"
              >
                Close Profile
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
