
"use client";

import {
  useMemo,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import { createClient } from "@/lib/supabase/client";

import {
  Lock,
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from "lucide-react";

export default function StudentForgotPasswordPage() {
  const supabase = useMemo(() => createClient(), []);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSent(false);

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Enter your registration email address.");
      return;
    }

    setLoading(true);

    try {
      const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://medcraft-telehealth-academyy.vercel.app";

const callbackUrl = new URL(
  "/auth/callback",
  siteUrl
);

      callbackUrl.searchParams.set(
        "next",
        "/student/reset-password"
      );

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          normalizedEmail,
          {
            redirectTo: callbackUrl.toString(),
          }
        );

      if (resetError) throw resetError;

      // Generic success prevents account enumeration.

      setSent(true);

    } catch (err) {
      console.error("Forgot password error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to send password recovery instructions."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

      <section className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">

        {/* HEADER */}

        <div className="mb-8 text-center">

          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#082C8B]">
            <Lock size={34} className="text-white" />
          </div>

          <p className="text-xs font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-5 text-2xl font-extrabold text-[#082C8B]">
            Forgot Your Password?
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            Enter the email address you used during
            registration. We'll send you a secure link
            to create a new password.
          </p>

        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

            <AlertCircle size={19} className="shrink-0" />

            <p>{error}</p>

          </div>
        )}

        {sent ? (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-5">

            <CheckCircle2
              size={40}
              className="mx-auto mb-4 text-green-600"
            />

            <h2 className="text-center font-bold text-green-800">
              Check Your Email
            </h2>

            <p className="mt-3 text-center text-sm leading-6 text-green-700">
              If an account exists with that email address,
              password reset instructions have been sent.
              Check your inbox and spam folder.
            </p>

            <p className="mt-3 break-all text-center text-sm font-semibold text-green-800">
              {email.trim().toLowerCase()}
            </p>

            <button
              type="button"
              onClick={() => {
                setSent(false);
                setError("");
              }}
              className="mt-5 w-full rounded-xl border border-green-300 bg-white p-3 text-sm font-bold text-green-800"
            >
              Try Another Email
            </button>

          </div>
        ) : (
          <form
            onSubmit={submit}
            className="space-y-5"
          >

            <div>

              <label className="mb-2 block text-sm font-bold text-gray-700">
                Registration Email Address
              </label>

              <div className="relative">

                <Mail
                  size={18}
                  className="absolute left-3 top-3.5 text-gray-400"
                />

                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  placeholder="Enter your registered email"
                  className="w-full rounded-xl border border-gray-300 p-3 pl-10 text-black outline-none focus:border-[#12B6AE]"
                />

              </div>

            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] p-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:opacity-50"
            >

              {loading ? (
                <>
                  <Loader2
                    size={19}
                    className="animate-spin"
                  />
                  Sending Instructions...
                </>
              ) : (
                <>
                  Send Password Reset Link
                  <Mail size={18} />
                </>
              )}

            </button>

          </form>
        )}

        <div className="mt-7 border-t border-gray-100 pt-6 text-center">

          <Link
            href="/student/login"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#082C8B] hover:text-[#12B6AE]"
          >
            <ArrowLeft size={17} />
            Back to Student Login
          </Link>

        </div>

        <footer className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-400">
          <ShieldCheck
            size={17}
            className="text-[#12B6AE]"
          />
          Secure Account Recovery
        </footer>

      </section>

    </main>
  );
}
