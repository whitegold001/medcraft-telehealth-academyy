
"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldCheck,
  Mail,
  RefreshCw,
  Inbox,
  ArrowRight,
  Lock,
  GraduationCap,
} from "lucide-react";

type PaymentResult = {
  success?: boolean;
  paymentConfirmed: boolean;
  invitationSent: boolean;
  activationPending?: boolean;
  email?: string;
  message?: string;
  error?: string;
  activationError?: string;
  accountActive?: boolean;
};

export default function PaymentCallbackPage() {
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  const [result, setResult] =
    useState<PaymentResult | null>(null);

  const [error, setError] = useState("");
  const [reference, setReference] = useState("");

  // ==============================================
  // VERIFY PAYMENT AND STUDENT ACCOUNT INVITATION
  // ==============================================

  const verifyPayment = useCallback(
    async (isRetry = false, requestResend = false) => {
      if (isRetry) {
        setRetrying(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const params = new URLSearchParams(
          window.location.search
        );

        const paymentReference =
          params.get("reference");

        if (!paymentReference) {
          throw new Error(
            "Payment reference could not be found."
          );
        }

        setReference(paymentReference);

        const response = await fetch(
          "/api/payments/paystack/verify",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            cache: "no-store",
            body: JSON.stringify({
              reference: paymentReference,
              resend: requestResend,
            }),
          }
        );

        const data = await response.json();

        if (!response.ok || !data.paymentConfirmed) {
          throw new Error(
            data.error ||
            "We could not confirm your payment yet."
          );
        }

        setResult(data);

      } catch (err) {
        console.error(
          "MedCraft payment verification error:",
          err
        );

        setError(
          err instanceof Error
            ? err.message
            : "Unable to verify your payment."
        );

      } finally {
        setLoading(false);
        setRetrying(false);
      }
    },
    []
  );

  // ==============================================
  // INITIAL VERIFICATION
  // ==============================================

  useEffect(() => {
    void verifyPayment();
  }, [verifyPayment]);

  // ==============================================
  // RESEND ACTIVATION LINK
  // ==============================================

  function resendActivationLink() {
    if (!reference) return;

    void verifyPayment(true, true);
  }

  // ==============================================
  // LOADING SCREEN
  // ==============================================

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

        <section className="w-full max-w-lg rounded-3xl border bg-white p-9 text-center shadow-sm">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#082C8B]">
            <GraduationCap
              size={36}
              className="text-white"
            />
          </div>

          <Loader2
            size={42}
            className="mx-auto mb-5 animate-spin text-[#12B6AE]"
          />

          <h1 className="text-xl font-extrabold text-[#082C8B]">
            Confirming Your Payment
          </h1>

          <p className="mt-3 text-sm leading-7 text-gray-500">
            Your payment details are being securely
            verified by MedCraft Telehealth Academy.
            Please do not close this page.
          </p>

        </section>

      </main>
    );
  }

  // ==============================================
  // PAYMENT NOT CONFIRMED
  // ==============================================

  if (error || !result?.paymentConfirmed) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

        <section className="w-full max-w-lg rounded-3xl border bg-white p-8 text-center shadow-sm">

          <XCircle
            size={52}
            className="mx-auto mb-5 text-red-500"
          />

          <h1 className="text-2xl font-extrabold text-[#082C8B]">
            Payment Verification Pending
          </h1>

          <p className="mt-4 text-sm leading-7 text-gray-600">
            {error ||
              "Your payment has not yet been confirmed."}
          </p>

          <p className="mt-4 text-sm text-gray-500">
            Please do not make another payment if
            you have already been charged.
          </p>

          <button
            type="button"
            onClick={() => void verifyPayment()}
            disabled={loading}
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-6 py-4 font-bold text-white hover:bg-[#12B6AE]"
          >
            <RefreshCw size={18} />
            Check Payment Again
          </button>

          <p className="mt-6 text-xs text-gray-400">
            MedCraft Telehealth Academy
          </p>

        </section>

      </main>
    );
  }

  // ==============================================
  // PAYMENT CONFIRMED
  // ==============================================

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

      <section className="w-full max-w-xl overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">

        {/* BRAND */}

        <header className="bg-[#082C8B] px-7 py-8 text-center text-white">

          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
            <GraduationCap size={38} />
          </div>

          <h1 className="text-2xl font-extrabold tracking-wide">
            MEDCRAFT
          </h1>

          <p className="mt-1 text-xs font-bold tracking-widest text-teal-200">
            TELEHEALTH ACADEMY
          </p>

          <p className="mt-3 text-xs text-blue-100">
            Bridging Skills to Virtual Healthcare
          </p>

        </header>

        <div className="p-6 sm:p-9">

          {/* SUCCESS */}

          <div className="text-center">

            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-green-50">

              <CheckCircle2
                size={55}
                className="text-green-600"
              />

            </div>

            <h2 className="text-2xl font-extrabold text-green-800">
              Payment Successful!
            </h2>

            <p className="mt-3 text-sm leading-7 text-gray-600">
              Your payment has been successfully confirmed
              by Paystack. Welcome to MedCraft Telehealth
              Academy!
            </p>

          </div>

          {/* EMAIL ACTIVATION MESSAGE */}

          <div className="mt-8 rounded-2xl border border-teal-200 bg-teal-50 p-6">

            <div className="text-center">

              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white">

                <Mail
                  size={35}
                  className="text-[#12B6AE]"
                />

              </div>

              <h3 className="text-xl font-extrabold text-[#082C8B]">
                Check Your Email!
              </h3>

              {result.invitationSent ? (
                <>
                  <p className="mt-3 text-sm leading-6 text-gray-700">
                    Your student account activation link
                    has been successfully sent to your
                    registered email address.
                  </p>

                  {result.email && (
                    <div className="mt-4 break-all rounded-xl border border-teal-200 bg-white p-4 text-sm font-bold text-[#082C8B]">
                      {result.email}
                    </div>
                  )}

                  <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-green-100 px-4 py-2 text-xs font-bold text-green-700">
                    <CheckCircle2 size={15} />
                    Activation Email Accepted
                  </div>

                  <button
                    type="button"
                    onClick={resendActivationLink}
                    disabled={retrying}
                    className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-[#082C8B]/20 bg-white px-5 py-3 text-sm font-bold text-[#082C8B] hover:border-[#12B6AE] disabled:opacity-50"
                  >
                    {retrying ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                    Didn’t receive it? Send a fresh link
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-3 text-sm leading-6 text-gray-700">
                    Your payment is confirmed and your student registration has been saved, but the activation email has not yet been confirmed as sent.
                  </p>

                  {result.activationError && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4 text-left">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-amber-800">Delivery detail</p>
                      <p className="mt-1 break-words text-sm leading-6 text-amber-900">{result.activationError}</p>
                    </div>
                  )}

                  <p className="mt-3 text-sm font-semibold text-[#082C8B]">
                    You do not need to pay again. Check the email address shown below and use the resend button to request a fresh activation link.
                  </p>

                  {result.email && (
                    <div className="mt-4 break-all rounded-xl border border-teal-200 bg-white p-4 text-sm font-bold text-[#082C8B]">
                      {result.email}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={resendActivationLink}
                    disabled={retrying}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white hover:bg-[#12B6AE] disabled:opacity-50"
                  >
                    {retrying ? (
                      <>
                        <Loader2
                          size={17}
                          className="animate-spin"
                        />
                        Preparing Your Link...
                      </>
                    ) : (
                      <>
                        <RefreshCw size={17} />
                        Send Activation Link Again
                      </>
                    )}
                  </button>
                </>
              )}

            </div>

          </div>

          {/* NEXT STEPS */}

          <div className="mt-7 rounded-2xl border border-gray-200 p-5">

            <h3 className="flex items-center gap-2 font-bold text-[#082C8B]">
              <Inbox
                size={20}
                className="text-[#12B6AE]"
              />
              What Happens Next?
            </h3>

            <div className="mt-5 space-y-5">

              <div className="flex items-start gap-3">

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#082C8B] text-sm font-bold text-white">
                  1
                </span>

                <div>
                  <p className="font-bold text-gray-800">
                    Check Your Email
                  </p>

                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    Open the email address you used
                    during registration. Check your
                    inbox and spam folder.
                  </p>
                </div>

              </div>

              <div className="flex items-start gap-3">

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#082C8B] text-sm font-bold text-white">
                  2
                </span>

                <div>
                  <p className="font-bold text-gray-800">
                    Open Your Activation Link
                  </p>

                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    Click the button labelled
                    Create My Student Password.
                  </p>
                </div>

              </div>

              <div className="flex items-start gap-3">

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#082C8B] text-sm font-bold text-white">
                  3
                </span>

                <div>
                  <p className="font-bold text-gray-800">
                    Create Your Password
                  </p>

                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    Choose and confirm your personal
                    password to activate your student account.
                  </p>
                </div>

              </div>

              <div className="flex items-start gap-3">

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#082C8B] text-sm font-bold text-white">
                  4
                </span>

                <div>
                  <p className="font-bold text-gray-800">
                    Access Your Student Dashboard
                  </p>

                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    After activation, sign in using
                    your registration email and the
                    password you created.
                  </p>
                </div>

              </div>

            </div>

          </div>

          {/* IMPORTANT NOTICE */}

          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">

            <p className="text-sm font-bold text-amber-800">
              Important Information
            </p>

            <p className="mt-2 text-xs leading-6 text-amber-800">
              You do not need to make another payment
              or create another registration. Your
              payment has been recorded successfully.
              Keep your account activation link private.
            </p>

          </div>

          {/* NO LOGIN BUTTON */}

          <div className="mt-7 text-center">

            <div className="inline-flex items-center justify-center gap-2 text-sm font-bold text-[#082C8B]">
              <Lock size={17} className="text-[#12B6AE]" />
              Your Student Account Is Being Prepared
            </div>

            <p className="mt-2 text-xs leading-6 text-gray-500">
              Please complete password creation from
              the email link before signing into the portal.
            </p>

          </div>

        </div>

        {/* FOOTER */}

        <footer className="border-t border-gray-100 bg-gray-50 px-6 py-6 text-center">

          <div className="flex items-center justify-center gap-2">

            <ShieldCheck
              size={19}
              className="text-[#12B6AE]"
            />

            <p className="text-sm font-bold text-[#082C8B]">
              MedCraft Telehealth Academy
            </p>

          </div>

          <p className="mt-2 text-xs text-gray-400">
            Bridging Skills to Virtual Healthcare
          </p>

          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-[#082C8B]"
          >
            Return to Website
            <ArrowRight size={13} />
          </Link>

        </footer>

      </section>

    </main>
  );
}
