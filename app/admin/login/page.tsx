"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) throw loginError;

      if (!data.user) {
        throw new Error("Unable to verify your account.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      const allowedRoles = [
        "super_admin",
        "content_manager",
        "course_manager",
        "student_manager",
      ];

      if (!profile || !allowedRoles.includes(profile.role)) {
        await supabase.auth.signOut();
        throw new Error(
          "Access denied. Your account is not authorised to access the administration portal."
        );
      }

      router.replace("/admin/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          {/* OFFICIAL MEDCRAFT LOGO */}
          <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-2xl bg-white p-2 shadow-md">
            <Image
              src="/images/medcraft-logo.png"
              alt="MedCraft Telehealth Academy Logo"
              width={100}
              height={100}
              priority
              className="h-full w-full object-contain"
            />
          </div>

          <h1 className="text-3xl font-extrabold text-[#082C8B]">MedCraft</h1>

          <p className="mt-1 text-sm font-semibold tracking-wider text-[#12B6AE]">
            TELEHEALTH ACADEMY
          </p>

          <p className="mt-5 text-sm text-slate-500">Administration Portal</p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl md:p-9">
          <h2 className="text-2xl font-extrabold text-[#082C8B]">
            Admin Sign In
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Sign in to manage your academy platform.
          </p>

          {error && (
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                Email Address
              </label>

              <div className="relative">
                <Mail
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={19}
                />

                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your admin email"
                  required
                  autoComplete="username"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-12 pr-4 text-sm text-black outline-none transition placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                Password
              </label>

              <div className="relative">
                <LockKeyhole
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={19}
                />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-12 pr-12 text-sm text-black outline-none transition placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#082C8B]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#082C8B] px-6 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={19} />
                  Verifying Account...
                </>
              ) : (
                "Sign In to Admin Portal"
              )}
            </button>
          </form>

          <div className="mt-7 border-t border-slate-100 pt-6 text-center">
            <Link
              href="/"
              className="text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
            >
              Return to Main Website
            </Link>
          </div>
        </div>

        <p className="mt-7 text-center text-xs text-slate-400">
          © {year ?? ""} MedCraft Telehealth Academy. All rights reserved.
        </p>
      </div>
    </main>
  );
}