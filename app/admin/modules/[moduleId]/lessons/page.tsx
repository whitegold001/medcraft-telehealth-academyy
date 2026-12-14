
"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  X,
  BookOpen,
  ArrowLeft,
  Video,
  FileText,
  Clock,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Lesson = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  content: string | null;
  video_url: string | null;
  duration_minutes: number | null;
  lesson_order: number;
  lesson_number: number;
  lesson_type: string;
  status: string;
  created_at: string;
};

function ModuleLessonsContent() {
  const params = useParams();
  const moduleId = params.moduleId as string;
  const supabase = createClient();

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [moduleTitle, setModuleTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    content: "",
    video_url: "",
    duration_minutes: "15",
    lesson_type: "recorded",
    status: "draft",
  });

  async function loadData() {
    setLoading(true);
    setMessage("");

    const { data: module, error: moduleError } = await supabase
      .from("course_modules")
      .select("title")
      .eq("id", moduleId)
      .single();

    if (moduleError) {
      setMessage("Unable to load module: " + moduleError.message);
    } else {
      setModuleTitle(module.title);
    }

    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .eq("module_id", moduleId)
      .order("lesson_order", { ascending: true });

    if (error) {
      setMessage("Unable to load lessons: " + error.message);
      setLessons([]);
    } else {
      setLessons((data || []) as Lesson[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (moduleId) {
      loadData();
    }
  }, [moduleId]);

  function resetForm() {
    setEditingId(null);

    setForm({
      title: "",
      description: "",
      content: "",
      video_url: "",
      duration_minutes: "15",
      lesson_type: "recorded",
      status: "draft",
    });

    setShowForm(false);
  }

  function openNewForm() {
    setEditingId(null);

    setForm({
      title: "",
      description: "",
      content: "",
      video_url: "",
      duration_minutes: "15",
      lesson_type: "recorded",
      status: "draft",
    });

    setShowForm(true);
  }

  function openEditForm(lesson: Lesson) {
    setEditingId(lesson.id);

    setForm({
      title: lesson.title,
      description: lesson.description || "",
      content: lesson.content || "",
      video_url: lesson.video_url || "",
      duration_minutes: String(lesson.duration_minutes || 15),
      lesson_type: lesson.lesson_type || "recorded",
      status: lesson.status || "draft",
    });

    setShowForm(true);
  }

  async function saveLesson(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
      setMessage("Please enter a lesson title.");
      return;
    }

    if (
      form.video_url.trim() &&
      !/^https?:\/\//i.test(form.video_url.trim())
    ) {
      setMessage("Please enter a valid video URL.");
      return;
    }

    setSaving(true);
    setMessage("");

    const lessonOrder = editingId
      ? lessons.find((lesson) => lesson.id === editingId)?.lesson_order || 1
      : lessons.length > 0
        ? Math.max(...lessons.map((lesson) => lesson.lesson_order)) + 1
        : 1;

    const payload = {
      module_id: moduleId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      content: form.content.trim() || null,
      video_url: form.video_url.trim() || null,
      duration_minutes: Math.max(
        1,
        Number(form.duration_minutes) || 15
      ),
      lesson_type: form.lesson_type,
      status: form.status,
      lesson_order: lessonOrder,
      lesson_number: lessonOrder,
      updated_at: new Date().toISOString(),
    };

    let error;

    if (editingId) {
      const result = await supabase
        .from("lessons")
        .update(payload)
        .eq("id", editingId);

      error = result.error;
    } else {
      const result = await supabase
        .from("lessons")
        .insert(payload);

      error = result.error;
    }

    if (error) {
      setMessage("Unable to save lesson: " + error.message);
    } else {
      setMessage(
        editingId
          ? "Lesson updated successfully."
          : "Lesson created successfully."
      );

      resetForm();
      await loadData();
    }

    setSaving(false);
  }

  async function deleteLesson(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this lesson? Related student progress records may prevent deletion."
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("lessons")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage("Unable to delete lesson: " + error.message);
    } else {
      setMessage("Lesson deleted successfully.");
      await loadData();
    }
  }

  async function toggleStatus(lesson: Lesson) {
    const newStatus =
      lesson.status === "published" ? "draft" : "published";

    const { error } = await supabase
      .from("lessons")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", lesson.id);

    if (error) {
      setMessage("Unable to update status: " + error.message);
    } else {
      setMessage("Lesson status updated successfully.");
      await loadData();
    }
  }

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-slate-900 md:p-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/admin/courses"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:underline"
        >
          <ArrowLeft size={17} />
          Back to Courses
        </Link>

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-[#082C8B] md:text-3xl">
              Lesson Management
            </h1>

            <p className="mt-2 text-slate-600">
              {moduleTitle || "Manage module lessons"}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {lessons.length} lesson(s) in this module
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadData}
              className="rounded-lg border border-slate-300 bg-white p-3 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={18} />
            </button>

            <button
              onClick={openNewForm}
              className="inline-flex items-center gap-2 rounded-lg bg-[#082C8B] px-5 py-3 font-semibold text-white hover:bg-blue-900"
            >
              <Plus size={18} />
              Add Lesson
            </button>
          </div>
        </div>

        {message && (
          <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-800">
            {message}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={saveLesson}
            className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#082C8B]">
                {editingId ? "Edit Lesson" : "Create New Lesson"}
              </h2>

              <button
                type="button"
                onClick={resetForm}
                className="text-slate-500 hover:text-red-600"
              >
                <X size={21} />
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Lesson Title *
                </label>

                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="Enter lesson title"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Lesson Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Briefly describe this lesson"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Lesson Content
                </label>

                <textarea
                  rows={8}
                  value={form.content}
                  onChange={(e) =>
                    setForm({ ...form, content: e.target.value })
                  }
                  placeholder="Enter lesson notes, learning materials, instructions and other educational content..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />

                <p className="mt-1 text-xs text-slate-500">
                  You can enter lesson notes and educational content here.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-semibold">
                  Video URL
                </label>

                <input
                  type="url"
                  value={form.video_url}
                  onChange={(e) =>
                    setForm({ ...form, video_url: e.target.value })
                  }
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Duration (Minutes)
                </label>

                <input
                  type="number"
                  min="1"
                  value={form.duration_minutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      duration_minutes: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Lesson Type
                </label>

                <select
                  value={form.lesson_type}
                  onChange={(e) =>
                    setForm({ ...form, lesson_type: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                >
                  <option value="recorded">Recorded Lesson</option>
                  <option value="live">Live Session</option>
                  <option value="reading">Reading Material</option>
                  <option value="practical">Practical Exercise</option>
                  <option value="assignment">Assignment</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Publication Status
                </label>

                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-black"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#082C8B] px-7 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Lesson"
                    : "Save Lesson"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-300 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="py-16 text-center text-slate-500">
            Loading lessons...
          </div>
        ) : lessons.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <BookOpen
              size={45}
              className="mx-auto mb-4 text-slate-300"
            />

            <h3 className="font-bold text-slate-800">
              No lessons available
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Create your first lesson for this module.
            </p>

            <button
              onClick={openNewForm}
              className="mt-5 rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white"
            >
              Add First Lesson
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {lessons.map((lesson) => (
              <article
                key={lesson.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#082C8B]">
                      <BookOpen size={23} />
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-900">
                        Lesson {lesson.lesson_number}: {lesson.title}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {lesson.description || "No description added"}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={14} />
                          {lesson.duration_minutes || 0} minutes
                        </span>

                        <span className="inline-flex items-center gap-1">
                          {lesson.lesson_type === "recorded" ? (
                            <Video size={14} />
                          ) : (
                            <FileText size={14} />
                          )}
                          {lesson.lesson_type}
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 font-semibold ${
                            lesson.status === "published"
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {lesson.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {lesson.video_url && (
                      <a
                        href={lesson.video_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-700"
                      >
                        <ExternalLink size={15} />
                        Video
                      </a>
                    )}

                    <button
                      onClick={() => toggleStatus(lesson)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                    >
                      {lesson.status === "published"
                        ? "Unpublish"
                        : "Publish"}
                    </button>

                    <button
                      onClick={() => openEditForm(lesson)}
                      className="rounded-lg border border-slate-300 p-2 hover:bg-slate-50"
                      title="Edit lesson"
                    >
                      <Edit size={17} />
                    </button>

                    <button
                      onClick={() => deleteLesson(lesson.id)}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                      title="Delete lesson"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default function ModuleLessonsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F7FAFC] p-8">
          <div className="mx-auto max-w-7xl py-16 text-center text-slate-500">
            Loading module lessons...
          </div>
        </main>
      }
    >
      <ModuleLessonsContent />
    </Suspense>
  );
}
