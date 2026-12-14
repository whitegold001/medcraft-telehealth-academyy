
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  Camera,
  Save,
  Loader2,
  ArrowLeft,
  Mail,
  Phone,
  BookOpen,
  GraduationCap,
  CheckCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  programme: string | null;
  cohort_id: string | null;
  payment_status: string | null;
  enrollment_status: string | null;
  profile_photo_url: string | null;
};

export default function StudentProfilePage() {
  const supabase = createClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState("");
  const [cohortName, setCohortName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      window.location.href = "/login";
      return;
    }

    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileError || !data) {
      setError(profileError?.message || "Profile not found.");
      setLoading(false);
      return;
    }

    const student = data as Profile;

    setProfile(student);
    setName(student.full_name || "");
    setPhone(student.phone || "");
    setPhoto(student.profile_photo_url || "");

    if (student.cohort_id) {
      const { data: cohort } = await supabase
        .from("cohorts")
        .select("name")
        .eq("id", student.cohort_id)
        .maybeSingle();

      setCohortName(cohort?.name || "");
    }

    setLoading(false);
  }

  async function uploadPhoto(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file || !profile) return;

    setError("");
    setMessage("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPG, PNG and WebP images are accepted.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image must not exceed 5MB.");
      return;
    }

    setUploading(true);

    let uploadedPath = "";

    try {
      const extension =
        file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
          ? "webp"
          : "jpg";

      uploadedPath =
        `${profile.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("student-photos")
        .upload(uploadedPath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("student-photos")
        .getPublicUrl(uploadedPath);

      const imageUrl = urlData.publicUrl;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ profile_photo_url: imageUrl })
        .eq("id", profile.id);

      if (updateError) throw updateError;

      setPhoto(imageUrl);
      setMessage("Profile photo uploaded successfully.");
    } catch (err) {
      console.error(err);

      if (uploadedPath) {
        await supabase.storage
          .from("student-photos")
          .remove([uploadedPath]);
      }

      setError(
        err instanceof Error ? err.message : "Photo upload failed."
      );
    } finally {
      setUploading(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();

    if (!profile) return;

    setSaving(true);
    setMessage("");
    setError("");

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        full_name: name.trim(),
        phone: phone.trim(),
      })
      .eq("id", profile.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      setMessage("Your profile has been updated.");
      setProfile({
        ...profile,
        full_name: name.trim(),
        phone: phone.trim(),
      });
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
        <Loader2 className="animate-spin text-[#082C8B]" size={35} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] p-8 text-center">
        <p className="text-red-600">{error || "Profile unavailable."}</p>
        <Link href="/student/dashboard" className="mt-4 inline-block text-[#082C8B]">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-gray-900 sm:px-8">
      <div className="mx-auto max-w-4xl">

        <Link
          href="/student/dashboard"
          className="mb-7 inline-flex items-center gap-2 font-semibold text-[#082C8B]"
        >
          <ArrowLeft size={18} />
          Student Dashboard
        </Link>

        <header className="mb-8">
          <p className="font-bold uppercase tracking-wider text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
            My Profile
          </h1>
          <p className="mt-2 text-gray-600">
            Manage your personal information and profile photo.
          </p>
        </header>

        {message && (
          <div className="mb-5 flex items-center gap-2 rounded-lg bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle size={18} />
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="mb-6 rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-bold text-[#082C8B]">
            Profile Photograph
          </h2>

          <div className="flex flex-col items-center gap-6 sm:flex-row">
            {photo ? (
              <img
                src={photo}
                alt="Student profile"
                className="h-32 w-32 rounded-full border-4 border-blue-50 object-cover"
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-full bg-blue-50">
                <User size={55} className="text-[#082C8B]" />
              </div>
            )}

            <div>
              <p className="font-bold text-gray-900">
                {name || "Student"}
              </p>
              <p className="mt-1 text-sm text-gray-500">
                JPG, PNG or WebP. Maximum 5MB.
              </p>

              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  <Camera size={18} />
                )}
                {uploading ? "Uploading..." : photo ? "Change Photo" : "Upload Photo"}
              </button>

              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={uploadPhoto}
                className="hidden"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-bold text-[#082C8B]">
            Personal Information
          </h2>

          <form onSubmit={saveProfile} className="space-y-5">

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 text-gray-400" size={19} />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 pl-11 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-3.5 text-gray-400" size={19} />
                <input
                  value={profile.email || ""}
                  disabled
                  className="w-full rounded-lg border border-gray-200 bg-gray-100 p-3 pl-11 text-gray-600"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-3.5 text-gray-400" size={19} />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-3 pl-11 text-black"
                />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Programme
                </label>
                <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3">
                  <BookOpen size={19} className="text-[#082C8B]" />
                  <span className="text-sm">{profile.programme || "Not assigned"}</span>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Cohort
                </label>
                <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3">
                  <GraduationCap size={19} className="text-[#12B6AE]" />
                  <span className="text-sm">{cohortName || "Not assigned"}</span>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-blue-50 p-4">
                <p className="text-xs font-semibold text-gray-500">Payment Status</p>
                <p className="mt-1 font-bold capitalize text-[#082C8B]">
                  {profile.payment_status || "Not recorded"}
                </p>
              </div>

              <div className="rounded-lg bg-teal-50 p-4">
                <p className="text-xs font-semibold text-gray-500">Enrolment Status</p>
                <p className="mt-1 font-bold capitalize text-teal-800">
                  {profile.enrollment_status || "Not recorded"}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-[#082C8B] px-6 py-3 font-bold text-white disabled:opacity-50"
            >
              {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
              {saving ? "Saving..." : "Save Changes"}
            </button>

          </form>
        </section>
      </div>
    </main>
  );
}
