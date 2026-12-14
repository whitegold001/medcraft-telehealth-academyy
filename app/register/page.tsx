
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import {
  GraduationCap,
  ShieldCheck,
  ArrowRight,
  Lock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  CreditCard,
} from "lucide-react";

// ==================================================
// TYPES
// ==================================================

type Offering = {
  id: string;
  programme_name: string;
  cohort_id: string;
  cohort_name: string;
  amount_kobo: number;
  currency: string;
};

// ==================================================
// CURRENCY FORMATTER
// ==================================================

function formatMoney(amountKobo: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amountKobo / 100);
}

// ==================================================
// API RESPONSE
// ==================================================

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({
    error: "The server returned an invalid response.",
  }));

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Unable to complete registration."
    );
  }

  return result;
}

// ==================================================
// REGISTRATION PAGE
// ==================================================

export default function StudentRegistrationPage() {
  const [offerings, setOfferings] = useState<Offering[]>([]);

  const [loadingOfferings, setLoadingOfferings] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    offeringId: "",
  });

  // =================================================
  // LOAD AVAILABLE PROGRAMMES
  // =================================================

  const loadOfferings = useCallback(async () => {
    setLoadingOfferings(true);
    setError("");

    try {
      const response = await fetch(
        "/api/registration/options",
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result = await readResponse(response);

      setOfferings(result.offerings || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load available programmes."
      );
    } finally {
      setLoadingOfferings(false);
    }
  }, []);

  useEffect(() => {
    void loadOfferings();
  }, [loadOfferings]);

  const selectedOffering = offerings.find(
    (item) => item.id === form.offeringId
  );

  // =================================================
  // SUBMIT REGISTRATION
  // =================================================

  async function submitRegistration(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.fullName.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.offeringId
    ) {
      setError("Please complete all required fields.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        "/api/registration/initialize",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          cache: "no-store",
          body: JSON.stringify(form),
        }
      );

      const result = await readResponse(response);

      if (!result.authorizationUrl) {
        throw new Error(
          "Paystack did not return a checkout link."
        );
      }

      setSuccess(
        "Registration created. Redirecting to Paystack..."
      );

      // Redirect to official Paystack checkout.

      window.location.assign(result.authorizationUrl);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to initialize your payment."
      );

      setSubmitting(false);
    }
  }

  // =================================================
  // PAGE
  // =================================================

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-10 text-gray-900 sm:py-16">

      <div className="mx-auto max-w-3xl">

        {/* BRAND */}

        <header className="mb-8 text-center">

          <Link
            href="/"
            className="mx-auto inline-flex items-center gap-3"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#082C8B]">
              <GraduationCap
                size={32}
                className="text-white"
              />
            </div>

            <div className="text-left">
              <p className="font-extrabold text-[#082C8B]">
                MEDCRAFT
              </p>

              <p className="text-xs font-bold tracking-wider text-[#12B6AE]">
                TELEHEALTH ACADEMY
              </p>
            </div>
          </Link>

          <p className="mt-7 font-bold uppercase tracking-wider text-[#12B6AE]">
            Admissions
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B] sm:text-4xl">
            Register for Training
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-gray-500">
            Take the next step towards a rewarding career in
            virtual healthcare. Complete your registration
            and secure your place in the next cohort.
          </p>

        </header>

        {/* REGISTRATION CARD */}

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-9">

          <div className="mb-7 border-b border-gray-100 pb-5">

            <h2 className="text-xl font-bold text-[#082C8B]">
              Student Registration Form
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Enter accurate information to register for your programme.
            </p>

          </div>

          {/* ERROR */}

          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

              <AlertCircle
                size={19}
                className="shrink-0"
              />

              <p>{error}</p>

            </div>
          )}

          {/* SUCCESS */}

          {success && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">

              <CheckCircle2
                size={19}
                className="shrink-0"
              />

              {success}

            </div>
          )}

          <form
            onSubmit={submitRegistration}
            className="space-y-6"
          >

            {/* FULL NAME */}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">
                Full Name *
              </label>

              <input
                required
                minLength={3}
                maxLength={120}
                autoComplete="name"
                value={form.fullName}
                onChange={(event) =>
                  setForm({
                    ...form,
                    fullName: event.target.value,
                  })
                }
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-gray-300 p-4 text-black outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
              />
            </div>

            {/* EMAIL */}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">
                Email Address *
              </label>

              <input
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(event) =>
                  setForm({
                    ...form,
                    email: event.target.value,
                  })
                }
                placeholder="yourname@example.com"
                className="w-full rounded-xl border border-gray-300 p-4 text-black outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
              />

              <p className="mt-2 text-xs text-gray-400">
                Use an email address you can access.
                Your account invitation will be sent here.
              </p>
            </div>

            {/* PHONE */}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">
                Phone Number *
              </label>

              <input
                required
                type="tel"
                autoComplete="tel"
                maxLength={20}
                value={form.phone}
                onChange={(event) =>
                  setForm({
                    ...form,
                    phone: event.target.value,
                  })
                }
                placeholder="+234..."
                className="w-full rounded-xl border border-gray-300 p-4 text-black outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
              />
            </div>

            {/* PROGRAMME */}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">
                Select Programme and Cohort *
              </label>

              {loadingOfferings ? (
                <div className="flex items-center gap-2 rounded-xl border p-4 text-sm text-gray-500">
                  <RefreshCw
                    className="animate-spin text-[#12B6AE]"
                    size={17}
                  />
                  Loading available programmes...
                </div>
              ) : offerings.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  Registration is currently unavailable.
                  Please contact the academy for assistance.
                </div>
              ) : (
                <select
                  required
                  value={form.offeringId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      offeringId: event.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white p-4 text-black outline-none focus:border-[#12B6AE]"
                >
                  <option value="">
                    Choose your programme
                  </option>

                  {offerings.map((offering) => (
                    <option
                      key={offering.id}
                      value={offering.id}
                    >
                      {offering.programme_name}
                      {" | "}
                      {offering.cohort_name}
                      {" | "}
                      {formatMoney(offering.amount_kobo)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* PAYMENT SUMMARY */}

            {selectedOffering && (
              <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5">

                <p className="text-xs font-bold uppercase tracking-wider text-[#0C817A]">
                  Registration Summary
                </p>

                <h3 className="mt-3 font-bold text-[#082C8B]">
                  {selectedOffering.programme_name}
                </h3>

                <p className="mt-1 text-sm text-gray-600">
                  {selectedOffering.cohort_name}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-teal-200 pt-4">

                  <span className="text-sm font-semibold text-gray-600">
                    Programme Fee
                  </span>

                  <span className="text-xl font-extrabold text-[#082C8B]">
                    {formatMoney(
                      selectedOffering.amount_kobo
                    )}
                  </span>

                </div>

              </div>
            )}

            {/* PAYMENT SECURITY */}

            <div className="flex items-start gap-3 rounded-xl bg-gray-50 p-4">

              <ShieldCheck
                className="shrink-0 text-[#12B6AE]"
                size={22}
              />

              <div>
                <p className="text-sm font-bold text-gray-800">
                  Secure Payment
                </p>

                <p className="mt-1 text-xs leading-5 text-gray-500">
                  Payments are processed through Paystack's
                  secure checkout. MedCraft does not store
                  your card details.
                </p>
              </div>

            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={
                submitting ||
                loadingOfferings ||
                offerings.length === 0
              }
              className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-[#082C8B] px-6 py-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-50"
            >

              {submitting ? (
                <>
                  <RefreshCw
                    size={19}
                    className="animate-spin"
                  />
                  Preparing Secure Payment...
                </>
              ) : (
                <>
                  <CreditCard size={19} />
                  Register and Proceed to Payment
                  <ArrowRight size={18} />
                </>
              )}

            </button>

          </form>

          {/* EXISTING ACCOUNT */}

          <div className="mt-7 border-t border-gray-100 pt-6 text-center">

            <p className="text-sm text-gray-500">
              Already registered?
            </p>

            <Link
              href="/student/login"
              className="mt-2 inline-block font-bold text-[#082C8B] hover:text-[#12B6AE]"
            >
              Sign in to Student Portal
            </Link>

          </div>

        </section>

        {/* FOOTER */}

        <footer className="mt-8 text-center text-xs text-gray-500">
          MedCraft Telehealth Academy
          <p className="mt-1">
            Bridging Skills to Virtual Healthcare
          </p>
        </footer>

      </div>
    </main>
  );
}
