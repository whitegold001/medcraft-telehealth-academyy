
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Search,
  Star,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  MessageSquareQuote,
  Loader2,
  X,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Testimonial = {
  id: string;
  student_name: string;
  programme: string | null;
  cohort: string | null;
  testimonial: string;
  photo_url: string | null;
  rating: number;
  status: string;
  created_at: string;
  updated_at: string | null;
  created_by: string | null;
};

type FormData = {
  student_name: string;
  programme: string;
  cohort: string;
  testimonial: string;
  photo_url: string;
  rating: number;
};

const emptyForm: FormData = {
  student_name: "",
  programme: "",
  cohort: "",
  testimonial: "",
  photo_url: "",
  rating: 5,
};

export default function TestimonialsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadTestimonials = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/admin/login";
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("student_testimonials")
        .select("*")
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;

      setTestimonials((data || []) as Testimonial[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load testimonials."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadTestimonials();
  }, [loadTestimonials]);

  function openNewForm() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function openEditForm(item: Testimonial) {
    setEditingId(item.id);

    setForm({
      student_name: item.student_name || "",
      programme: item.programme || "",
      cohort: item.cohort || "",
      testimonial: item.testimonial || "",
      photo_url: item.photo_url || "",
      rating: item.rating || 5,
    });

    setShowForm(true);
    setMessage("");
    setError("");
  }

  async function saveTestimonial(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      if (
        !form.student_name.trim() ||
        !form.programme.trim() ||
        !form.testimonial.trim()
      ) {
        throw new Error("Please complete all required fields.");
      }

      const payload = {
        student_name: form.student_name.trim(),
        programme: form.programme.trim(),
        cohort: form.cohort.trim() || null,
        testimonial: form.testimonial.trim(),
        photo_url: form.photo_url.trim() || null,
        rating: form.rating,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from("student_testimonials")
          .update(payload)
          .eq("id", editingId);

        if (updateError) throw updateError;

        setMessage("Testimonial updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("student_testimonials")
          .insert({
            ...payload,
            status: "draft",
            created_by: user.id,
          });

        if (insertError) throw insertError;

        setMessage("New testimonial saved as a draft.");
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadTestimonials();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save testimonial."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(item: Testimonial) {
    const newStatus =
      item.status?.toLowerCase() === "published"
        ? "draft"
        : "published";

    const confirmed = window.confirm(
      newStatus === "published"
        ? "Publish this student testimonial?"
        : "Move this testimonial back to drafts?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const { error: updateError } = await supabase
        .from("student_testimonials")
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);

      if (updateError) throw updateError;

      setMessage(
        newStatus === "published"
          ? "Testimonial published successfully."
          : "Testimonial moved to drafts."
      );

      await loadTestimonials();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update testimonial status."
      );
    }
  }

  async function deleteTestimonial(item: Testimonial) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete the testimonial from ${item.student_name}?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("student_testimonials")
        .delete()
        .eq("id", item.id);

      if (deleteError) throw deleteError;

      setMessage("Testimonial deleted successfully.");
      await loadTestimonials();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete testimonial."
      );
    }
  }

  const filteredTestimonials = testimonials.filter((item) => {
    const matchesSearch =
      item.student_name.toLowerCase().includes(search.toLowerCase()) ||
      (item.programme || "").toLowerCase().includes(search.toLowerCase()) ||
      (item.cohort || "").toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "all" ||
      item.status?.toLowerCase() === filter;

    return matchesSearch && matchesFilter;
  });

  const publishedCount = testimonials.filter(
    (item) => item.status?.toLowerCase() === "published"
  ).length;

  const draftCount = testimonials.filter(
    (item) => item.status?.toLowerCase() !== "published"
  ).length;

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-slate-900">

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-5 md:px-8">

          <Link
            href="/admin/dashboard"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#082C8B] transition hover:bg-blue-50"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft size={21} />
          </Link>

          <div>
            <h1 className="text-xl font-extrabold text-[#082C8B]">
              Student Testimonials
            </h1>
            <p className="text-xs text-slate-500">
              MedCraft Telehealth Academy Administration
            </p>
          </div>

          <div className="ml-auto hidden text-sm font-semibold text-[#12B6AE] md:block">
            MEDCRAFT ADMIN
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 md:px-8">

        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold text-[#12B6AE]">
              STUDENT SUCCESS STORIES
            </p>

            <h2 className="mt-2 text-3xl font-extrabold text-[#082C8B]">
              Manage Testimonials
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Add, edit, publish and manage student experiences.
            </p>
          </div>

          <button
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#082C8B] px-6 py-3 font-bold text-white shadow transition hover:bg-blue-900"
          >
            <Plus size={19} />
            Add Testimonial
          </button>
        </div>

        {message && (
          <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={20} />
            {message}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Total Testimonials</p>
              <MessageSquareQuote className="text-[#082C8B]" size={24} />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#082C8B]">
              {testimonials.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Published</p>
              <Eye className="text-green-600" size={24} />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-green-600">
              {publishedCount}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Drafts</p>
              <EyeOff className="text-amber-500" size={24} />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-amber-600">
              {draftCount}
            </p>
          </div>

        </div>

        {showForm && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg md:p-8">

            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-extrabold text-[#082C8B]">
                  {editingId ? "Edit Testimonial" : "Add Student Testimonial"}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {editingId
                    ? "Update the student's testimonial details."
                    : "New testimonials are saved as drafts."}
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close form"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={saveTestimonial} className="space-y-5">

              <div className="grid gap-5 md:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Student Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.student_name}
                    onChange={(e) =>
                      setForm({ ...form, student_name: e.target.value })
                    }
                    placeholder="Enter student's name"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-black outline-none placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Programme *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.programme}
                    onChange={(e) =>
                      setForm({ ...form, programme: e.target.value })
                    }
                    placeholder="e.g. Medical Virtual Assistant"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-black outline-none placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Cohort
                  </label>
                  <input
                    type="text"
                    value={form.cohort}
                    onChange={(e) =>
                      setForm({ ...form, cohort: e.target.value })
                    }
                    placeholder="e.g. October 2026 Cohort"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-black outline-none placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Student Photo URL
                  </label>
                  <input
                    type="url"
                    value={form.photo_url}
                    onChange={(e) =>
                      setForm({ ...form, photo_url: e.target.value })
                    }
                    placeholder="https://example.com/photo.jpg"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-black outline-none placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Use a publicly accessible image URL.
                  </p>
                </div>

              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-slate-800">
                  Student Testimonial *
                </label>
                <textarea
                  required
                  rows={5}
                  value={form.testimonial}
                  onChange={(e) =>
                    setForm({ ...form, testimonial: e.target.value })
                  }
                  placeholder="Enter the student's experience and feedback..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-black outline-none placeholder:text-slate-400 focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-3 block text-sm font-bold text-slate-800">
                  Student Rating
                </label>

                <div className="flex flex-wrap gap-2">
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setForm({ ...form, rating })}
                      className={`flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
                        form.rating === rating
                          ? "border-amber-400 bg-amber-50 text-amber-700"
                          : "border-slate-200 text-slate-500 hover:bg-slate-50"
                      }`}
                    >
                      <Star
                        size={15}
                        fill={form.rating === rating ? "currentColor" : "none"}
                      />
                      {rating}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-6 py-3 text-sm font-bold text-white hover:bg-blue-900 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    <Save size={18} />
                  )}
                  {saving ? "Saving..." : editingId ? "Update Testimonial" : "Save as Draft"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-300 px-6 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

              </div>
            </form>
          </div>
        )}

        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:flex-row">

          <div className="relative flex-1">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              size={18}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student, programme or cohort..."
              className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-black outline-none placeholder:text-slate-400 focus:border-[#12B6AE]"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-black outline-none focus:border-[#12B6AE]"
          >
            <option value="all">All Testimonials</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>

          <button
            onClick={loadTestimonials}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-[#082C8B] hover:bg-blue-50"
          >
            <RefreshCw size={17} />
            Refresh
          </button>

        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center">
            <Loader2 className="mx-auto animate-spin text-[#082C8B]" size={35} />
            <p className="mt-4 text-sm text-slate-500">
              Loading testimonials...
            </p>
          </div>
        ) : filteredTestimonials.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center">
            <MessageSquareQuote className="mx-auto text-slate-300" size={48} />
            <h3 className="mt-4 font-bold text-[#082C8B]">
              No Testimonials Found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Add a student testimonial to get started.
            </p>
            <button
              onClick={openNewForm}
              className="mt-5 rounded-xl bg-[#082C8B] px-5 py-3 text-sm font-bold text-white"
            >
              Add First Testimonial
            </button>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">

            {filteredTestimonials.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="p-6">

                  <div className="flex items-start gap-4">

                    {item.photo_url ? (
                      <img
                        src={item.photo_url}
                        alt={item.student_name}
                        className="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#082C8B]">
                        <ImageIcon size={25} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-[#082C8B]">
                        {item.student_name}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {item.programme}
                      </p>
                      {item.cohort && (
                        <p className="mt-1 text-xs text-slate-400">
                          {item.cohort}
                        </p>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                        item.status?.toLowerCase() === "published"
                          ? "bg-green-100 text-green-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {item.status || "Draft"}
                    </span>

                  </div>

                  <div className="mt-5 flex gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={16}
                        fill={star <= item.rating ? "currentColor" : "none"}
                      />
                    ))}
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-4">
                    <MessageSquareQuote className="mb-2 text-[#12B6AE]" size={20} />
                    <p className="text-sm leading-7 text-slate-700">
                      {item.testimonial}
                    </p>
                  </div>

                  <p className="mt-4 text-xs text-slate-400">
                    Added: {new Date(item.created_at).toLocaleDateString()}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-5">

                    <button
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-[#082C8B] hover:bg-blue-50"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    <button
                      onClick={() => updateStatus(item)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${
                        item.status?.toLowerCase() === "published"
                          ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
                          : "bg-green-50 text-green-700 hover:bg-green-100"
                      }`}
                    >
                      {item.status?.toLowerCase() === "published" ? (
                        <>
                          <EyeOff size={15} />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Eye size={15} />
                          Publish
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => deleteTestimonial(item)}
                      className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100"
                    >
                      <Trash2 size={15} />
                      Delete
                    </button>

                  </div>
                </div>
              </div>
            ))}

          </div>
        )}

        <div className="border-t border-slate-200 pt-6">
          <p className="text-xs text-slate-400">
     © 2026 MedCraft Telehealth Academy. All rights reserved.
          </p>
        </div>

      </div>
    </main>
  );
}
