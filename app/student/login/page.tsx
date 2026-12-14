
"use client";

import {
  useMemo,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  GraduationCap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
  UserPlus,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export default function StudentLoginPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Enter your registration email and password.");
      return;
    }

    setLoading(true);

    try {
      // 1. Student enters the same email used during registration.

      const {
        data,
        error: loginError,
      } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (loginError || !data.user) {
        throw new Error(
          "Incorrect email or password. Please try again."
        );
      }

      // 2. Retrieve the corresponding student profile.

      const {
        data: profile,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select(
          "id, email, role, payment_status, enrollment_status"
        )
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !profile) {
        await supabase.auth.signOut();

        throw new Error(
          "Your student profile could not be found. Contact the academy."
        );
      }

      // 3. Ensure this is a student account.

      if (profile.role !== "student") {
        await supabase.auth.signOut();

        throw new Error(
          "This login page is for students only."
        );
      }

      // 4. Ensure profile email is the registered email.

      if (
        profile.email?.toLowerCase() !==
        normalizedEmail
      ) {
        await supabase.auth.signOut();

        throw new Error(
          "Your login email does not match your student registration."
        );
      }

      // 5. Require confirmed payment and active enrolment.

      if (
        profile.payment_status?.toLowerCase() !== "paid" ||
        profile.enrollment_status?.toLowerCase() !== "active"
      ) {
        await supabase.auth.signOut();

        throw new Error(
          "Your enrolment is not active. Contact MedCraft Telehealth Academy."
        );
      }

      setSuccess("Welcome back! Opening your student dashboard...");

      // 6. Redirect.

      router.replace("/student/dashboard");
      router.refresh();

    } catch (err) {
      console.error("Student login error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-4">

      <section className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">

        {/* BRAND */}

        <div className="mb-8 text-center">

          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#082C8B]">
            <GraduationCap
              size={36}
              className="text-white"
            />
          </div>

          <h1 className="text-2xl font-extrabold text-[#082C8B]">
            MEDCRAFT
          </h1>

          <p className="mt-1 text-xs font-bold tracking-wider text-[#12B6AE]">
            TELEHEALTH ACADEMY
          </p>

          <h2 className="mt-7 text-xl font-bold text-gray-800">
            Student Portal Login
          </h2>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            Sign in using the email address you used during
            registration and the password you created.
          </p>

        </div>

        {/* ERROR */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle
              size={19}
              className="mt-0.5 shrink-0"
            />
            <p>{error}</p>
          </div>
        )}

        {/* SUCCESS */}

        {success && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <ShieldCheck size={19} />
            <p>{success}</p>
          </div>
        )}

        {/* FORM */}

        <form
          onSubmit={handleLogin}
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

          <div>

            <div className="mb-2 flex items-center justify-between gap-2">

              <label className="text-sm font-bold text-gray-700">
                Password
              </label>

              <Link
                href="/student/forgot-password"
                className="text-xs font-bold text-[#082C8B] hover:text-[#12B6AE]"
              >
                Forgot Password?
              </Link>

            </div>

            <div className="relative">

              <Lock
                size={18}
                className="absolute left-3 top-3.5 text-gray-400"
              />

              <input
                required
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter your password"
                className="w-full rounded-xl border border-gray-300 p-3 pl-10 pr-12 text-black outline-none focus:border-[#12B6AE]"
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword(!showPassword)
                }
                aria-label="Toggle password visibility"
                className="absolute right-3 top-3.5 text-gray-400"
              >
                {showPassword
                  ? <EyeOff size={19} />
                  : <Eye size={19} />}
              </button>

            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-4 font-bold text-white transition hover:bg-[#12B6AE] disabled:opacity-50"
          >

            {loading ? (
              <>
                <Loader2
                  size={19}
                  className="animate-spin"
                />
                Signing In...
              </>
            ) : (
              <>
                Sign In to Student Portal
                <ArrowRight size={18} />
              </>
            )}

          </button>

        </form>

        {/* REGISTRATION */}

        <div className="mt-7 border-t border-gray-100 pt-6 text-center">

          <p className="text-sm text-gray-500">
            New to MedCraft?
          </p>

          <Link
            href="/register"
            className="mt-3 inline-flex items-center gap-2 font-bold text-[#082C8B] hover:text-[#12B6AE]"
          >
            <UserPlus size={17} />
            Register for Next Cohort
          </Link>

        </div>

        {/* WEBSITE */}

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-gray-400 hover:text-[#082C8B]"
          >
            Return to Academy Website
          </Link>
        </div>

        <footer className="mt-7 flex items-center justify-center gap-2 border-t border-gray-100 pt-5 text-xs text-gray-400">
          <ShieldCheck
            size={17}
            className="text-[#12B6AE]"
          />
          Secure Student Authentication
        </footer>

      </section>

    </main>
  );
}
