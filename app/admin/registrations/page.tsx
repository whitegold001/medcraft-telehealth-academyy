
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
  Users,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Mail,
  CreditCard,
  AlertCircle,
  ShieldCheck,
  Send,
  CalendarDays,
  Phone,
  Copy,
  ExternalLink,
  GraduationCap,
  MessageCircle,
  Filter,
  UserCheck,
} from "lucide-react";

// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// ADMIN STUDENT REGISTRATION DASHBOARD
// =====================================================

// -----------------------------------------------------
// TYPES
// -----------------------------------------------------

type Payment = {
  id: string;
  reference: string;
  amount_kobo: number;
  currency: string;
  status: string;
  paid_at: string | null;
  created_at?: string;
};

type Registration = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  programme_name: string;
  cohort_id: string | null;
  cohort_name: string;
  amount_kobo: number;
  currency: string;
  status: string;
  paid_at: string | null;
  invitation_sent_at: string | null;
  activated_at: string | null;
  last_error: string | null;
  created_at: string;
  payments: Payment[];
};

type Statistics = {
  total: number;
  paid: number;
  awaitingInvitation: number;
  activated: number;
};

type DashboardResponse = {
  success: boolean;
  registrations?: Registration[];
  statistics?: Statistics;
  invitationSent?: boolean;
  paymentConfirmed?: boolean;
  message?: string;
  error?: string;
};

type FilterType =
  | "all"
  | "paid"
  | "unpaid"
  | "activation_pending"
  | "active";

// -----------------------------------------------------
// CONSTANTS
// -----------------------------------------------------

const emptyStatistics: Statistics = {
  total: 0,
  paid: 0,
  awaitingInvitation: 0,
  activated: 0,
};

// -----------------------------------------------------
// CURRENCY FORMATTER
// -----------------------------------------------------

function formatMoney(
  amountKobo: number,
  currency: string
): string {
  const validCurrency = currency || "NGN";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: validCurrency,
      maximumFractionDigits: 2,
    }).format(Number(amountKobo || 0) / 100);
  } catch {
    return `${validCurrency} ${(
      Number(amountKobo || 0) / 100
    ).toLocaleString("en-NG")}`;
  }
}

// -----------------------------------------------------
// DATE FORMATTER
// -----------------------------------------------------

function formatDate(
  value: string | null | undefined
): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// -----------------------------------------------------
// STATUS FORMATTER
// -----------------------------------------------------

function statusLabel(status: string): string {
  return String(status || "unknown")
    .replace(/_/g, " ")
    .toUpperCase();
}

function statusStyle(status: string): string {
  switch (String(status || "").toLowerCase()) {
    case "active":
    case "invitation_sent":
      return "bg-green-100 text-green-700";

    case "paid":
    case "processing":
    case "activation_pending":
      return "bg-amber-100 text-amber-700";

    case "failed":
      return "bg-red-100 text-red-700";

    case "pending_payment":
      return "bg-gray-100 text-gray-600";

    default:
      return "bg-gray-100 text-gray-600";
  }
}

// -----------------------------------------------------
// PHONE NUMBER NORMALIZATION
// -----------------------------------------------------

function getWhatsAppUrl(phone: string): string {
  let digits = String(phone || "").replace(/\D/g, "");

  // Convert a Nigerian local number to international format.
  if (digits.startsWith("0") && digits.length === 11) {
    digits = `234${digits.slice(1)}`;
  }

  return digits.length >= 10
    ? `https://wa.me/${digits}`
    : "";
}

// -----------------------------------------------------
// CHECK PAYMENT CONFIRMATION
// -----------------------------------------------------

function hasConfirmedPayment(
  registration: Registration
): boolean {
  return (registration.payments || []).some(
    (payment) =>
      String(payment.status).toLowerCase() === "paid"
  );
}

// -----------------------------------------------------
// API RESPONSE HELPER
// -----------------------------------------------------

async function readResponse(
  response: Response
): Promise<DashboardResponse> {
  const result = await response.json().catch(() => ({
    success: false,
    error: "The server returned an invalid response.",
  }));

  if (!response.ok || result.success === false || result.error) {
    throw new Error(
      result.error || "Unable to complete the request."
    );
  }

  return result as DashboardResponse;
}

// =====================================================
// MAIN PAGE
// =====================================================

export default function AdminRegistrationsPage() {
  // ---------------------------------------------------
  // STATE
  // ---------------------------------------------------

  const [registrations, setRegistrations] =
    useState<Registration[]>([]);

  const [statistics, setStatistics] =
    useState<Statistics>(emptyStatistics);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");

  const [filter, setFilter] =
    useState<FilterType>("all");

  const [resending, setResending] =
    useState<string | null>(null);

  const [copiedReference, setCopiedReference] =
    useState("");

  // ---------------------------------------------------
  // LOAD REGISTRATIONS
  // ---------------------------------------------------

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/registrations",
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (response.status === 401) {
        window.location.assign("/admin/login");
        return;
      }

      if (response.status === 403) {
        throw new Error(
          "Administrator access is required."
        );
      }

      const result = await readResponse(response);

      setRegistrations(result.registrations || []);

      setStatistics({
        ...emptyStatistics,
        ...(result.statistics || {}),
      });

    } catch (err) {
      console.error(
        "Admin registration loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load student registrations."
      );

    } finally {
      setLoading(false);
    }
  }, []);

  // ---------------------------------------------------
  // INITIAL LOAD
  // ---------------------------------------------------

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ---------------------------------------------------
  // SEARCH AND FILTER
  // ---------------------------------------------------

  const filteredRegistrations = useMemo(() => {
    const query = search.toLowerCase().trim();

    return registrations.filter((item) => {
      const paid = hasConfirmedPayment(item);

      const matchesFilter =
        filter === "all" ||
        (filter === "paid" && paid) ||
        (filter === "unpaid" && !paid) ||
        (filter === "activation_pending" &&
          paid &&
          ["paid", "processing", "activation_pending"]
            .includes(item.status)) ||
        (filter === "active" &&
          item.status === "active");

      if (!matchesFilter) return false;

      if (!query) return true;

      const searchValues = [
        item.full_name,
        item.email,
        item.phone,
        item.programme_name,
        item.cohort_name,
        item.status,
        ...item.payments.map(
          (payment) => payment.reference
        ),
      ];

      return searchValues.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );
    });
  }, [registrations, search, filter]);

  // ---------------------------------------------------
  // RESEND ACTIVATION INVITATION
  // ---------------------------------------------------

  async function resendInvitation(
    registration: Registration
  ) {
    setError("");
    setSuccess("");

    if (!hasConfirmedPayment(registration)) {
      setError(
        "Only students with confirmed payments can receive activation invitations."
      );
      return;
    }

    const confirmed = window.confirm(
      `Resend the account activation invitation to ${registration.email}?`
    );

    if (!confirmed) return;

    setResending(registration.id);

    try {
      const response = await fetch(
        "/api/admin/registrations",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            registrationId: registration.id,
          }),
        }
      );

      const result = await readResponse(response);

      if (!result.invitationSent) {
        throw new Error(
          result.message ||
          "The account invitation could not be confirmed."
        );
      }

      setSuccess(
        `Activation invitation successfully sent to ${registration.email}.`
      );

      await loadData();

    } catch (err) {
      console.error("Invitation resend error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to resend the account invitation."
      );

    } finally {
      setResending(null);
    }
  }

  // ---------------------------------------------------
  // COPY PAYMENT REFERENCE
  // ---------------------------------------------------

  async function copyReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);

      setCopiedReference(reference);

      window.setTimeout(() => {
        setCopiedReference((current) =>
          current === reference ? "" : current
        );
      }, 2000);

    } catch {
      setError(
        "Unable to copy the payment reference."
      );
    }
  }

  // ---------------------------------------------------
  // DASHBOARD
  // ---------------------------------------------------

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">

      <div className="mx-auto max-w-7xl">

        {/* NAVIGATION */}

        <Link
          href="/admin/dashboard"
          className="mb-7 inline-flex items-center gap-2 font-semibold text-[#082C8B] transition hover:text-[#12B6AE]"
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
            Student Registrations & Payments
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-7 text-gray-500">
            View every student registration, contact details,
            programme information, payment confirmation and
            account activation status.
          </p>

        </header>

        {/* ERROR */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

            <AlertCircle size={19} className="mt-0.5 shrink-0" />

            <p className="break-words">{error}</p>

          </div>
        )}

        {/* SUCCESS */}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">

            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />

            <p>{success}</p>

          </div>
        )}

        {/* STATISTICS */}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          {[
            {
              label: "Total Registrations",
              value: statistics.total,
              icon: Users,
              color: "text-[#12B6AE]",
            },
            {
              label: "Confirmed Payments",
              value: statistics.paid,
              icon: CreditCard,
              color: "text-green-600",
            },
            {
              label: "Awaiting Activation",
              value: statistics.awaitingInvitation,
              icon: Clock,
              color: "text-amber-600",
            },
            {
              label: "Active Accounts",
              value: statistics.activated,
              icon: UserCheck,
              color: "text-green-600",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <Icon
                  className={`mb-4 ${item.color}`}
                  size={29}
                />

                <p className="text-sm text-gray-500">
                  {item.label}
                </p>

                <p className="mt-2 text-3xl font-extrabold text-[#082C8B]">
                  {item.value.toLocaleString("en-NG")}
                </p>
              </div>
            );
          })}

        </section>

        {/* REGISTRATION RECORDS */}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

          {/* SECTION HEADER */}

          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">

            <div>
              <h2 className="text-xl font-bold text-[#082C8B]">
                All Student Records
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Search, monitor and manage registered students.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-[#082C8B] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />

              Refresh
            </button>

          </div>

          {/* SEARCH */}

          <div className="relative mb-4">

            <Search
              size={19}
              className="absolute left-3 top-3.5 text-gray-400"
            />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search name, email, phone, programme, cohort or payment reference..."
              className="w-full rounded-xl border border-gray-300 p-3 pl-10 text-black outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
            />

          </div>

          {/* FILTERS */}

          <div className="mb-6 flex flex-wrap items-center gap-2">

            <span className="mr-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400">
              <Filter size={15} />
              Filter:
            </span>

            {[
              { value: "all", label: "All Students" },
              { value: "paid", label: "Paid" },
              { value: "unpaid", label: "Unpaid" },
              {
                value: "activation_pending",
                label: "Awaiting Activation",
              },
              { value: "active", label: "Active" },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() =>
                  setFilter(item.value as FilterType)
                }
                className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                  filter === item.value
                    ? "bg-[#082C8B] text-white"
                    : "border border-gray-200 bg-white text-gray-600 hover:border-[#12B6AE]"
                }`}
              >
                {item.label}
              </button>
            ))}

          </div>

          {/* LOADING */}

          {loading ? (
            <div className="py-14 text-center">

              <RefreshCw
                size={32}
                className="mx-auto mb-4 animate-spin text-[#12B6AE]"
              />

              <p className="font-semibold text-gray-600">
                Loading student registrations...
              </p>

            </div>

          ) : filteredRegistrations.length === 0 ? (

            /* EMPTY STATE */

            <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center">

              <Users
                size={42}
                className="mx-auto mb-4 text-gray-400"
              />

              <h3 className="font-bold text-gray-800">
                No student records found
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                No registrations match your search or selected
                filter. New registrations will appear here.
              </p>

            </div>

          ) : (

            /* STUDENT RECORDS */

            <div className="space-y-5">

              {filteredRegistrations.map((item) => {

                const paid = hasConfirmedPayment(item);

                const latestPayment =
                  item.payments?.[0] || null;

                const paidPayment =
                  item.payments?.find(
                    (payment) =>
                      payment.status.toLowerCase() === "paid"
                  ) || null;

                const whatsappUrl =
                  getWhatsAppUrl(item.phone);

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-gray-200 p-5 transition hover:shadow-sm sm:p-6"
                  >

                    <div className="flex flex-col justify-between gap-5 lg:flex-row">

                      <div className="min-w-0 flex-1">

                        {/* NAME AND PAYMENT STATUS */}

                        <div className="flex flex-wrap items-center gap-3">

                          <h3 className="text-lg font-extrabold text-[#082C8B]">
                            {item.full_name}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              paid
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {paid
                              ? "PAYMENT CONFIRMED"
                              : "PAYMENT NOT CONFIRMED"}
                          </span>

                        </div>

                        {/* CONTACT INFORMATION */}

                        <div className="mt-4 grid gap-3 sm:grid-cols-2">

                          <div>
                            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-gray-400">
                              Email Address
                            </p>

                            <a
                              href={`mailto:${item.email}`}
                              className="flex items-center gap-2 break-all text-sm font-medium text-gray-700 hover:text-[#12B6AE]"
                            >
                              <Mail
                                size={16}
                                className="shrink-0 text-[#12B6AE]"
                              />
                              {item.email}
                            </a>
                          </div>

                          <div>
                            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-gray-400">
                              Phone Number
                            </p>

                            <div className="flex flex-wrap items-center gap-3">

                              <a
                                href={`tel:${item.phone}`}
                                className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-[#12B6AE]"
                              >
                                <Phone
                                  size={16}
                                  className="shrink-0 text-[#12B6AE]"
                                />
                                {item.phone || "Not provided"}
                              </a>

                              {whatsappUrl && (
                                <a
                                  href={whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-bold text-green-700 hover:bg-green-100"
                                >
                                  <MessageCircle size={15} />
                                  WhatsApp
                                  <ExternalLink size={12} />
                                </a>
                              )}

                            </div>
                          </div>

                        </div>

                        {/* PROGRAMME AND COHORT */}

                        <div className="mt-5 grid gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">

                          <div>
                            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400">
                              <GraduationCap size={15} />
                              Registered Programme
                            </p>

                            <p className="mt-2 font-bold text-[#082C8B]">
                              {item.programme_name || "Not available"}
                            </p>
                          </div>

                          <div>
                            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400">
                              <Users size={15} />
                              Cohort
                            </p>

                            <p className="mt-2 font-bold text-[#082C8B]">
                              {item.cohort_name || "Not assigned"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                              Registration Fee
                            </p>

                            <p className="mt-2 text-lg font-extrabold text-[#082C8B]">
                              {formatMoney(
                                item.amount_kobo,
                                item.currency
                              )}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                              Student Account Status
                            </p>

                            <span
                              className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusStyle(item.status)}`}
                            >
                              {statusLabel(item.status)}
                            </span>
                          </div>

                        </div>

                        {/* IMPORTANT DATES */}

                        <div className="mt-5 grid gap-4 sm:grid-cols-2">

                          <div>
                            <p className="flex items-center gap-2 text-xs font-semibold text-gray-400">
                              <CalendarDays size={14} />
                              Registration Date
                            </p>

                            <p className="mt-1 text-sm font-semibold text-gray-700">
                              {formatDate(item.created_at)}
                            </p>
                          </div>

                          <div>
                            <p className="flex items-center gap-2 text-xs font-semibold text-gray-400">
                              <CreditCard size={14} />
                              Payment Date
                            </p>

                            <p className="mt-1 text-sm font-semibold text-gray-700">
                              {formatDate(
                                paidPayment?.paid_at || item.paid_at
                              )}
                            </p>
                          </div>

                          <div>
                            <p className="flex items-center gap-2 text-xs font-semibold text-gray-400">
                              <Mail size={14} />
                              Activation Invitation Sent
                            </p>

                            <p className="mt-1 text-sm font-semibold text-gray-700">
                              {formatDate(item.invitation_sent_at)}
                            </p>
                          </div>

                          <div>
                            <p className="flex items-center gap-2 text-xs font-semibold text-gray-400">
                              <CheckCircle2 size={14} />
                              Account Activated
                            </p>

                            <p className="mt-1 text-sm font-semibold text-gray-700">
                              {formatDate(item.activated_at)}
                            </p>
                          </div>

                        </div>

                        {/* PAYMENT DETAILS */}

                        {latestPayment && (
                          <div className="mt-5 rounded-xl border border-gray-200 p-4">

                            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                              Latest Payment Transaction
                            </p>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">

                              <div className="min-w-0">

                                <p className="break-all text-sm font-semibold text-gray-800">
                                  {latestPayment.reference}
                                </p>

                                <p className="mt-1 text-sm text-gray-500">
                                  {formatMoney(
                                    latestPayment.amount_kobo,
                                    latestPayment.currency
                                  )}
                                </p>

                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  void copyReference(
                                    latestPayment.reference
                                  )
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-[#082C8B] hover:bg-gray-50"
                              >
                                <Copy size={14} />

                                {copiedReference === latestPayment.reference
                                  ? "Copied"
                                  : "Copy Reference"}
                              </button>

                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">

                              <span
                                className={`rounded-full px-3 py-1 font-bold ${
                                  latestPayment.status === "paid"
                                    ? "bg-green-100 text-green-700"
                                    : latestPayment.status === "failed"
                                      ? "bg-red-100 text-red-700"
                                      : "bg-amber-100 text-amber-700"
                                }`}
                              >
                                {statusLabel(latestPayment.status)}
                              </span>

                              <span className="text-gray-500">
                                Transaction Date:{" "}
                                {formatDate(latestPayment.created_at)}
                              </span>

                            </div>

                          </div>
                        )}

                        {!latestPayment && (
                          <div className="mt-5 rounded-xl border border-dashed border-gray-300 p-4 text-sm text-gray-500">
                            No payment transaction has been recorded yet.
                          </div>
                        )}

                        {/* PROCESSING ERROR */}

                        {item.last_error && (
                          <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">

                            <AlertCircle
                              size={18}
                              className="mt-0.5 shrink-0 text-red-600"
                            />

                            <div>
                              <p className="text-xs font-bold uppercase text-red-700">
                                Account Processing Notice
                              </p>

                              <p className="mt-1 break-words text-sm leading-6 text-red-700">
                                {item.last_error}
                              </p>
                            </div>

                          </div>
                        )}

                      </div>

                      {/* RIGHT SIDE ACTIONS */}

                      <div className="flex shrink-0 flex-col gap-3 lg:w-52">

                        <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">

                          <p className="text-xs font-bold uppercase text-gray-400">
                            Payment
                          </p>

                          <p className={`mt-2 text-sm font-extrabold ${
                            paid ? "text-green-700" : "text-gray-600"
                          }`}>
                            {paid ? "Successfully Paid" : "Awaiting Payment"}
                          </p>

                          <p className="mt-3 text-xs font-bold uppercase text-gray-400">
                            Account
                          </p>

                          <p className="mt-2 text-sm font-bold text-[#082C8B]">
                            {statusLabel(item.status)}
                          </p>

                        </div>

                        {paid && item.status !== "active" && (
                          <button
                            type="button"
                            onClick={() =>
                              void resendInvitation(item)
                            }
                            disabled={resending === item.id}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-50"
                          >

                            {resending === item.id ? (
                              <>
                                <RefreshCw
                                  size={17}
                                  className="animate-spin"
                                />
                                Sending...
                              </>
                            ) : (
                              <>
                                <Send size={17} />
                                Resend Activation Link
                              </>
                            )}

                          </button>
                        )}

                        {item.status === "active" && (
                          <div className="rounded-xl bg-green-50 p-4 text-center">

                            <CheckCircle2
                              size={25}
                              className="mx-auto mb-2 text-green-600"
                            />

                            <p className="text-sm font-bold text-green-800">
                              Account Activated
                            </p>

                          </div>
                        )}

                        {item.status === "invitation_sent" && (
                          <div className="rounded-xl bg-blue-50 p-4 text-center">

                            <Mail
                              size={23}
                              className="mx-auto mb-2 text-[#082C8B]"
                            />

                            <p className="text-sm font-bold text-[#082C8B]">
                              Invitation Sent
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              Waiting for password creation.
                            </p>

                          </div>
                        )}

                        {item.status === "pending_payment" && !paid && (
                          <div className="rounded-xl bg-gray-50 p-4 text-center">

                            <Clock
                              size={23}
                              className="mx-auto mb-2 text-gray-500"
                            />

                            <p className="text-sm font-bold text-gray-700">
                              Awaiting Payment
                            </p>

                          </div>
                        )}

                        {paid && item.status === "activation_pending" && (
                          <div className="rounded-xl bg-amber-50 p-4 text-center">

                            <AlertCircle
                              size={23}
                              className="mx-auto mb-2 text-amber-600"
                            />

                            <p className="text-sm font-bold text-amber-800">
                              Payment Confirmed
                            </p>

                            <p className="mt-1 text-xs text-amber-700">
                              Account activation requires attention.
                            </p>

                          </div>
                        )}

                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-bold text-green-700 hover:bg-green-100"
                          >
                            <MessageCircle size={17} />
                            Contact Student
                          </a>
                        )}

                      </div>

                    </div>

                  </article>
                );
              })}

            </div>

          )}

          {/* RECORD COUNT */}

          {!loading && (
            <div className="mt-6 border-t border-gray-100 pt-5 text-xs text-gray-500">
              Showing {filteredRegistrations.length.toLocaleString("en-NG")} of{" "}
              {registrations.length.toLocaleString("en-NG")} registrations.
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
            Student Admissions & Payment Management
          </p>

          <p className="mt-2 text-xs text-gray-400">
            Bridging Skills to Virtual Healthcare
          </p>

        </footer>

      </div>

    </main>
  );
}
