
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  AlertCircle,
  CheckCircle2,
  Share2,
  ShieldCheck,
  RefreshCw,
  Download,
  ExternalLink,
  Copy,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";



type Certificate = {
  id: string;
  student_id: string;
  student_name: string;
  programme_name: string;
  cohort_name: string | null;
  certificate_id: string;
  verification_token: string | null;
  issue_date: string | null;
  exam_score: number | null;
  pass_mark: number | null;
  certificate_url: string | null;
  status: string;
};

export default function StudentCertificatesPage() {
  const supabase = createClient();

  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

 
const loadCertificates = useCallback(async () => {
  setLoading(true);
  setError("");

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      window.location.replace("/student/login");
      return;
    }

    // Resolve the actual student record.
    const db = supabase as any;

    const { data: studentRecord, error: studentError } =
      await db
        .from("students")
        .select("id, auth_user_id, user_id, email")
        .or(
          `id.eq.${user.id},auth_user_id.eq.${user.id},user_id.eq.${user.id}`
        )
        .limit(1)
        .maybeSingle();

    if (studentError) {
      throw studentError;
    }

    // Search using both possible student identifiers.
    const studentIds = [
      user.id,
      studentRecord?.id,
    ].filter(
      (id, index, array): id is string =>
        Boolean(id) && array.indexOf(id) === index
    );

    const { data, error: certificateError } =
      await db
        .from("certificates")
        .select(`
          id,
          student_id,
          student_name,
          programme_name,
          cohort_name,
          certificate_id,
          verification_token,
          issue_date,
          exam_score,
          pass_mark,
          certificate_url,
          status,
          created_at
        `)
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });

    if (certificateError) {
      throw certificateError;
    }

    setCertificates((data || []) as Certificate[]);

  } catch (err) {
    console.error("Certificate loading error:", err);

    setError(
      err instanceof Error
        ? err.message
        : "Unable to load your certificates."
    );
  } finally {
    setLoading(false);
  }
}, [supabase]);

  useEffect(() => {
    void loadCertificates();
  }, [loadCertificates]);

  function getVerificationUrl(certificate: Certificate) {
    return (
      `${window.location.origin}/verify-certificate/` +
      encodeURIComponent(certificate.verification_token || "")
    );
  }

  async function copyVerificationLink(certificate: Certificate) {
    setCopied(null);
    setShareMessage("");
    setError("");

    try {
      await navigator.clipboard.writeText(
        getVerificationUrl(certificate)
      );

      setCopied(certificate.id);
      setShareMessage("Your public certificate verification link has been copied.");

      window.setTimeout(() => {
        setCopied((current) =>
          current === certificate.id ? null : current
        );
      }, 3000);
    } catch (err) {
      console.error("Copy link error:", err);
      setError("Unable to copy the verification link.");
    }
  }

  function shareOnLinkedIn(certificate: Certificate) {
    if (certificate.status?.toLowerCase() !== "issued") {
      setError("Only issued certificates can be shared.");
      return;
    }

    const url =
      "https://www.linkedin.com/sharing/share-offsite/?url=" +
      encodeURIComponent(getVerificationUrl(certificate));

    window.open(url, "_blank", "noopener,noreferrer");

    setShareMessage(
      "LinkedIn sharing opened. Add your achievement message before publishing."
    );
  }

  async function shareCertificate(certificate: Certificate) {
    setSharing(certificate.id);
    setError("");
    setShareMessage("");

    const verificationUrl = getVerificationUrl(certificate);

    const title = `Verified ${certificate.programme_name} Certificate`;

    const text =
      `I'm pleased to share my certificate from MedCraft Telehealth Academy. ` +
      `Programme: ${certificate.programme_name}. ` +
      `Certificate Reference: ${certificate.certificate_id}.`;

    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text,
          url: verificationUrl,
        });

        setShareMessage("Certificate sharing completed.");
      } else {
        await navigator.clipboard.writeText(
          `${text} Verify my credential: ${verificationUrl}`
        );

        setShareMessage("Your sharing message and verification link have been copied.");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error("Certificate sharing error:", err);
        setError("Unable to open the sharing menu.");
      }
    } finally {
      setSharing(null);
    }
  }

  async function downloadCertificate(certificate: Certificate) {
    setDownloading(certificate.id);
    setError("");
    setSuccess("");

    try {
      if (certificate.status?.toLowerCase() !== "issued") {
        throw new Error("This certificate is not available for download.");
      }

      let currentCertificateUrl = certificate.certificate_url;

      if (!currentCertificateUrl?.trim()) {
        const repairResponse = await fetch(
          "/api/certificates/repair",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "same-origin",
            cache: "no-store",
            body: JSON.stringify({
              certificateId: certificate.certificate_id,
            }),
          }
        );

        const repairResult = await repairResponse.json();

        if (
          !repairResponse.ok ||
          !repairResult.success
        ) {
          throw new Error(
            repairResult.error ||
              "Unable to generate your certificate PDF."
          );
        }

        currentCertificateUrl =
          repairResult.certificate?.certificate_url ||
          repairResult.certificate_url;

        if (!currentCertificateUrl) {
          throw new Error("Generated certificate path was not returned.");
        }

        setCertificates((previous) =>
          previous.map((item) =>
            item.id === certificate.id
              ? {
                  ...item,
                  certificate_url: currentCertificateUrl,
                }
              : item
          )
        );
      }

      const response = await fetch(
        `/api/certificates/download?id=${encodeURIComponent(
          certificate.id
        )}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (
        !response.ok ||
        !result.success ||
        !result.downloadUrl
      ) {
        throw new Error(
          result.error || "Unable to retrieve certificate PDF."
        );
      }

      window.location.assign(result.downloadUrl);

      setSuccess(
        `Certificate ${certificate.certificate_id} is ready for download.`
      );
    } catch (err) {
      console.error("Certificate download error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to download certificate."
      );
    } finally {
      setDownloading(null);
    }
  }

  function formatDate(date: string | null) {
    if (!date) return "Not specified";

    const parsedDate = new Date(`${date.slice(0, 10)}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not specified";
    }

    return parsedDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/student/dashboard"
          className="mb-7 inline-flex items-center gap-2 font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          <ArrowLeft size={18} />
          Student Dashboard
        </Link>

        <header className="mb-8 rounded-2xl bg-[#082C8B] p-7 text-white shadow-sm">
          <Award className="mb-4 text-[#12B6AE]" size={40} />

          <h1 className="text-3xl font-extrabold">
            My Certificates
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-blue-100">
            Access, download and share your official MedCraft
            Telehealth Academy credentials with employers,
            recruiters and professional networks.
          </p>
        </header>

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={19} />
            <p>{success}</p>
          </div>
        )}

        {shareMessage && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
            <Share2 size={19} />
            <p>{shareMessage}</p>
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} />
            <p>{error}</p>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#082C8B]">
              Certificate Records
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Your officially issued academic credentials.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/verify-certificate"
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-[#082C8B]"
            >
              <ShieldCheck size={16} />
              Verify Certificate
            </Link>

            <button
              type="button"
              onClick={() => void loadCertificates()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-[#082C8B] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border bg-white p-12 text-center">
            <RefreshCw
              className="mx-auto mb-4 animate-spin text-[#12B6AE]"
              size={32}
            />
            <p className="font-medium text-gray-600">
              Loading your certificates...
            </p>
          </div>
        ) : certificates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
            <Award
              className="mx-auto mb-4 text-gray-400"
              size={48}
            />
            <h3 className="text-lg font-bold text-gray-800">
              No certificates available yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
              Your official certificates will appear here after
              MedCraft Telehealth Academy has issued them.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {certificates.map((certificate) => {
              const issued =
                certificate.status?.toLowerCase() === "issued";

              const isDownloading = downloading === certificate.id;
              const isSharing = sharing === certificate.id;
              const isCopied = copied === certificate.id;

              return (
                <article
                  key={certificate.id}
                  className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                >
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
                      <Award className="text-[#12B6AE]" size={30} />
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        issued
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {(certificate.status || "unknown").toUpperCase()}
                    </span>
                  </div>

                  <h3 className="text-lg font-extrabold text-[#082C8B]">
                    {certificate.programme_name}
                  </h3>

                  <p className="mt-2 font-semibold text-gray-800">
                    {certificate.student_name}
                  </p>

                  <div className="mt-5 space-y-3 border-t border-gray-100 pt-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Certificate ID</span>
                      <span className="break-all text-right font-semibold">
                        {certificate.certificate_id}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Cohort</span>
                      <span className="text-right font-medium">
                        {certificate.cohort_name || "Not specified"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Issue Date</span>
                      <span className="text-right font-medium">
                        {formatDate(certificate.issue_date)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">
                        Examination Score
                      </span>
                      <span className="font-semibold">
                        {certificate.exam_score ?? "N/A"}
                        {certificate.exam_score !== null ? "%" : ""}
                      </span>
                    </div>
                  </div>

                  {issued && (
                    <div className="mt-6">
                      <button
                        type="button"
                        onClick={() => void downloadCertificate(certificate)}
                        disabled={isDownloading}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isDownloading ? (
                          <>
                            <RefreshCw size={17} className="animate-spin" />
                            Preparing PDF...
                          </>
                        ) : (
                          <>
                            <Download size={17} />
                            Download Official Certificate
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {issued && certificate.verification_token && (
                    <div className="mt-5 border-t border-gray-100 pt-5">
                      <h4 className="font-bold text-[#082C8B]">
                        Share Your Achievement
                      </h4>

                      <p className="mt-1 mb-3 text-xs leading-5 text-gray-500">
                        Share your verified MedCraft credential with employers and recruiters.
                      </p>

                      <button
                        type="button"
                        onClick={() => shareOnLinkedIn(certificate)}
                        className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A66C2] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#084F96]"
                      >
                        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-white text-sm font-black text-[#0A66C2]">
                          in
                        </span>
                        Share on LinkedIn
                        <ExternalLink size={14} />
                      </button>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => void copyVerificationLink(certificate)}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-xs font-bold text-[#082C8B] transition hover:bg-blue-50"
                        >
                          <Copy size={16} />
                          {isCopied ? "Link Copied!" : "Copy Link"}
                        </button>

                        <button
                          type="button"
                          onClick={() => void shareCertificate(certificate)}
                          disabled={isSharing}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-xs font-bold text-[#082C8B] transition hover:bg-teal-50 disabled:opacity-50"
                        >
                          {isSharing ? (
                            <RefreshCw size={16} className="animate-spin" />
                          ) : (
                            <Share2 size={16} />
                          )}
                          Share
                        </button>
                      </div>

                      <p className="mt-3 text-center text-xs text-gray-400">
                        Anyone with your verification link can check your certificate's authenticity.
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <footer className="mt-12 border-t border-gray-200 py-7 text-center">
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
            Student Digital Certification Centre
          </p>
        </footer>
      </div>
    </main>
  );
}
