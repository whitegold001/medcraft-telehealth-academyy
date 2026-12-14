
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Award,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Search,
  Loader2,
  CalendarDays,
  GraduationCap,
  Download,
  AlertCircle,
} from "lucide-react";

type Certificate = {
  student_name: string;
  programme_name: string;
  cohort_name: string | null;
  certificate_id: string;
  issue_date: string | null;
  exam_score: number | null;
  status: string;
};

type VerificationResponse = {
  success: boolean;
  verified: boolean;
  message?: string;
  error?: string;
  certificate: Certificate | null;
  certificateDownloadUrl?: string | null;
};

type Props = {
  token: string;
};

function formatDate(value: string | null) {
  if (!value) return "Not available";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function CertificateVerificationClient({
  token,
}: Props) {
  const [certificate, setCertificate] =
    useState<Certificate | null>(null);

  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  const verifyCertificate = useCallback(async () => {
    if (!token?.trim()) {
      setError("Invalid verification reference.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setCertificate(null);
    setDownloadUrl(null);
    setVerified(false);

    try {
      const response = await fetch(
        `/api/certificates/verify?token=${encodeURIComponent(token)}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result =
        (await response.json()) as VerificationResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to verify this certificate."
        );
      }

      setCertificate(result.certificate || null);
      setVerified(result.verified === true);
      setDownloadUrl(result.certificateDownloadUrl || null);

    } catch (err) {
      console.error("Certificate verification error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify certificate."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void verifyCertificate();
  }, [verifyCertificate]);

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-12 text-gray-900">

      <div className="mx-auto max-w-3xl">

        {/* ACADEMY HEADER */}

        <header className="mb-10 text-center">

          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-[#082C8B]">
            <Award size={42} className="text-white" />
          </div>

          <h1 className="text-3xl font-extrabold text-[#082C8B]">
            MedCraft
          </h1>

          <p className="mt-1 font-semibold text-[#12B6AE]">
            Telehealth Academy
          </p>

          <p className="mt-5 text-sm text-gray-500">
            Bridging Skills to Virtual Healthcare
          </p>

        </header>

        {/* VERIFICATION CARD */}

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">

          <div className="mb-8 text-center">

            <ShieldCheck
              className="mx-auto mb-3 text-[#12B6AE]"
              size={36}
            />

            <h2 className="text-2xl font-bold text-[#082C8B]">
              Certificate Verification
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Verify the authenticity and current status of a
              MedCraft Telehealth Academy certificate.
            </p>

          </div>

          {/* LOADING */}

          {loading ? (
            <div className="py-12 text-center">

              <Loader2
                className="mx-auto mb-4 animate-spin text-[#12B6AE]"
                size={40}
              />

              <p className="font-semibold text-gray-600">
                Verifying certificate...
              </p>

            </div>

          ) : error ? (

            /* ERROR */

            <div className="rounded-xl bg-red-50 p-6 text-center">

              <AlertCircle
                className="mx-auto mb-3 text-red-600"
                size={40}
              />

              <h3 className="font-bold text-red-700">
                Verification Error
              </h3>

              <p className="mt-2 text-sm text-red-600">
                {error}
              </p>

              <button
                type="button"
                onClick={() => void verifyCertificate()}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
              >
                <Search size={16} />
                Try Again
              </button>

            </div>

          ) : verified && certificate ? (

            /* VERIFIED CERTIFICATE */

            <>
              <div className="mb-7 rounded-2xl border border-green-200 bg-green-50 p-6 text-center">

                <CheckCircle2
                  className="mx-auto mb-3 text-green-600"
                  size={45}
                />

                <h3 className="text-xl font-extrabold text-green-800">
                  Certificate Verified
                </h3>

                <p className="mt-2 text-sm text-green-700">
                  This certificate is currently recorded as issued
                  by MedCraft Telehealth Academy.
                </p>

              </div>

              <div className="space-y-5">

                <div>
                  <p className="text-xs font-bold uppercase text-gray-400">
                    Student Name
                  </p>

                  <p className="mt-1 text-xl font-bold text-[#082C8B]">
                    {certificate.student_name}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-gray-400">
                    Certified Programme
                  </p>

                  <p className="mt-1 font-semibold text-gray-800">
                    {certificate.programme_name}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-gray-400">
                    Cohort
                  </p>

                  <p className="mt-1 font-semibold text-gray-800">
                    {certificate.cohort_name || "Not specified"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-gray-400">
                    Certificate Reference
                  </p>

                  <p className="mt-1 break-all font-bold text-[#082C8B]">
                    {certificate.certificate_id}
                  </p>
                </div>

                <div className="grid gap-5 border-t border-gray-100 pt-5 sm:grid-cols-2">

                  <div>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase text-gray-400">
                      <CalendarDays size={15} />
                      Issue Date
                    </p>

                    <p className="mt-2 font-semibold text-gray-800">
                      {formatDate(certificate.issue_date)}
                    </p>
                  </div>

                  <div>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase text-gray-400">
                      <GraduationCap size={15} />
                      Examination Score
                    </p>

                    <p className="mt-2 font-semibold text-gray-800">
                      {certificate.exam_score ?? "Not recorded"}
                      {certificate.exam_score !== null ? "%" : ""}
                    </p>
                  </div>

                </div>

              </div>

              {downloadUrl && (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-4 font-bold text-white transition hover:bg-blue-900"
                >
                  <Download size={19} />
                  View Certificate Document
                </a>
              )}

            </>

          ) : (

            /* INVALID OR REVOKED CERTIFICATE */

            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">

              <XCircle
                className="mx-auto mb-4 text-red-600"
                size={48}
              />

              <h3 className="text-xl font-bold text-red-800">
                Certificate Not Verified
              </h3>

              <p className="mt-3 text-sm leading-6 text-red-700">
                {certificate
                  ? "This certificate exists in our records but is not currently valid. It may have been revoked."
                  : "No matching issued certificate was found. Check the verification reference or contact the academy."}
              </p>

              {certificate && (
                <div className="mt-5 rounded-lg border border-red-200 bg-white p-4 text-left">

                  <p className="text-xs font-bold uppercase text-gray-400">
                    Certificate Reference
                  </p>

                  <p className="mt-1 break-all font-semibold text-gray-800">
                    {certificate.certificate_id}
                  </p>

                  <p className="mt-3 text-xs font-bold uppercase text-gray-400">
                    Current Status
                  </p>

                  <p className="mt-1 font-bold text-red-700">
                    {certificate.status.toUpperCase()}
                  </p>

                </div>
              )}

            </div>

          )}

        </section>

        {/* FOOTER */}

        <footer className="mt-8 text-center text-xs text-gray-500">

          <p className="font-semibold">
            MedCraft Telehealth Academy
          </p>

          <p className="mt-2">
            Official Certificate Verification Portal
          </p>

        </footer>

      </div>
    </main>
  );
}
