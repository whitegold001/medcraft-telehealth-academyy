"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";


type Lesson = {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  video_url: string | null;
  pdf_url: string | null;
  lesson_type: string | null;
  lesson_number: number;
  duration_minutes: number | null;
  status: string;
  created_at: string;
};

function LessonsContent() {
  const supabase = createClient();
  const params = useParams();

  const courseId = params.courseId as string;
  const moduleId = params.moduleId as string;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [moduleTitle, setModuleTitle] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [lessonType, setLessonType] = useState("recorded");
  const [lessonNumber, setLessonNumber] = useState("1");
  const [duration, setDuration] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (moduleId) loadPage();
  }, [moduleId]);

  async function loadPage() {
    setLoading(true);

    const { data: module } = await supabase
      .from("course_modules")
      .select("title")
      .eq("id", moduleId)
      .single();

    if (module) setModuleTitle(module.title);

    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .eq("module_id", moduleId)
      .order("lesson_number", { ascending: true });

    if (error) {
      setMessage("Unable to load lessons: " + error.message);
    } else {
      setLessons(data || []);
    }

    setLoading(false);
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setVideoUrl("");
    setPdfUrl("");
    setLessonType("recorded");
    setLessonNumber(String(lessons.length + 1));
    setDuration("");
    setEditingId(null);
  }

  async function saveLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim()) {
      setMessage("Please enter a lesson title.");
      return;
    }

    setSaving(true);
    setMessage("");

    const lessonData = {
      module_id: moduleId,
      title: title.trim(),
      description: description.trim() || null,
      video_url: videoUrl.trim() || null,
      pdf_url: pdfUrl.trim() || null,
      lesson_type: lessonType,
      lesson_number: Math.max(1, Number(lessonNumber) || 1),
      duration_minutes: duration ? Math.max(1, Number(duration)) : null,
    };

    const result = editingId
      ? await supabase
          .from("lessons")
          .update(lessonData)
          .eq("id", editingId)
      : await supabase
          .from("lessons")
          .insert({
            ...lessonData,
            status: "draft",
          });

    if (result.error) {
      setMessage("Error saving lesson: " + result.error.message);
    } else {
      setMessage(
        editingId
          ? "Lesson updated successfully."
          : "Lesson created successfully."
      );
      resetForm();
      await loadPage();
    }

    setSaving(false);
  }

  function editLesson(lesson: Lesson) {
    setEditingId(lesson.id);
    setTitle(lesson.title);
    setDescription(lesson.description || "");
    setVideoUrl(lesson.video_url || "");
    setPdfUrl(lesson.pdf_url || "");
    setLessonType(lesson.lesson_type || "recorded");
    setLessonNumber(String(lesson.lesson_number));
    setDuration(
      lesson.duration_minutes === null
        ? ""
        : String(lesson.duration_minutes)
    );
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function changeStatus(lesson: Lesson) {
    const newStatus =
      lesson.status === "published" ? "draft" : "published";

    const { error } = await supabase
      .from("lessons")
      .update({ status: newStatus })
      .eq("id", lesson.id);

    if (error) {
      setMessage("Unable to update lesson: " + error.message);
    } else {
      setMessage(
        newStatus === "published"
          ? "Lesson published successfully."
          : "Lesson unpublished successfully."
      );
      await loadPage();
    }
  }

  async function deleteLesson(lesson: Lesson) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${lesson.title}"?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("lessons")
      .delete()
      .eq("id", lesson.id);

    if (error) {
      setMessage("Unable to delete lesson: " + error.message);
    } else {
      setMessage("Lesson deleted successfully.");
      await loadPage();
    }
  }

  const fieldClass =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#12B6AE]";

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <a
          href={`/admin/courses/${courseId}/modules`}
          className="mb-6 inline-block text-sm font-semibold text-[#082C8B] hover:underline"
        >
          ← Back to Modules
        </a>

        <header className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#12B6AE]">
            Course Management
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            Lessons Management
          </h1>
          <p className="mt-2 text-gray-600">
            Module: {moduleTitle || "Loading module..."}
          </p>
        </header>

        {message && (
          <div className="mb-5 rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-800">
            {message}
          </div>
        )}

        <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-bold text-[#082C8B]">
            {editingId ? "Edit Lesson" : "Add New Lesson"}
          </h2>

          <form onSubmit={saveLesson} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold">
                Lesson Title *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter lesson title"
                className={fieldClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Lesson Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what students will learn."
                className={fieldClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Lesson Type
              </label>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value)}
                className={fieldClass}
              >
                <option value="recorded">Recorded Lesson</option>
                <option value="live">Live Class</option>
                <option value="reading">Reading Material</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Video URL
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="Paste video link"
                className={fieldClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                PDF Learning Material URL
              </label>
              <input
                type="url"
                value={pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                placeholder="Paste PDF link"
                className={fieldClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Lesson Number
                </label>
                <input
                  type="number"
                  min="1"
                  value={lessonNumber}
                  onChange={(e) => setLessonNumber(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Duration (minutes)
                </label>
                <input
                  type="number"
                  min="1"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g. 45"
                  className={fieldClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#082C8B] px-6 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Lesson"
                    : "Save Lesson"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-bold text-[#082C8B]">
            Lessons ({lessons.length})
          </h2>

          {loading ? (
            <p className="text-gray-500">Loading lessons...</p>
          ) : lessons.length === 0 ? (
            <p className="rounded-lg bg-gray-50 p-5 text-gray-600">
              No lessons have been added to this module yet.
            </p>
          ) : (
            <div className="space-y-4">
              {lessons.map((lesson) => (
                <article
                  key={lesson.id}
                  className="rounded-lg border border-gray-200 p-5"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase text-[#12B6AE]">
                        Lesson {lesson.lesson_number}
                      </p>

                      <h3 className="mt-1 text-lg font-bold text-gray-900">
                        {lesson.title}
                      </h3>

                      <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">
                        {lesson.description || "No description provided."}
                      </p>

                      <p className="mt-2 text-sm text-gray-600">
                        Type: {lesson.lesson_type || "recorded"}
                        {lesson.duration_minutes
                          ? ` • ${lesson.duration_minutes} minutes`
                          : ""}
                      </p>

                      {lesson.video_url && (
                        <p className="mt-2 break-all text-sm text-[#082C8B]">
                          Video: {lesson.video_url}
                        </p>
                      )}

                      {lesson.pdf_url && (
                        <p className="mt-1 break-all text-sm text-[#082C8B]">
                          PDF: {lesson.pdf_url}
                        </p>
                      )}

                      <span className="mt-3 inline-block rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold capitalize text-gray-700">
                        {lesson.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-start gap-2">
                      <button
                        type="button"
                        onClick={() => editLesson(lesson)}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => changeStatus(lesson)}
                        className="rounded-lg bg-[#12B6AE] px-3 py-2 text-sm font-semibold text-white"
                      >
                        {lesson.status === "published"
                          ? "Unpublish"
                          : "Publish"}
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteLesson(lesson)}
                        className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
export default function LessonsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC] p-8">
          <div className="text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[#12B6AE]" />

            <p className="font-semibold text-[#082C8B]">
              Loading lessons...
            </p>
          </div>
        </main>
      }
    >
      <LessonsContent />
    </Suspense>
  );
}