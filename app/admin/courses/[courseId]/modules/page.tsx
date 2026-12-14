
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Course = {
  id: string;
  title: string;
};

type Cohort = {
  id: string;
  name: string;
};

type Module = {
  id: string;
  course_id: string;
  cohort_id: string | null;
  title: string;
  description: string | null;
  module_number: number;
  module_order: number;
  status: string;
  created_at: string | null;
};

const initialForm = {
  title: "",
  description: "",
  cohort_id: "",
  module_number: "1",
  module_order: "1",
  status: "draft",
};
function CourseModulesContent() {
  const params = useParams();
  const courseId = params.courseId as string;

  const supabase = createClient();

  const [course, setCourse] = useState<Course | null>(null);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [modules, setModules] = useState<Module[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState(initialForm);

  async function loadData() {
    setLoading(true);

    const [courseResult, cohortResult, moduleResult] =
      await Promise.all([
        supabase
          .from("courses")
          .select("id,title")
          .eq("id", courseId)
          .single(),

        supabase
          .from("cohorts")
          .select("id,name")
          .order("name"),

        supabase
          .from("course_modules")
          .select("*")
          .eq("course_id", courseId)
          .order("module_order", { ascending: true }),
      ]);

    if (courseResult.error) {
      alert("Unable to load course: " + courseResult.error.message);
    } else {
      setCourse(courseResult.data);
    }

    if (cohortResult.error) {
      alert("Unable to load cohorts: " + cohortResult.error.message);
    } else {
      setCohorts(cohortResult.data || []);
    }

    if (moduleResult.error) {
      alert("Unable to load modules: " + moduleResult.error.message);
    } else {
      setModules(moduleResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (courseId) {
      loadData();
    }
  }, [courseId]);

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  }

  function openNewModule() {
    setEditingId(null);

    setForm({
      ...initialForm,
      module_number: String(modules.length + 1),
      module_order: String(modules.length + 1),
    });

    setShowForm(true);
  }

  function editModule(item: Module) {
    setEditingId(item.id);

    setForm({
      title: item.title,
      description: item.description || "",
      cohort_id: item.cohort_id || "",
      module_number: String(item.module_number),
      module_order: String(item.module_order),
      status: item.status || "draft",
    });

    setShowForm(true);
  }

  async function saveModule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
      alert("Please enter a module title.");
      return;
    }

    const moduleNumber = Number(form.module_number);
    const moduleOrder = Number(form.module_order);

    if (
      !Number.isInteger(moduleNumber) ||
      !Number.isInteger(moduleOrder) ||
      moduleNumber < 1 ||
      moduleOrder < 1
    ) {
      alert("Module number and order must be positive whole numbers.");
      return;
    }

    setSaving(true);

    const payload = {
      course_id: courseId,
      cohort_id: form.cohort_id || null,
      title: form.title.trim(),
      description: form.description.trim() || null,
      module_number: moduleNumber,
      module_order: moduleOrder,
      status: form.status,
      updated_at: new Date().toISOString(),
    };

    const result = editingId
      ? await supabase
          .from("course_modules")
          .update(payload)
          .eq("id", editingId)
          .eq("course_id", courseId)
      : await supabase
          .from("course_modules")
          .insert(payload);

    if (result.error) {
      alert("Unable to save module: " + result.error.message);
    } else {
      alert("Module saved successfully.");
      resetForm();
      await loadData();
    }

    setSaving(false);
  }

  async function deleteModule(id: string) {
    const confirmed = confirm(
      "Are you sure you want to delete this module?"
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("course_modules")
      .delete()
      .eq("id", id)
      .eq("course_id", courseId);

    if (error) {
      alert("Unable to delete module: " + error.message);
    } else {
      alert("Module deleted successfully.");
      await loadData();
    }
  }

  async function toggleStatus(item: Module) {
    const newStatus =
      item.status === "published" ? "draft" : "published";

    const { error } = await supabase
      .from("course_modules")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("course_id", courseId);

    if (error) {
      alert(error.message);
    } else {
      await loadData();
    }
  }

  const publishedCount = modules.filter(
    (item) => item.status === "published"
  ).length;

  return (
    <main className="min-h-screen bg-[#F7FAFC] px-4 py-8 text-slate-900 md:px-8">
      <div className="mx-auto max-w-7xl">

        <Link
          href={`/admin/courses/${courseId}`}
          className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-[#082C8B] hover:text-[#12B6AE]"
        >
          ← Back to Course
        </Link>

        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[2px] text-[#12B6AE]">
              Academic Management
            </p>

            <h1 className="text-3xl font-extrabold text-[#082C8B]">
              Course Modules
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {course?.title || "Manage your course modules and learning structure."}
            </p>
          </div>

          <button
            onClick={openNewModule}
            className="rounded-xl bg-[#082C8B] px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-[#12B6AE] hover:text-[#062D4C]"
          >
            + Add New Module
          </button>
        </div>

        <div className="mb-8 grid gap-5 sm:grid-cols-3">

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Total Modules</p>
            <h2 className="mt-3 text-3xl font-extrabold text-[#082C8B]">
              {modules.length}
            </h2>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Published Modules</p>
            <h2 className="mt-3 text-3xl font-extrabold text-emerald-600">
              {publishedCount}
            </h2>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Draft Modules</p>
            <h2 className="mt-3 text-3xl font-extrabold text-amber-500">
              {modules.length - publishedCount}
            </h2>
          </div>

        </div>

        {showForm && (
          <form
            onSubmit={saveModule}
            className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
          >
            <div className="mb-7 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-[#082C8B]">
                  {editingId ? "Edit Module" : "Create New Module"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the details of this learning module.
                </p>
              </div>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg px-3 py-2 text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2">

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-bold">
                  Module Title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="e.g. Introduction to Virtual Healthcare"
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-bold">
                  Module Description
                </label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Describe what students will learn in this module."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black outline-none focus:border-[#12B6AE] focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold">
                  Assign Cohort
                </label>
                <select
                  value={form.cohort_id}
                  onChange={(e) =>
                    setForm({ ...form, cohort_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                >
                  <option value="">All Cohorts</option>
                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold">
                  Module Number
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.module_number}
                  onChange={(e) =>
                    setForm({ ...form, module_number: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold">
                  Display Order
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.module_order}
                  onChange={(e) =>
                    setForm({ ...form, module_order: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Determines the order modules appear to students.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold">
                  Publication Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-black"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#082C8B] px-7 py-3.5 font-bold text-white hover:bg-[#12B6AE] hover:text-[#062D4C] disabled:opacity-50"
              >
                {saving ? "Saving..." : editingId ? "Update Module" : "Save Module"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-300 px-7 py-3.5 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm md:p-8">

          <div className="mb-7 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-[#082C8B]">
                Learning Modules
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage the structure and availability of your modules.
              </p>
            </div>

            <button
              onClick={loadData}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500">
              Loading course modules...
            </div>
          ) : modules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-16 text-center">
              <div className="mb-4 text-4xl">📚</div>
              <h3 className="font-bold text-[#082C8B]">
                No modules created yet
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Start building your course by adding the first module.
              </p>
              <button
                onClick={openNewModule}
                className="mt-5 rounded-lg bg-[#082C8B] px-6 py-3 text-sm font-bold text-white"
              >
                Create First Module
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {modules.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-5 transition hover:border-[#12B6AE] hover:shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">

                    <div className="flex gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-extrabold text-[#082C8B]">
                        {item.module_number}
                      </div>

                      <div>
                        <h3 className="font-bold text-slate-900">
                          {item.title}
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                          Display order: {item.module_order}
                        </p>

                        {item.description && (
                          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                            {item.description}
                          </p>
                        )}

                        <span
                          className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                            item.status === "published"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {item.status || "draft"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/courses/${courseId}/modules/${item.id}/lessons`}
                        className="rounded-lg bg-[#082C8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12B6AE] hover:text-[#062D4C]"
                      >
                        Manage Lessons
                      </Link>

                      <button
                        onClick={() => toggleStatus(item)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                      >
                        {item.status === "published" ? "Unpublish" : "Publish"}
                      </button>

                      <button
                        onClick={() => editModule(item)}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteModule(item.id)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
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
export default function CourseModulesPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFC]">
          <div className="text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#082C8B] border-t-transparent" />
            <p className="font-semibold text-[#082C8B]">
              Loading course modules...
            </p>
          </div>
        </main>
      }
    >
      <CourseModulesContent />
    </Suspense>
  );
}