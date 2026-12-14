
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  Award,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  CalendarDays,
  GraduationCap,
  ExternalLink,
  AlertCircle,
  FileCheck2,
  ArrowLeft,
  BadgeCheck,
} from "lucide-react";

type Certificate = {
  student_name: string;
  programme_name: string;
  cohort_name: string | null;
  certificate_id: string;
  issue_date: string | null;
  status: string;
};

type VerificationResponse = {
  success: boolean;
  found?: boolean;
  valid?: boolean;
  status?: string;
  message?: string;
  certificate?: Certificate;
  documentUrl?: string | null;
};

interface Props {
  token: string;
}

export default function VerificationClient({ token }: Props) {
  const [certificate, setCertificate] =
    useState<Certificate | null>(null);

  const [documentUrl, setDocumentUrl] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyCertificate() {
      if (!token) {
        setError("Invalid verification reference.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `/api/certificates/verify?token=${encodeURIComponent(token)}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const result =
          (await response.json()) as VerificationResponse;

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to verify certificate."
          );
        }

        if (!active) return;

        setVerified(result.valid === true);
        setStatus(result.status || "");
        setMessage(result.message || "");

        if (result.valid && result.certificate) {
          setCertificate(result.certificate);
          setDocumentUrl(result.documentUrl || null);
        } else {
          setCertificate(null);
          setDocumentUrl(null);
        }
      } catch (err) {
        if (!active) return;

        console.error("Certificate verification error:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to verify certificate."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void verifyCertificate();

    return () => {
      active = false;
    };
  }, [token]);

  function formatDate(date: string | null) {
    if (!date) return "Not available";

    const parsedDate = new Date(
      `${date.slice(0, 10)}T00:00:00`
    );

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-10 text-gray-900 sm:py-14">
      <div className="mx-auto max-w-3xl">

        {/* MEDCRAFT BRANDING */}

        <header className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-[#082C8B] shadow-lg">
            <Award size={43} className="text-white" />
          </div>

          <h1 className="text-3xl font-extrabold text-[#082C8B]">
            MedCraft
          </h1>

          <p className="mt-1 font-bold text-[#12B6AE]">
            TELEHEALTH ACADEMY
          </p>

          <p className="mt-4 text-sm text-gray-500">
            Bridging Skills to Virtual Healthcare
          </p>
        </header>

        {/* MAIN VERIFICATION CARD */}

        <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">

          <div className="border-b border-gray-100 px-6 py-8 text-center sm:px-10">
            <ShieldCheck
              className="mx-auto mb-3 text-[#12B6AE]"
              size={39}
            />

            <h2 className="text-2xl font-extrabold text-[#082C8B]">
              Certificate Verification
            </h2>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-gray-500">
              Official verification portal for certificates
              issued by MedCraft Telehealth Academy.
            </p>
          </div>

          <div className="p-6 sm:p-10">

            {/* LOADING */}

            {loading ? (
              <div className="py-14 text-center">
                <Loader2
                  className="mx-auto mb-4 animate-spin text-[#12B6AE]"
                  size={43}
                />

                <h3 className="font-bold text-[#082C8B]">
                  Verifying Certificate
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  Checking certificate records...
                </p>
              </div>

            ) : error ? (

              /* ERROR */

              <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
                <AlertCircle
                  className="mx-auto mb-4 text-red-600"
                  size={45}
                />

                <h3 className="text-xl font-bold text-red-800">
                  Verification Error
                </h3>

                <p className="mt-3 text-sm leading-6 text-red-700">
                  {error}
                </p>
              </div>

            ) : verified && certificate ? (

              /* VERIFIED */

              <>
                <div className="mb-8 rounded-2xl border border-green-200 bg-green-50 p-7 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                    <CheckCircle2
                      className="text-green-600"
                      size={41}
                    />
                  </div>

                  <h3 className="text-2xl font-extrabold text-green-800">
                    Certificate Verified
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-green-700">
                    This certificate is officially recorded
                    as issued by MedCraft Telehealth Academy.
                    The certificate is currently valid.
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-green-700">
                    <BadgeCheck size={16} />
                    AUTHENTIC CERTIFICATE
                  </div>
                </div>

                {/* CERTIFICATE HOLDER */}

                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Certificate Holder
                  </p>

                  <h3 className="mt-2 text-2xl font-extrabold text-[#082C8B] sm:text-3xl">
                    {certificate.student_name}
                  </h3>
                </div>

                {/* PROGRAMME */}

                <div className="mb-4 rounded-xl bg-[#F7FAFC] p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Certified Programme
                  </p>

                  <p className="mt-2 text-base font-bold text-[#082C8B]">
                    {certificate.programme_name}
                  </p>
                </div>

                {/* COHORT AND DATE */}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-gray-100 p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      Cohort
                    </p>

                    <p className="mt-2 font-semibold text-gray-800">
                      {certificate.cohort_name || "Not specified"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-gray-100 p-5">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400">
                      <CalendarDays size={15} />
                      Issue Date
                    </p>

                    <p className="mt-2 font-semibold text-gray-800">
                      {formatDate(certificate.issue_date)}
                    </p>
                  </div>
                </div>

                {/* CERTIFICATE REFERENCE */}

                <div className="mt-4 rounded-xl border border-gray-100 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Certificate Reference Number
                  </p>

                  <p className="mt-2 break-all text-lg font-extrabold text-[#082C8B]">
                    {certificate.certificate_id}
                  </p>
                </div>

                {/* VALIDITY */}

                <div className="mt-5 flex items-center justify-between rounded-xl border border-green-100 bg-green-50 p-4">
                  <div className="flex items-center gap-3">
                    <GraduationCap
                      size={24}
                      className="text-green-700"
                    />

                    <div>
                      <p className="text-sm font-bold text-gray-800">
                        Certificate Status
                      </p>

                      <p className="text-xs text-gray-500">
                        Official academy record
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-green-100 px-3 py-2 text-xs font-extrabold text-green-700">
                    VALID
                  </span>
                </div>

                {/* OFFICIAL PDF */}

                {documentUrl ? (
                  <a
                    href={documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-4 font-bold text-white transition hover:bg-[#12B6AE]"
                  >
                    <FileCheck2 size={20} />
                    View Official Certificate
                    <ExternalLink size={16} />
                  </a>
                ) : (
                  <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
                    The certificate is verified, but its PDF
                    document is currently unavailable.
                  </div>
                )}
              </>

            ) : (

              /* INVALID OR REVOKED */

              <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
                <XCircle
                  className="mx-auto mb-4 text-red-600"
                  size={45}
                />

                <h3 className="text-2xl font-extrabold text-red-800">
                  {status === "revoked"
                    ? "Certificate Revoked"
                    : "Certificate Not Verified"}
                </h3>

                <p className="mt-3 text-sm leading-7 text-red-700">
                  {message ||
                    "No matching issued certificate was found."}
                </p>
              </div>
            )}

          </div>
        </section>

        {/* FOOTER */}

        <footer className="mt-8 border-t border-gray-200 pt-7 text-center">
          <ShieldCheck
            className="mx-auto mb-3 text-[#12B6AE]"
            size={25}
          />

          <p className="font-bold text-[#082C8B]">
            MedCraft Telehealth Academy
          </p>

          <p className="mt-2 text-xs text-gray-500">
            Official Certificate Verification Portal
          </p>

          <p className="mt-1 text-xs text-gray-400">
            Bridging Skills to Virtual Healthcare
          </p>

          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
          >
            <ArrowLeft size={15} />
            Return to Website
          </Link>
        </footer>

      </div>
    </main>
  );
}
