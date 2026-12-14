"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";

type StudentProfile = {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  programme: string | null;
  role: string;
};

type Preferences = {
  email_notifications: boolean;
  live_class_notifications: boolean;
  academy_announcements: boolean;
  assessment_updates: boolean;
  certificate_updates: boolean;
};

type AccountResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  profile?: StudentProfile;
  preferences?: Preferences;
};

const DEFAULT_PREFERENCES: Preferences = {
  email_notifications: true,
  live_class_notifications: true,
  academy_announcements: true,
  assessment_updates: true,
  certificate_updates: true,
};

const preferenceOptions: {
  key: keyof Preferences;
  title: string;
  description: string;
}[] = [
  {
    key: "email_notifications",
    title: "Email notifications",
    description: "Allow the academy to send account and programme updates by email.",
  },
  {
    key: "live_class_notifications",
    title: "Live class alerts",
    description: "Receive updates when your instructor starts or ends a Zoom class.",
  },
  {
    key: "academy_announcements",
    title: "Academy announcements",
    description: "Receive important notices and cohort announcements.",
  },
  {
    key: "assessment_updates",
    title: "Assessment updates",
    description: "Receive updates about assessments, submissions and results.",
  },
  {
    key: "certificate_updates",
    title: "Certificate updates",
    description: "Receive notifications when certificate records are issued or updated.",
  },
];

export default function StudentAccountSettingsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        router.replace("/student/login");
        return;
      }

      const response = await fetch("/api/student/account-settings", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      if (response.status === 401) {
        router.replace("/student/login");
        return;
      }

      const result = (await response.json()) as AccountResponse;
      if (!response.ok || !result.success || !result.profile) {
        throw new Error(result.error || "Unable to load your account.");
      }

      setProfile(result.profile);
      setFullName(result.profile.full_name || "");
      setPhone(result.profile.phone || "");
      setPreferences({
        ...DEFAULT_PREFERENCES,
        ...(result.preferences || {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your account settings.");
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  async function getAccessToken() {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      router.replace("/student/login");
      throw new Error("Your session has expired. Please sign in again.");
    }

    return session.access_token;
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const cleanedName = fullName.trim();
    const cleanedPhone = phone.trim();

    if (!cleanedName) {
      setError("Please enter your full name.");
      return;
    }
    if (cleanedName.length > 120 || cleanedPhone.length > 30) {
      setError("Please check the length of your name or phone number.");
      return;
    }

    setSavingProfile(true);
    try {
      const token = await getAccessToken();
      const response = await fetch("/api/student/account-settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          profile: {
            full_name: cleanedName,
            phone: cleanedPhone,
          },
        }),
      });

      const result = (await response.json()) as AccountResponse;
      if (!response.ok || !result.success || !result.profile) {
        throw new Error(result.error || "Unable to save your profile.");
      }

      setProfile((previous) => previous ? { ...previous, ...result.profile! } : result.profile!);
      setFullName(result.profile.full_name || cleanedName);
      setPhone(result.profile.phone || cleanedPhone);
      setSuccess("Your profile details have been saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePreferences() {
    setError("");
    setSuccess("");
    setSavingPreferences(true);

    try {
      const token = await getAccessToken();
      const response = await fetch("/api/student/account-settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ preferences }),
      });

      const result = (await response.json()) as AccountResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to save your preferences.");
      }

      if (result.preferences) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...result.preferences });
      }
      setSuccess("Your notification preferences have been saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save preferences.");
    } finally {
      setSavingPreferences(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!profile?.email) {
      setError("Your account email could not be confirmed. Refresh this page and try again.");
      return;
    }
    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (newPassword.length < 10) {
      setError("Your new password must contain at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Your new password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Your new password must be different from your current password.");
      return;
    }

    setChangingPassword(true);
    try {
      // Reauthenticate first, then use the signed-in Supabase Auth session
      // to update the password. Passwords are never sent to our API route.
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: profile.email,
        password: currentPassword,
      });

      if (reauthError) {
        throw new Error("Your current password is incorrect. Please try again.");
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        throw new Error(updateError.message || "Unable to update your password.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Your password has been changed successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to change your password.");
    } finally {
      setChangingPassword(false);
    }
  }

  function togglePreference(key: keyof Preferences) {
    setPreferences((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] px-4">
        <div className="text-center">
          <Loader2 size={40} className="mx-auto animate-spin text-[#082C8B]" />
          <p className="mt-4 text-sm font-semibold text-[#082C8B]">Loading your account settings...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/student/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] transition hover:text-[#12B6AE]"
        >
          <ArrowLeft size={17} /> Student Dashboard
        </Link>

        <header className="mb-8 overflow-hidden rounded-3xl bg-[#082C8B] shadow-lg">
          <div className="relative p-7 sm:p-9">
            <div className="absolute -right-12 -top-16 h-56 w-56 rounded-full bg-[#12B6AE]/20 blur-3xl" />
            <div className="relative flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white">
                <UserRound size={28} />
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-200">Student Portal</p>
                <h1 className="mt-1 text-3xl font-extrabold text-white sm:text-4xl">Profile & Settings</h1>
                <p className="mt-2 text-sm text-blue-100">Manage your personal details, password and communication preferences.</p>
              </div>
            </div>
          </div>
        </header>

        {error && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div role="status" className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.75fr)]">
          <div className="space-y-6">
            {/* PERSONAL INFORMATION */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-3 text-[#082C8B]"><UserRound size={21} /></div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#082C8B]">Personal information</h2>
                  <p className="mt-1 text-xs text-slate-500">Update the contact details shown on your student account.</p>
                </div>
              </div>

              <form onSubmit={saveProfile} className="space-y-5">
                <div>
                  <label htmlFor="student-full-name" className="mb-2 block text-sm font-bold text-slate-700">Full name</label>
                  <input
                    id="student-full-name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    maxLength={120}
                    required
                    autoComplete="name"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label htmlFor="student-email" className="mb-2 block text-sm font-bold text-slate-700">Email address</label>
                  <div className="relative">
                    <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="student-email"
                      value={profile?.email || ""}
                      readOnly
                      className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-500 outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">Your login email is managed by the academy authentication system.</p>
                </div>

                <div>
                  <label htmlFor="student-phone" className="mb-2 block text-sm font-bold text-slate-700">Phone number</label>
                  <div className="relative">
                    <Phone size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="student-phone"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      maxLength={30}
                      autoComplete="tel"
                      placeholder="Enter your phone number"
                      className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="student-programme" className="mb-2 block text-sm font-bold text-slate-700">Enrolled programme</label>
                  <input
                    id="student-programme"
                    value={profile?.programme || "Not assigned"}
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#061F69] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {savingProfile ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
                  {savingProfile ? "Saving profile..." : "Save profile changes"}
                </button>
              </form>
            </section>

            {/* PASSWORD */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-amber-50 p-3 text-amber-700"><LockKeyhole size={21} /></div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#082C8B]">Change password</h2>
                  <p className="mt-1 text-xs text-slate-500">Confirm your current password before choosing a new one.</p>
                </div>
              </div>

              <form onSubmit={changePassword} className="space-y-4">
                <div>
                  <label htmlFor="current-password" className="mb-2 block text-sm font-bold text-slate-700">Current password</label>
                  <div className="relative">
                    <input
                      id="current-password"
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                    />
                    <button type="button" onClick={() => setShowCurrentPassword((value) => !value)} aria-label={showCurrentPassword ? "Hide current password" : "Show current password"} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                      {showCurrentPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="new-password" className="mb-2 block text-sm font-bold text-slate-700">New password</label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      autoComplete="new-password"
                      minLength={10}
                      required
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                    />
                    <button type="button" onClick={() => setShowNewPassword((value) => !value)} aria-label={showNewPassword ? "Hide new password" : "Show new password"} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                      {showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">Use at least 10 characters. A unique password is recommended.</p>
                </div>

                <div>
                  <label htmlFor="confirm-password" className="mb-2 block text-sm font-bold text-slate-700">Confirm new password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={10}
                    required
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={changingPassword}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#082C8B] px-5 py-3.5 text-sm font-bold text-[#082C8B] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {changingPassword ? <Loader2 size={17} className="animate-spin" /> : <KeyRound size={17} />}
                  {changingPassword ? "Updating password..." : "Update password"}
                </button>
              </form>
            </section>
          </div>

          {/* PREFERENCES */}
          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-teal-50 p-3 text-[#12B6AE]"><Bell size={21} /></div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#082C8B]">Notification preferences</h2>
                  <p className="mt-1 text-xs text-slate-500">Choose the updates you prefer to receive.</p>
                </div>
              </div>

              <div className="space-y-5">
                {preferenceOptions.map((option) => (
                  <label key={option.key} className="flex cursor-pointer items-start justify-between gap-4">
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-slate-800">{option.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-slate-500">{option.description}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={preferences[option.key]}
                      onChange={() => togglePreference(option.key)}
                      className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 accent-[#12B6AE]"
                    />
                  </label>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void savePreferences()}
                disabled={savingPreferences}
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#12B6AE] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0E948D] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingPreferences ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
                {savingPreferences ? "Saving preferences..." : "Save preferences"}
              </button>
              <p className="mt-3 text-[11px] leading-5 text-slate-400">
                These choices are saved to your MedCraft account. Notification and email delivery workflows must use the saved preferences to apply them to outgoing messages.
              </p>
            </section>

            <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck size={22} className="mt-0.5 shrink-0 text-[#082C8B]" />
                <div>
                  <h3 className="font-extrabold text-[#082C8B]">Account security</h3>
                  <p className="mt-2 text-xs leading-5 text-blue-900">
                    Your profile changes are tied to your signed-in student account. Password changes are handled by Supabase Authentication; your password is not stored in the MedCraft profiles table.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Account email</p>
              <p className="mt-2 break-all text-sm font-semibold text-[#082C8B]">{profile?.email || "Not available"}</p>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                To change your login email, use the academy's verified email-change process or contact support. This page keeps the login email read-only to avoid changing profile records without confirming the new address.
              </p>
            </section>
          </aside>
        </div>

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-sm font-bold text-[#082C8B]">MedCraft Telehealth Academy</p>
            <p className="mt-1 text-xs text-slate-400">Bridging Skills to Virtual Healthcare</p>
          </div>
          <button type="button" onClick={() => void loadAccount()} className="inline-flex items-center gap-2 text-xs font-semibold text-[#082C8B] hover:text-[#12B6AE]">
            <RefreshCw size={14} /> Refresh account details
          </button>
        </footer>
      </div>
    </main>
  );
}

