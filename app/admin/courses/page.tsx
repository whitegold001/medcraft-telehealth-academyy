
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const BUCKET_NAME = "site-media";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

type Course = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  status: string;
  created_at?: string;
  updated_at?: string;
  module_count?: number;
};

type MediaFile = {
  name: string;
  path: string;
  url: string;
};

const emptyForm = {
  title: "",
  description: "",
  thumbnail_url: "",
  status: "draft",
};

export default function CourseManagementPage() {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showMedia, setShowMedia] = useState(false);
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data, error: coursesError } = await supabase
        .from("courses")
        .select(
          "id, title, description, thumbnail_url, status, created_at, updated_at"
        )
        .order("created_at", { ascending: false });

      if (coursesError) throw coursesError;

      const courseRows = (data || []) as Course[];

      const { data: modules, error: modulesError } = await supabase
        .from("course_modules")
        .select("course_id");

      if (modulesError) {
        console.warn("Could not load course module counts:", modulesError);
      }

      const moduleCounts: Record<string, number> = {};

      (modules || []).forEach((module: { course_id: string }) => {
        moduleCounts[module.course_id] =
          (moduleCounts[module.course_id] || 0) + 1;
      });

      setCourses(
        courseRows.map((course) => ({
          ...course,
          module_count: moduleCounts[course.id] || 0,
        }))
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to load courses."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  function updateForm(field: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function startNewCourse() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function startEdit(course: Course) {
    setEditingId(course.id);
    setForm({
      title: course.title || "",
      description: course.description || "",
      thumbnail_url: course.thumbnail_url || "",
      status: course.status || "draft",
    });
    setMessage("");
    setError("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function saveCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    if (!form.title.trim()) {
      setError("Please enter a course title.");
      setSaving(false);
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      thumbnail_url: form.thumbnail_url.trim() || null,
      status: form.status,
      updated_at: new Date().toISOString(),
    };

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from("courses")
          .update(payload)
          .eq("id", editingId);

        if (updateError) throw updateError;

        setMessage("Course updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("courses")
          .insert(payload);

        if (insertError) throw insertError;

        setMessage("Course created successfully.");
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadCourses();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to save course."
      );
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(course: Course) {
    const nextStatus =
      course.status === "published" ? "draft" : "published";

    setError("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("courses")
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", course.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage(
      nextStatus === "published"
        ? "Course published successfully."
        : "Course moved to draft."
    );

    await loadCourses();
  }

  async function deleteCourse(course: Course) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${course.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("courses")
      .delete()
      .eq("id", course.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Course deleted successfully.");
    await loadCourses();
  }

  async function uploadThumbnail(file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("Image must not exceed 10MB.");
      return;
    }

    setUploading(true);

    try {
      const safeName = file.name
        .toLowerCase()
        .replace(/[^a-z0-9.-]/g, "-");

      const filePath = `courses/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

      const { data, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(data.path);

      if (!publicData.publicUrl) {
        throw new Error("Could not generate the image URL.");
      }

      setForm((previous) => ({
        ...previous,
        thumbnail_url: publicData.publicUrl,
      }));

      setMessage("Image uploaded. Save the course to keep this thumbnail.");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload the image."
      );
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function loadMediaLibrary() {
    setLoadingMedia(true);
    setError("");

    try {
      const { data, error: listError } = await supabase.storage
        .from(BUCKET_NAME)
        .list("courses", {
          limit: 100,
          sortBy: { column: "created_at", order: "desc" },
        });

      if (listError) throw listError;

      const files = ((data || []) as { name: string }[]).filter(
        (file) => file.name && !file.name.startsWith(".")
      );

      const formattedFiles: MediaFile[] = files.map((file) => {
        const path = `courses/${file.name}`;

        const { data: publicData } = supabase.storage
          .from(BUCKET_NAME)
          .getPublicUrl(path);

        return {
          name: file.name,
          path,
          url: publicData.publicUrl,
        };
      });

      setMediaFiles(formattedFiles);
      setShowMedia(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load course images."
      );
    } finally {
      setLoadingMedia(false);
    }
  }

  function selectMedia(file: MediaFile) {
    setForm((previous) => ({
      ...previous,
      thumbnail_url: file.url,
    }));

    setShowMedia(false);
    setMessage("Thumbnail selected. Save the course to apply it.");
  }

  const filteredCourses = courses.filter((course) => {
    const query = search.toLowerCase();

    return (
      course.title.toLowerCase().includes(query) ||
      (course.description || "").toLowerCase().includes(query) ||
      course.status.toLowerCase().includes(query)
    );
  });

  const publishedCount = courses.filter(
    (course) => course.status === "published"
  ).length;

  const draftCount = courses.filter(
    (course) => course.status !== "published"
  ).length;

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-4 text-gray-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Link
              href="/admin/dashboard"
              className="mb-3 inline-flex text-sm font-medium text-[#082C8B] hover:underline"
            >
              ← Back to Dashboard
            </Link>

            <h1 className="text-2xl font-bold text-[#082C8B] sm:text-3xl">
              Course Management
            </h1>

            <p className="mt-1 text-sm text-gray-600">
              Create, manage, publish and organise your training programmes.
            </p>
          </div>

          <button
            onClick={startNewCourse}
            className="rounded-lg bg-[#082C8B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#061f64]"
          >
            + Add New Course
          </button>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Courses</p>
            <p className="mt-2 text-3xl font-bold text-[#082C8B]">
              {courses.length}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Published Courses</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {publishedCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Draft Courses</p>
            <p className="mt-2 text-3xl font-bold text-orange-500">
              {draftCount}
            </p>
          </div>
        </div>

        {showForm && (
          <section className="mb-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-[#082C8B]">
                {editingId ? "Edit Course" : "Add New Course"}
              </h2>

              <button
                onClick={cancelForm}
                type="button"
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveCourse} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-800">
                  Course Title *
                </label>

                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(event) =>
                    updateForm("title", event.target.value)
                  }
                  placeholder="Enter course title"
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black placeholder:text-gray-500 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-800">
                  Course Description
                </label>

                <textarea
                  rows={5}
                  value={form.description}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                  placeholder="Describe what students will learn in this programme..."
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-black placeholder:text-gray-500 outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/20"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-800">
                  Course Thumbnail
                </label>

                <div className="mb-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="rounded-lg bg-[#082C8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#061f64] disabled:opacity-60"
                  >
                    {uploading ? "Uploading..." : "Upload New Image"}
                  </button>

                  <button
                    type="button"
                    onClick={loadMediaLibrary}
                    disabled={loadingMedia}
                    className="rounded-lg border border-[#12B6AE] px-4 py-2.5 text-sm font-semibold text-[#087f79] hover:bg-teal-50 disabled:opacity-60"
                  >
                    {loadingMedia ? "Loading..." : "Choose Existing Image"}
                  </button>

                  {form.thumbnail_url && (
                    <button
                      type="button"
                      onClick={() => updateForm("thumbnail_url", "")}
                      className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      Remove Thumbnail
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) =>
                    uploadThumbnail(event.target.files?.[0])
                  }
                />

                <p className="mb-3 text-xs text-gray-500">
                  Images are uploaded to the site-media bucket, in the courses
                  folder. Maximum file size: 10MB.
                </p>

                {form.thumbnail_url ? (
                  <div className="max-w-md overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-2">
                    <img
                      src={form.thumbnail_url}
                      alt="Course thumbnail preview"
                      className="h-48 w-full rounded-lg object-cover"
                    />
                    <p className="mt-2 break-all text-xs text-gray-500">
                      {form.thumbnail_url}
                    </p>
                  </div>
                ) : (
                  <div className="flex h-36 max-w-md items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-sm text-gray-500">
                    No course thumbnail selected
                  </div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-800">
                  Course Status
                </label>

                <select
                  value={form.status}
                  onChange={(event) =>
                    updateForm("status", event.target.value)
                  }
                  className="w-full max-w-md rounded-lg border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-[#12B6AE]"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-5">
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="rounded-lg bg-[#12B6AE] px-6 py-3 text-sm font-bold text-white hover:bg-[#0d9992] disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Course"
                      : "Save Course"}
                </button>

                <button
                  type="button"
                  onClick={cancelForm}
                  className="rounded-lg border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {showMedia && (
          <section className="mb-8 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#082C8B]">
                  Course Image Library
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Choose an image already uploaded to site-media/courses.
                </p>
              </div>

              <button
                onClick={() => setShowMedia(false)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
              >
                Close
              </button>
            </div>

            {mediaFiles.length === 0 ? (
              <p className="rounded-lg bg-gray-50 p-5 text-sm text-gray-600">
                No images were found in the courses folder yet. Upload a new
                image to add one.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {mediaFiles.map((file) => (
                  <button
                    type="button"
                    key={file.path}
                    onClick={() => selectMedia(file)}
                    className="overflow-hidden rounded-xl border border-gray-200 text-left transition hover:border-[#12B6AE] hover:shadow-md"
                  >
                    <img
                      src={file.url}
                      alt={file.name}
                      className="h-32 w-full bg-gray-100 object-cover"
                    />
                    <span className="block truncate p-3 text-xs font-medium text-gray-700">
                      {file.name}
                    </span>
                    <span className="block px-3 pb-3 text-xs font-semibold text-[#087f79]">
                      Select image
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#082C8B]">
                All Courses
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Manage your available training programmes.
              </p>
            </div>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search courses..."
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-black placeholder:text-gray-500 outline-none focus:border-[#12B6AE] sm:max-w-xs"
            />
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Loading courses...
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-gray-700">
                {courses.length === 0
                  ? "No courses have been created yet."
                  : "No courses match your search."}
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Create your first course using the Add New Course button.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredCourses.map((course) => (
                <article
                  key={course.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="h-28 w-full shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:w-40">
                    {course.thumbnail_url ? (
                      <img
                        src={course.thumbnail_url}
                        alt={course.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-gray-400">
                        No thumbnail
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-gray-900">
                        {course.title}
                      </h3>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          course.status === "published"
                            ? "bg-green-100 text-green-700"
                            : "bg-orange-100 text-orange-700"
                        }`}
                      >
                        {course.status === "published"
                          ? "Published"
                          : "Draft"}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm text-gray-600">
                      {course.description || "No description added."}
                    </p>

                    <p className="mt-2 text-xs text-gray-500">
                      {course.module_count || 0} course module(s)
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <button
                      onClick={() => startEdit(course)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => togglePublish(course)}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                        course.status === "published"
                          ? "border border-orange-300 text-orange-700 hover:bg-orange-50"
                          : "bg-green-600 text-white hover:bg-green-700"
                      }`}
                    >
                      {course.status === "published"
                        ? "Unpublish"
                        : "Publish"}
                    </button>

                    <button
                      onClick={() => deleteCourse(course)}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <p className="mt-6 text-center text-xs text-gray-400">
          MedCraft Telehealth Academy · Bridging Skills to Virtual Healthcare
        </p>
      </div>
    </main>
  );
}

