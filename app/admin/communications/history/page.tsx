
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  Mail,
  History,
  Search,
  RefreshCw,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Users,
  Send,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";

type Campaign = {
  id: string;
  campaign_type: string;
  subject: string;
  audience_description: string | null;
  status: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  created_at: string;
  completed_at: string | null;
  created_by: string | null;
  message?: string;
};

type Recipient = {
  id: string;
  student_id: string | null;
  recipient_name: string;
  recipient_email: string | null;
  status: string;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
};

function formatDate(value: string | null) {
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

function statusClass(status: string) {
  switch (status?.toLowerCase()) {
    case "completed":
    case "sent":
      return "bg-green-100 text-green-700";

    case "partial":
      return "bg-amber-100 text-amber-700";

    case "failed":
      return "bg-red-100 text-red-700";

    case "sending":
    case "pending":
      return "bg-blue-100 text-blue-700";

    case "skipped":
      return "bg-gray-100 text-gray-600";

    default:
      return "bg-gray-100 text-gray-600";
  }
}

function campaignLabel(value: string) {
  const labels: Record<string, string> = {
    onboarding: "Student Onboarding",
    cohort_announcement: "Cohort Announcement",
    payment_reminder: "Payment Reminder",
  };

  return labels[value] || value.replaceAll("_", " ");
}

function deliveryIcon(status: string) {
  switch (status?.toLowerCase()) {
    case "sent":
      return CheckCircle2;

    case "failed":
      return XCircle;

    case "pending":
      return Clock;

    default:
      return AlertCircle;
  }
}

export default function CommunicationHistoryPage() {
  const router = useRouter();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaign, setSelectedCampaign] =
    useState<Campaign | null>(null);

  const [recipients, setRecipients] = useState<Recipient[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // ---------------------------------------------
  // LOAD CAMPAIGN HISTORY
  // ---------------------------------------------

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/communications/history",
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

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to load email history."
        );
      }

      setCampaigns(result.campaigns || []);

    } catch (err) {
      console.error("Email history loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load campaign history."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // ---------------------------------------------
  // LOAD INDIVIDUAL CAMPAIGN
  // ---------------------------------------------

  async function viewCampaign(campaign: Campaign) {
    setSelectedCampaign(campaign);
    setRecipients([]);
    setError("");
    setLoadingDetails(true);

    try {
      const response = await fetch(
        `/api/admin/communications/history?id=${encodeURIComponent(
          campaign.id
        )}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to retrieve campaign details."
        );
      }

      setSelectedCampaign(result.campaign);
      setRecipients(result.recipients || []);

    } catch (err) {
      console.error("Campaign detail error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve recipient details."
      );
    } finally {
      setLoadingDetails(false);
    }
  }

  // ---------------------------------------------
  // FILTER CAMPAIGNS
  // ---------------------------------------------

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((campaign) => {
      const query = search.toLowerCase().trim();

      const matchesSearch = [
        campaign.subject,
        campaign.audience_description || "",
        campaign.campaign_type,
      ].some((value) =>
        value.toLowerCase().includes(query)
      );

      const matchesStatus =
        statusFilter === "all" ||
        campaign.status.toLowerCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [campaigns, search, statusFilter]);

  // ---------------------------------------------
  // SUMMARY STATISTICS
  // ---------------------------------------------

  const totalSent = campaigns.reduce(
    (sum, campaign) => sum + Number(campaign.sent_count || 0),
    0
  );

  const totalFailed = campaigns.reduce(
    (sum, campaign) => sum + Number(campaign.failed_count || 0),
    0
  );

  const totalCampaigns = campaigns.length;

  // ---------------------------------------------
  // PAGE DESIGN
  // ---------------------------------------------

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-7xl">

        {/* NAVIGATION */}

        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/communications"
            className="inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
          >
            <ArrowLeft size={18} />
            Communications Centre
          </Link>

          <button
            type="button"
            onClick={() => void loadHistory()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-[#082C8B] disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh History
          </button>
        </div>

        {/* HEADER */}

        <header className="mb-8">
          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            Communication History
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
            Review previous campaigns, email delivery results,
            individual recipients and recorded delivery errors.
          </p>
        </header>

        {/* ERROR */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* SUMMARY */}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          {[
            {
              label: "Campaigns Recorded",
              value: totalCampaigns,
              icon: History,
            },
            {
              label: "Emails Successfully Sent",
              value: totalSent,
              icon: CheckCircle2,
            },
            {
              label: "Failed Deliveries",
              value: totalFailed,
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
                  size={28}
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

        {/* CAMPAIGN DETAIL VIEW */}

        {selectedCampaign && (
          <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#12B6AE]">
                  Campaign Details
                </p>

                <h2 className="mt-2 text-xl font-bold text-[#082C8B]">
                  {selectedCampaign.subject}
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  {campaignLabel(selectedCampaign.campaign_type)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedCampaign(null);
                  setRecipients([]);
                  setError("");
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Close Details
              </button>

            </div>

            {/* CAMPAIGN STATUS */}

            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

              {[
                {
                  label: "Selected",
                  value: selectedCampaign.recipient_count,
                },
                {
                  label: "Sent",
                  value: selectedCampaign.sent_count,
                },
                {
                  label: "Failed",
                  value: selectedCampaign.failed_count,
                },
                {
                  label: "Skipped",
                  value: selectedCampaign.skipped_count,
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

            <div className="mb-6 flex flex-wrap gap-3 text-xs text-gray-500">

              <span className="inline-flex items-center gap-2">
                <CalendarDays size={15} />
                Created: {formatDate(selectedCampaign.created_at)}
              </span>

              <span className="inline-flex items-center gap-2">
                <Clock size={15} />
                Finished: {formatDate(selectedCampaign.completed_at)}
              </span>

            </div>

            <div className="mb-6 flex flex-wrap items-center gap-3">

              <span className="text-sm font-semibold text-gray-600">
                Delivery Status:
              </span>

              <span
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${statusClass(
                  selectedCampaign.status
                )}`}
              >
                {selectedCampaign.status.toUpperCase()}
              </span>

            </div>

            {/* MESSAGE SENT */}

            {selectedCampaign.message && (
              <div className="mb-6 rounded-xl border border-gray-100 p-4">
                <p className="mb-2 text-xs font-bold uppercase text-gray-400">
                  Message Sent
                </p>

                <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-gray-700">
                  {selectedCampaign.message}
                </pre>
              </div>
            )}

            {/* RECIPIENT LIST */}

            <div className="border-t border-gray-100 pt-6">

              <h3 className="mb-4 text-lg font-bold text-[#082C8B]">
                Recipient Delivery Records
              </h3>

              {loadingDetails ? (
                <div className="py-10 text-center">
                  <RefreshCw
                    className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                    size={30}
                  />
                  Loading recipient history...
                </div>
              ) : recipients.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-500">
                  No individual recipient records are available.
                </p>
              ) : (
                <div className="space-y-3">

                  {recipients.map((recipient) => {
                    const Icon = deliveryIcon(recipient.status);

                    return (
                      <article
                        key={recipient.id}
                        className="rounded-xl border border-gray-200 p-4"
                      >

                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">

                          <div className="min-w-0">
                            <p className="font-bold text-gray-800">
                              {recipient.recipient_name}
                            </p>

                            <p className="mt-1 break-all text-sm text-gray-500">
                              {recipient.recipient_email || "No email address"}
                            </p>

                            {recipient.sent_at && (
                              <p className="mt-2 text-xs text-gray-400">
                                Sent: {formatDate(recipient.sent_at)}
                              </p>
                            )}
                          </div>

                          <span
                            className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${statusClass(
                              recipient.status
                            )}`}
                          >
                            <Icon size={14} />
                            {recipient.status.toUpperCase()}
                          </span>

                        </div>

                        {recipient.error_message && (
                          <div className="mt-3 rounded-lg border border-red-100 bg-red-50 p-3">
                            <p className="text-xs font-bold text-red-800">
                              Delivery Error
                            </p>

                            <p className="mt-1 break-words text-xs leading-5 text-red-700">
                              {recipient.error_message}
                            </p>
                          </div>
                        )}

                      </article>
                    );
                  })}

                </div>
              )}

            </div>

          </section>
        )}

        {/* HISTORY LIST */}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#082C8B]">
              Previous Campaigns
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              The latest 100 communication campaigns.
            </p>
          </div>

          {/* SEARCH AND FILTER */}

          <div className="mb-6 grid gap-3 md:grid-cols-3">

            <div className="relative md:col-span-2">

              <Search
                className="absolute left-3 top-3.5 text-gray-400"
                size={18}
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search subject, audience or campaign type..."
                className="w-full rounded-xl border border-gray-300 p-3 pl-10 text-black outline-none focus:border-[#12B6AE]"
              />

            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-gray-300 bg-white p-3 text-black"
            >
              <option value="all">All Delivery Statuses</option>
              <option value="completed">Completed</option>
              <option value="partial">Partial</option>
              <option value="failed">Failed</option>
              <option value="sending">Sending</option>
            </select>

          </div>

          {/* CAMPAIGNS */}

          {loading ? (
            <div className="py-14 text-center">
              <RefreshCw
                className="mx-auto mb-3 animate-spin text-[#12B6AE]"
                size={32}
              />
              Loading communication history...
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center">
              <Mail
                className="mx-auto mb-3 text-gray-400"
                size={40}
              />

              <p className="font-bold text-gray-700">
                No campaign history found.
              </p>

              <p className="mt-2 text-sm text-gray-500">
                Completed and attempted campaigns will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">

              {filteredCampaigns.map((campaign) => (
                <button
                  key={campaign.id}
                  type="button"
                  onClick={() => void viewCampaign(campaign)}
                  className={`w-full rounded-xl border p-5 text-left transition hover:border-[#12B6AE] hover:bg-[#F7FAFC] ${
                    selectedCampaign?.id === campaign.id
                      ? "border-[#12B6AE] bg-teal-50"
                      : "border-gray-200 bg-white"
                  }`}
                >

                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                    <div className="min-w-0 flex-1">

                      <div className="flex flex-wrap items-center gap-3">

                        <h3 className="font-bold text-[#082C8B]">
                          {campaign.subject}
                        </h3>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(
                            campaign.status
                          )}`}
                        >
                          {campaign.status.toUpperCase()}
                        </span>

                      </div>

                      <p className="mt-2 text-sm text-gray-600">
                        {campaignLabel(campaign.campaign_type)}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Audience: {campaign.audience_description || "Not specified"}
                      </p>

                      <p className="mt-2 text-xs text-gray-400">
                        {formatDate(campaign.created_at)}
                      </p>

                    </div>

                    <div className="flex items-center justify-between gap-5 sm:justify-end">

                      <div className="grid grid-cols-3 gap-4 text-center">

                        <div>
                          <p className="text-xs text-gray-400">Sent</p>
                          <p className="mt-1 font-extrabold text-green-700">
                            {campaign.sent_count}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-400">Failed</p>
                          <p className="mt-1 font-extrabold text-red-600">
                            {campaign.failed_count}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-400">Skipped</p>
                          <p className="mt-1 font-extrabold text-gray-600">
                            {campaign.skipped_count}
                          </p>
                        </div>

                      </div>

                      <ChevronRight
                        className="shrink-0 text-gray-400"
                        size={20}
                      />

                    </div>

                  </div>

                </button>
              ))}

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
            Communication History & Email Tracking
          </p>
        </footer>

      </div>
    </main>
  );
}
