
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
  Lock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";

export default function StudentResetPasswordPage() {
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

  // ==============================================
  // CHECK RECOVERY SESSION
  // ==============================================

  const checkSession = useCallback(async () => {
    setChecking(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setAuthorized(false);
        return;
      }

      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("email, role")
          .eq("id", user.id)
          .maybeSingle();

      if (
        profileError ||
        !profile ||
        profile.role !== "student"
      ) {
        setAuthorized(false);
        return;
      }

      setEmail(user.email || profile.email || "");
      setAuthorized(true);

    } catch (err) {
      console.error("Recovery session error:", err);
      setAuthorized(false);
    } finally {
      setChecking(false);
    }
  }, [supabase]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  // ==============================================
  // SAVE NEW PASSWORD
  // ==============================================

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    if (!authorized) {
      setError(
        "Your password recovery session is invalid or expired."
      );
      return;
    }

    if (password.length < 10) {
      setError(
        "Your new password must contain at least 10 characters."
      );
      return;
    }

    if (
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(
        "Include at least one uppercase letter and one number."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setSaving(true);

    try {
      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
        });

      if (updateError) throw updateError;

      setSuccess(true);
      setPassword("");
      setConfirmPassword("");

      // The student's registered email remains unchanged.
      // Send them back to the normal login page.

      await supabase.auth.signOut();

      window.setTimeout(() => {
        router.replace("/student/login");
        router.refresh();
      }, 1500);

    } catch (err) {
      console.error("Password reset error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update your password."
      );
    } finally {
      setSaving(false);
    }
  }

  // ==============================================
  // LOADING STATE
  // ==============================================

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">

        <div className="text-center">

          <Loader2
            size={40}
            className="mx-auto animate-spin text-[#12B6AE]"
          />

          <p className="mt-4 text-sm font-semibold text-[#082C8B]">
            Verifying password reset link...
          </p>

        </div>

      </main>
    );
  }

  // ==============================================
  // INVALID SESSION
  // ==============================================

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

        <section className="w-full max-w-md rounded-3xl border bg-white p-8 text-center shadow-sm">

          <AlertCircle
            size={45}
            className="mx-auto mb-4 text-red-500"
          />

          <h1 className="text-xl font-extrabold text-[#082C8B]">
            Reset Link Expired
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            Your password reset link has expired, is
            invalid or has already been used.
            Request a new reset link to continue.
          </p>

          <Link
            href="/student/forgot-password"
            className="mt-6 inline-flex rounded-xl bg-[#082C8B] px-6 py-3 font-bold text-white"
          >
            Request Another Reset Link
          </Link>

          <p className="mt-5">
            <Link
              href="/student/login"
              className="text-sm font-semibold text-[#082C8B]"
            >
              Back to Login
            </Link>
          </p>

        </section>

      </main>
    );
  }

  // ==============================================
  // RESET PASSWORD FORM
  // ==============================================

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

      <section className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">

        <div className="mb-8 text-center">

          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#082C8B]">
            <Lock size={34} className="text-white" />
          </div>

          <p className="text-xs font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-5 text-2xl font-extrabold text-[#082C8B]">
            Reset Your Password
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            Create a new password for your existing student
            account. Your registered email will remain unchanged.
          </p>

        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="shrink-0" />
            {error}
          </div>
        )}

        {success ? (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">

            <CheckCircle2
              size={42}
              className="mx-auto mb-4 text-green-600"
            />

            <h2 className="font-bold text-green-800">
              Password Changed Successfully
            </h2>

            <p className="mt-3 text-sm leading-6 text-green-700">
              Your new password has been saved.
              Please sign in with your registered email
              address and your new password.
            </p>

          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">
                Registered Email
              </label>

              <input
                type="email"
                value={email}
                readOnly
                className="w-full rounded-xl border bg-gray-50 p-3 text-gray-600"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">
                New Password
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
                  placeholder="Create your new password"
                  className="w-full rounded-xl border border-gray-300 p-3 pl-10 pr-12 text-black"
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
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>

              </div>
            </div>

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
                placeholder="Confirm your new password"
                className="w-full rounded-xl border border-gray-300 p-3 text-black"
              />
            </div>

            <div className="rounded-xl bg-blue-50 p-4">

              <p className="text-xs font-bold text-[#082C8B]">
                Password requirements
              </p>

              <ul className="mt-2 space-y-1 text-xs leading-5 text-gray-600">
                <li>At least 10 characters.</li>
                <li>At least one uppercase letter.</li>
                <li>At least one number.</li>
              </ul>

            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#082C8B] p-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2
                    size={18}
                    className="mr-2 inline animate-spin"
                  />
                  Updating Password...
                </>
              ) : (
                "Save New Password"
              )}
            </button>

          </form>
        )}

        <footer className="mt-7 flex items-center justify-center gap-2 border-t pt-5 text-xs text-gray-400">
          <ShieldCheck
            size={17}
            className="text-[#12B6AE]"
          />
          Secure Password Recovery
        </footer>

      </section>

    </main>
  );
}
