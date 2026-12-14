
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  UserCheck,
  Save,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status: string | null;
  created_at: string | null;
};

type Cohort = {
  id: string;
  name: string;
};

export default function EnrolmentsPage() {
  const supabase = createClient();

  const [students, setStudents] = useState<Student[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  async function loadData() {
    setLoading(true);
    setMessage("");

    const [studentResult, cohortResult] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, phone, role, programme, cohort_id, payment_status, enrollment_status, created_at"
        )
        .eq("role", "student")
        .order("created_at", { ascending: false }),

      supabase
        .from("cohorts")
        .select("id, name")
        .order("name"),
    ]);

    if (studentResult.error) {
      setMessage(
        "Unable to load students: " + studentResult.error.message
      );
    } else {
      setStudents(studentResult.data || []);
    }

    if (cohortResult.error) {
      setMessage(
        "Unable to load cohorts: " + cohortResult.error.message
      );
    } else {
      setCohorts(cohortResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function updateStudent(
    studentId: string,
    updates: Partial<Student>
  ) {
    setSavingId(studentId);
    setMessage("");

    const { error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", studentId)
      .eq("role", "student");

    if (error) {
      setMessage("Update failed: " + error.message);
    } else {
      setStudents((previous) =>
        previous.map((student) =>
          student.id === studentId
            ? { ...student, ...updates }
            : student
        )
      );

      setMessage("Student record updated successfully.");
    }

    setSavingId(null);
  }

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const query = search.toLowerCase();

      const matchesSearch =
        (student.full_name || "").toLowerCase().includes(query) ||
        (student.email || "").toLowerCase().includes(query) ||
        (student.phone || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        (student.enrollment_status || "Pending").toLowerCase() ===
          statusFilter.toLowerCase();

      const matchesPayment =
        paymentFilter === "all" ||
        (student.payment_status || "Pending").toLowerCase() ===
          paymentFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesPayment;
    });
  }, [students, search, statusFilter, paymentFilter]);

  const activeCount = students.filter(
    (s) => s.enrollment_status?.toLowerCase() === "active"
  ).length;

  const pendingCount = students.filter(
    (s) => !s.enrollment_status ||
      s.enrollment_status.toLowerCase() === "pending"
  ).length;

  const paidCount = students.filter(
    (s) => s.payment_status?.toLowerCase() === "paid"
  ).length;

  function cohortName(id: string | null) {
    return cohorts.find((c) => c.id === id)?.name || "Not assigned";
  }

  function statusColor(status: string | null) {
    switch ((status || "pending").toLowerCase()) {
      case "active":
      case "approved":
      case "paid":
        return "bg-green-100 text-green-800";
      case "rejected":
      case "inactive":
      case "unpaid":
        return "bg-red-100 text-red-800";
      default:
        return "bg-amber-100 text-amber-800";
    }
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Admin Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Student Enrolment Management
          </h1>

          <p className="mt-2 text-gray-600">
            Manage student registration, programme allocation,
            payment and enrolment approval.
          </p>
        </header>

        {message && (
          <div className="mb-5 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-800">
            {message}
          </div>
        )}

        {/* SUMMARY */}

        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          <Summary
            title="Total Students"
            value={students.length}
            icon={<Users size={23} />}
          />

          <Summary
            title="Active Students"
            value={activeCount}
            icon={<UserCheck size={23} />}
          />

          <Summary
            title="Pending Enrolments"
            value={pendingCount}
            icon={<Clock size={23} />}
          />

          <Summary
            title="Paid Students"
            value={paidCount}
            icon={<CheckCircle size={23} />}
          />

        </div>

        {/* SEARCH AND FILTERS */}

        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

            <h2 className="text-lg font-bold text-[#082C8B]">
              Registered Students
            </h2>

            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

          </div>

          <div className="grid gap-4 md:grid-cols-3">

            <div className="relative">
              <Search
                className="absolute left-3 top-3 text-gray-400"
                size={18}
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email or phone"
                className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-3 text-black outline-none focus:border-[#12B6AE]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white p-3 text-black"
            >
              <option value="all">All enrolment statuses</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="rejected">Rejected</option>
              <option value="inactive">Inactive</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white p-3 text-black"
            >
              <option value="all">All payment statuses</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="partially paid">Partially Paid</option>
            </select>

          </div>

        </section>

        {/* STUDENT RECORDS */}

        {loading ? (
          <div className="rounded-xl bg-white p-12 text-center text-gray-500">
            Loading student records...
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
            <Users className="mx-auto mb-3 text-gray-400" size={40} />
            <h3 className="font-bold text-gray-800">
              No students found
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Student records will appear here when available.
            </p>
          </div>
        ) : (
          <div className="space-y-5">

            {filteredStudents.map((student) => (

              <article
                key={student.id}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >

                <div className="flex flex-col justify-between gap-4 lg:flex-row">

                  <div className="min-w-0 flex-1">

                    <h3 className="text-lg font-bold text-[#082C8B]">
                      {student.full_name || "Name not provided"}
                    </h3>

                    <p className="mt-1 break-all text-sm text-gray-600">
                      {student.email || "No email"}
                    </p>

                    <p className="mt-1 text-sm text-gray-600">
                      {student.phone || "No phone number"}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">

                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(student.enrollment_status)}`}>
                        Enrolment: {student.enrollment_status || "Pending"}
                      </span>

                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(student.payment_status)}`}>
                        Payment: {student.payment_status || "Pending"}
                      </span>

                    </div>

                  </div>

                  <div className="flex flex-wrap items-center gap-2">

                    <button
                      disabled={savingId === student.id}
                      onClick={() =>
                        updateStudent(student.id, {
                          enrollment_status: "Active",
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <CheckCircle size={16} />
                      Approve
                    </button>

                    <button
                      disabled={savingId === student.id}
                      onClick={() => {
                        if (window.confirm("Reject this student enrolment?")) {
                          updateStudent(student.id, {
                            enrollment_status: "Rejected",
                          });
                        }
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <XCircle size={16} />
                      Reject
                    </button>

                  </div>

                </div>

                <div className="my-5 border-t border-gray-100" />

                {/* EDIT STUDENT INFORMATION */}

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Training Programme
                    </label>

                    <input
                      value={student.programme || ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        setStudents((prev) =>
                          prev.map((s) =>
                            s.id === student.id
                              ? { ...s, programme: value }
                              : s
                          )
                        );
                      }}
                      onBlur={(e) =>
                        updateStudent(student.id, {
                          programme: e.target.value.trim() || null,
                        })
                      }
                      placeholder="Enter programme name"
                      className="w-full rounded-lg border border-gray-300 p-3 text-black"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Assign Cohort
                    </label>

                    <select
                      value={student.cohort_id || ""}
                      onChange={(e) =>
                        updateStudent(student.id, {
                          cohort_id: e.target.value || null,
                        })
                      }
                      disabled={savingId === student.id}
                      className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                    >
                      <option value="">Not assigned</option>

                      {cohorts.map((cohort) => (
                        <option key={cohort.id} value={cohort.id}>
                          {cohort.name}
                        </option>
                      ))}
                    </select>

                    <p className="mt-1 text-xs text-gray-500">
                      Current: {cohortName(student.cohort_id)}
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Payment Status
                    </label>

                    <select
                      value={student.payment_status || "Pending"}
                      onChange={(e) =>
                        updateStudent(student.id, {
                          payment_status: e.target.value,
                        })
                      }
                      disabled={savingId === student.id}
                      className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Unpaid">Unpaid</option>
                      <option value="Partially Paid">Partially Paid</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Enrolment Status
                    </label>

                    <select
                      value={student.enrollment_status || "Pending"}
                      onChange={(e) =>
                        updateStudent(student.id, {
                          enrollment_status: e.target.value,
                        })
                      }
                      disabled={savingId === student.id}
                      className="w-full rounded-lg border border-gray-300 bg-white p-3 text-black"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Active">Active</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Registration Date
                    </label>

                    <input
                      readOnly
                      value={
                        student.created_at
                          ? new Date(student.created_at).toLocaleDateString()
                          : "Not available"
                      }
                      className="w-full rounded-lg border border-gray-200 bg-gray-50 p-3 text-gray-600"
                    />
                  </div>

                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

                  <span className="text-xs text-gray-400">
                    Student ID: {student.id}
                  </span>

                  {savingId === student.id && (
                    <span className="text-sm font-semibold text-teal-700">
                      Saving...
                    </span>
                  )}

                </div>

              </article>

            ))}

          </div>
        )}

        <footer className="mt-10 border-t border-gray-200 pt-5 text-center text-sm text-gray-500">
          MedCraft Telehealth Academy · Student Enrolment Management
        </footer>

      </div>
    </main>
  );
}

function Summary({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-500">{title}</p>
        <span className="text-[#12B6AE]">{icon}</span>
      </div>
      <p className="text-3xl font-bold text-[#082C8B]">{value}</p>
    </div>
  );
}
