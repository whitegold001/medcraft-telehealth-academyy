
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

import {
  GraduationCap,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

// =====================================================
// MEDCRAFT STUDENT PASSWORD ACTIVATION
// =====================================================

type ActivationResponse = {
  success?: boolean;
  message?: string;
  email?: string;
  dashboard?: string;
  stage?: string;
  error?: string;
};

export default function StudentSetPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // =================================================
  // VERIFY AUTHENTICATION SESSION
  // =================================================

  const checkSession = useCallback(async () => {
    setChecking(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user || !user.email) {
        setAuthorized(false);
        return;
      }

      // The server-side activation API performs the
      // full registration, payment and role checks.

      setEmail(user.email);
      setAuthorized(true);

    } catch (err) {
      console.error(
        "MedCraft invitation session error:",
        err
      );

      setAuthorized(false);

    } finally {
      setChecking(false);
    }
  }, [supabase]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  // =================================================
  // VALIDATE PASSWORD
  // =================================================

  function validatePassword() {
    if (password.length < 10) {
      return "Your password must contain at least 10 characters.";
    }

    if (!/[A-Z]/.test(password)) {
      return "Your password must contain at least one uppercase letter.";
    }

    if (!/[0-9]/.test(password)) {
      return "Your password must contain at least one number.";
    }

    if (password !== confirmPassword) {
      return "Your passwords do not match.";
    }

    return "";
  }

  // =================================================
  // CREATE PASSWORD AND ACTIVATE ACCOUNT
  // =================================================

  async function submitPassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    if (!authorized) {
      setError(
        "Your invitation session has expired. Please request a new activation link."
      );
      return;
    }

    const validationError = validatePassword();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    try {
      // 1. RECONFIRM AUTHENTICATED STUDENT

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user || !user.email) {
        throw new Error(
          "Your account session has expired. Open the activation link from your email again."
        );
      }

      // 2. SAVE THE STUDENT'S OWN PASSWORD

      const {
        error: passwordError,
      } = await supabase.auth.updateUser({
        password,
      });

      if (passwordError) {
        throw new Error(
          `Password creation failed: ${passwordError.message}`
        );
      }

      // 3. ACTIVATE REGISTRATION ON THE SERVER

      const response = await fetch(
        "/api/student/activate-registration",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      let result: ActivationResponse;

      try {
        result = await response.json();
      } catch {
        throw new Error(
          "The activation server returned an invalid response. Your password was saved; please try activation again."
        );
      }

      if (!response.ok || !result.success) {
        const details =
          result.error ||
          "The student account could not be activated.";

        const stage = result.stage
          ? `${result.stage}: `
          : "";

        throw new Error(
          `Your password has been saved, but account activation failed. ${stage}${details}`
        );
      }

      // 4. SUCCESS

      setSuccess(true);

      setPassword("");
      setConfirmPassword("");

      // 5. OPEN STUDENT DASHBOARD

      window.setTimeout(() => {
        router.replace(
          result.dashboard || "/student/dashboard"
        );

        router.refresh();

      }, 1800);

    } catch (err) {
      console.error(
        "MedCraft student password activation error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete your student account activation. Please try again."
      );

    } finally {
      setSaving(false);
    }
  }

  // =================================================
  // VERIFYING PAGE
  // =================================================

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

        <div className="text-center">

          <Loader2
            size={42}
            className="mx-auto animate-spin text-[#12B6AE]"
          />

          <p className="mt-4 text-sm font-semibold text-[#082C8B]">
            Verifying Your Student Account...
          </p>

        </div>

      </main>
    );
  }

  // =================================================
  // INVALID INVITATION
  // =================================================

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

        <section className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm">

          <AlertCircle
            size={50}
            className="mx-auto mb-5 text-red-500"
          />

          <h1 className="text-2xl font-extrabold text-[#082C8B]">
            Activation Link Expired
          </h1>

          <p className="mt-4 text-sm leading-7 text-gray-600">
            Your student account activation link may have
            expired or already been used. Request a new
            activation link from MedCraft Telehealth Academy.
          </p>

          <p className="mt-3 text-xs text-gray-500">
            Your original payment and registration are not
            cancelled because of an expired link.
          </p>

          <Link
            href="/student/login"
            className="mt-7 inline-flex rounded-xl bg-[#082C8B] px-7 py-4 font-bold text-white hover:bg-[#12B6AE]"
          >
            Return to Student Login
          </Link>

        </section>

      </main>
    );
  }

  // =================================================
  // PASSWORD CREATION PAGE
  // =================================================

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

      <section className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">

        {/* BRAND */}

        <div className="mb-8 text-center">

          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#082C8B]">
            <GraduationCap
              size={37}
              className="text-white"
            />
          </div>

          <h1 className="text-2xl font-extrabold text-[#082C8B]">
            MEDCRAFT
          </h1>

          <p className="mt-1 text-xs font-bold tracking-widest text-[#12B6AE]">
            TELEHEALTH ACADEMY
          </p>

          <h2 className="mt-7 text-2xl font-extrabold text-[#082C8B]">
            Create Your Student Password
          </h2>

          <p className="mt-3 text-sm leading-7 text-gray-500">
            Your payment is confirmed. Create your own
            password to activate your student account.
          </p>

        </div>

        {/* EMAIL */}

        <div className="mb-6 rounded-xl border border-teal-200 bg-teal-50 p-4">

          <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0C817A]">
            <Mail size={16} />
            Your Registered Email
          </p>

          <p className="break-all font-bold text-[#082C8B]">
            {email}
          </p>

          <p className="mt-2 text-xs text-gray-500">
            You will use this email address for all future
            student portal logins.
          </p>

        </div>

        {/* ERROR */}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4">

            <div className="flex items-start gap-3">

              <AlertCircle
                size={20}
                className="mt-0.5 shrink-0 text-red-600"
              />

              <div>

                <p className="font-bold text-red-800">
                  Account Activation Needs Attention
                </p>

                <p className="mt-2 break-words text-sm leading-6 text-red-700">
                  {error}
                </p>

              </div>

            </div>

            <button
              type="button"
              onClick={() => setError("")}
              className="mt-4 text-xs font-bold text-red-700 underline"
            >
              Dismiss
            </button>

          </div>
        )}

        {/* SUCCESS */}

        {success ? (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">

            <CheckCircle2
              size={48}
              className="mx-auto mb-4 text-green-600"
            />

            <h3 className="text-xl font-extrabold text-green-800">
              Account Activated Successfully!
            </h3>

            <p className="mt-3 text-sm leading-7 text-green-700">
              Your password has been created and your
              MedCraft student account is now active.
            </p>

            <p className="mt-4 text-sm font-semibold text-[#082C8B]">
              You can now access your student dashboard.
            </p>

            <Loader2
              size={22}
              className="mx-auto mt-5 animate-spin text-[#12B6AE]"
            />

          </div>
        ) : (

          /* PASSWORD FORM */

          <form
            onSubmit={submitPassword}
            className="space-y-5"
          >

            {/* NEW PASSWORD */}

            <div>

              <label className="mb-2 block text-sm font-bold text-gray-700">
                Create New Password
              </label>

              <div className="relative">

                <Lock
                  size={18}
                  className="absolute left-3 top-3.5 text-gray-400"
                />

                <input
                  required
                  minLength={10}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Enter your new password"
                  className="w-full rounded-xl border border-gray-300 p-3 pl-10 pr-12 text-black outline-none focus:border-[#12B6AE]"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  className="absolute right-3 top-3.5 text-gray-400"
                  aria-label="Toggle password visibility"
                >
                  {showPassword
                    ? <EyeOff size={19} />
                    : <Eye size={19} />}
                </button>

              </div>

            </div>

            {/* CONFIRM PASSWORD */}

            <div>

              <label className="mb-2 block text-sm font-bold text-gray-700">
                Confirm New Password
              </label>

              <input
                required
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                placeholder="Enter your password again"
                className="w-full rounded-xl border border-gray-300 p-3 text-black outline-none focus:border-[#12B6AE]"
              />

            </div>

            {/* REQUIREMENTS */}

            <div className="rounded-xl bg-blue-50 p-4">

              <p className="text-xs font-bold text-[#082C8B]">
                Password Requirements
              </p>

              <ul className="mt-3 space-y-2 text-xs leading-5 text-gray-600">

                <li>
                  At least 10 characters.
                </li>

                <li>
                  At least one uppercase letter.
                </li>

                <li>
                  At least one number.
                </li>

              </ul>

            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-6 py-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:cursor-not-allowed disabled:opacity-50"
            >

              {saving ? (
                <>
                  <RefreshCw
                    size={19}
                    className="animate-spin"
                  />

                  Activating Your Account...
                </>
              ) : (
                <>
                  Create Password & Activate Account

                  <CheckCircle2 size={18} />
                </>
              )}

            </button>

          </form>

        )}

        {/* FOOTER */}

        <footer className="mt-8 border-t border-gray-100 pt-6 text-center">

          <div className="flex items-center justify-center gap-2">

            <ShieldCheck
              size={19}
              className="text-[#12B6AE]"
            />

            <p className="text-xs font-semibold text-gray-500">
              Secure Student Account Activation
            </p>

          </div>

          <p className="mt-3 text-xs text-gray-400">
            MedCraft Telehealth Academy
          </p>

        </footer>

      </section>

    </main>
  );
}
