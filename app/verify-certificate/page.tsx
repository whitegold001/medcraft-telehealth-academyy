
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import {
  Award,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  CalendarDays,
  GraduationCap,
  ExternalLink,
  FileCheck2,
  AlertCircle,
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

type VerificationResult = {
  success: boolean;
  found?: boolean;
  valid?: boolean;
  status?: string;
  message?: string;
  certificate?: Certificate;
  documentUrl?: string | null;
};

export default function PublicCertificateSearchPage() {
  const [certificateId, setCertificateId] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] =
    useState<VerificationResult | null>(null);
  const [error, setError] = useState("");

  // 1. VERIFY CERTIFICATE

  async function verifyCertificate(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setResult(null);

    const reference = certificateId.trim();

    if (!reference) {
      setError("Please enter a certificate reference number.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/certificates/verify?certificateId=${encodeURIComponent(
          reference
        )}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data =
        (await response.json()) as VerificationResult;

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Certificate verification failed."
        );
      }

      setResult(data);

    } catch (err) {
      console.error("Public verification error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify certificate."
      );
    } finally {
      setLoading(false);
    }
  }

  // 2. FORMAT DATE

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

  const certificate = result?.certificate;
  const isVerified = result?.valid === true;
  const isRevoked = result?.status === "revoked";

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

        {/* MAIN CARD */}

        <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">

          <div className="border-b border-gray-100 px-6 py-8 text-center sm:px-10">

            <ShieldCheck
              className="mx-auto mb-3 text-[#12B6AE]"
              size={39}
            />

            <h2 className="text-2xl font-extrabold text-[#082C8B]">
              Verify a Certificate
            </h2>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-gray-500">
              Enter the certificate reference number printed
              on a MedCraft Telehealth Academy certificate to
              confirm its authenticity and current validity.
            </p>

          </div>

          <div className="p-6 sm:p-10">

            {/* SEARCH FORM */}

            <form
              onSubmit={verifyCertificate}
              className="space-y-4"
            >

              <label
                htmlFor="certificateId"
                className="block text-sm font-bold text-gray-800"
              >
                Certificate Reference Number
              </label>

              <div className="relative">
                <Search
                  className="absolute left-4 top-3.5 text-gray-400"
                  size={20}
                />

                <input
                  id="certificateId"
                  type="text"
                  value={certificateId}
                  onChange={(event) => {
                    setCertificateId(event.target.value);
                    setResult(null);
                    setError("");
                  }}
                  placeholder="e.g. MCTA-2026-B2CB3F62CD6F"
                  autoComplete="off"
                  maxLength={100}
                  className="w-full rounded-xl border border-gray-300 bg-white p-4 pl-12 text-sm text-black outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !certificateId.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={20}
                      className="animate-spin"
                    />
                    Verifying Certificate...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={19} />
                    Verify Certificate
                  </>
                )}
              </button>

            </form>

            {/* ERROR */}

            {error && (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle
                  size={20}
                  className="shrink-0"
                />
                <p>{error}</p>
              </div>
            )}

            {/* NOT FOUND */}

            {result && !result.found && (
              <div className="mt-7 rounded-2xl border border-red-200 bg-red-50 p-7 text-center">

                <XCircle
                  className="mx-auto mb-4 text-red-600"
                  size={45}
                />

                <h3 className="text-xl font-extrabold text-red-800">
                  Certificate Not Found
                </h3>

                <p className="mt-3 text-sm leading-6 text-red-700">
                  {result.message ||
                    "No matching certificate was found. Please check the reference number."}
                </p>

              </div>
            )}

            {/* REVOKED / INVALID */}

            {result && result.found && !isVerified && (
              <div className="mt-7 rounded-2xl border border-red-200 bg-red-50 p-7 text-center">

                <XCircle
                  className="mx-auto mb-4 text-red-600"
                  size={45}
                />

                <h3 className="text-xl font-extrabold text-red-800">
                  {isRevoked
                    ? "Certificate Revoked"
                    : "Certificate Not Valid"}
                </h3>

                <p className="mt-3 text-sm leading-6 text-red-700">
                  {result.message ||
                    "This certificate is not currently valid."}
                </p>

              </div>
            )}

            {/* VERIFIED CERTIFICATE */}

            {isVerified && certificate && (
              <div className="mt-8">

                {/* SUCCESS BADGE */}

                <div className="rounded-2xl border border-green-200 bg-green-50 p-7 text-center">

                  <CheckCircle2
                    className="mx-auto mb-4 text-green-600"
                    size={47}
                  />

                  <h3 className="text-2xl font-extrabold text-green-800">
                    Certificate Verified
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-green-700">
                    This certificate is officially recorded
                    as issued by MedCraft Telehealth Academy
                    and is currently valid.
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-green-700">
                    <BadgeCheck size={16} />
                    AUTHENTIC CERTIFICATE
                  </div>

                </div>

                {/* CERTIFICATE DETAILS */}

                <div className="mt-7 space-y-5">

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      Certificate Holder
                    </p>

                    <h4 className="mt-2 text-2xl font-extrabold text-[#082C8B]">
                      {certificate.student_name}
                    </h4>
                  </div>

                  <div className="rounded-xl bg-[#F7FAFC] p-5">

                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      Certified Programme
                    </p>

                    <p className="mt-2 font-bold text-[#082C8B]">
                      {certificate.programme_name}
                    </p>

                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">

                    <div className="rounded-xl border border-gray-100 p-5">

                      <p className="text-xs font-bold uppercase text-gray-400">
                        Cohort
                      </p>

                      <p className="mt-2 font-semibold text-gray-800">
                        {certificate.cohort_name || "Not specified"}
                      </p>

                    </div>

                    <div className="rounded-xl border border-gray-100 p-5">

                      <p className="flex items-center gap-2 text-xs font-bold uppercase text-gray-400">
                        <CalendarDays size={15} />
                        Issue Date
                      </p>

                      <p className="mt-2 font-semibold text-gray-800">
                        {formatDate(certificate.issue_date)}
                      </p>

                    </div>

                  </div>

                  <div className="rounded-xl border border-gray-100 p-5">

                    <p className="text-xs font-bold uppercase text-gray-400">
                      Certificate Reference Number
                    </p>

                    <p className="mt-2 break-all text-lg font-extrabold text-[#082C8B]">
                      {certificate.certificate_id}
                    </p>

                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-green-100 bg-green-50 p-4">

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

                </div>

                {/* VIEW PDF */}

                {result?.documentUrl && (
                  <a
                    href={result.documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-4 font-bold text-white transition hover:bg-[#12B6AE]"
                  >
                    <FileCheck2 size={20} />
                    View Official Certificate
                    <ExternalLink size={16} />
                  </a>
                )}

                {!result?.documentUrl && (
                  <div className="mt-7 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
                    The certificate is verified, but the PDF
                    document is currently unavailable.
                  </div>
                )}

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
            Public Certificate Verification Portal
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
