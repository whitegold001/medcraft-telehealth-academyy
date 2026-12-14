
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Course = {
  id: string;
  title: string;
};

type Cohort = {
  id: string;
  name: string;
  course_id: string | null;
  start_date: string | null;
  end_date: string | null;
  capacity: number | null;
  instructor_name: string | null;
  description: string | null;
  status: string;
  created_at: string;
};

const emptyForm = {
  name: "",
  course_id: "",
  start_date: "",
  end_date: "",
  capacity: "30",
  instructor_name: "",
  description: "",
  status: "upcoming",
};

export default function CohortsPage() {
  const supabase = createClient();

  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setMessage("");

    const [cohortResult, courseResult] = await Promise.all([
      supabase.from("cohorts").select("*").order("created_at", {
        ascending: false,
      }),
      supabase.from("courses").select("id, title").order("title"),
    ]);

    if (cohortResult.error) {
      setMessage("Could not load cohorts: " + cohortResult.error.message);
    } else {
      setCohorts(cohortResult.data || []);
    }

    if (courseResult.error) {
      setMessage("Could not load courses: " + courseResult.error.message);
    } else {
      setCourses(courseResult.data || []);
    }

    setLoading(false);
  }

  function updateForm(field: string, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function saveCohort(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    const payload = {
      name: form.name.trim(),
      course_id: form.course_id || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      capacity: Number(form.capacity) || 30,
      instructor_name: form.instructor_name.trim() || null,
      description: form.description.trim() || null,
      status: form.status,
      updated_at: new Date().toISOString(),
    };

    const result = editingId
      ? await supabase.from("cohorts").update(payload).eq("id", editingId)
      : await supabase.from("cohorts").insert(payload);

    if (result.error) {
      setMessage("Unable to save cohort: " + result.error.message);
    } else {
      setMessage(editingId ? "Cohort updated successfully." : "Cohort created successfully.");
      resetForm();
      await loadData();
    }

    setSaving(false);
  }

  function editCohort(cohort: Cohort) {
    setEditingId(cohort.id);
    setForm({
      name: cohort.name || "",
      course_id: cohort.course_id || "",
      start_date: cohort.start_date || "",
      end_date: cohort.end_date || "",
      capacity: String(cohort.capacity ?? 30),
      instructor_name: cohort.instructor_name || "",
      description: cohort.description || "",
      status: cohort.status || "upcoming",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteCohort(cohort: Cohort) {
    const confirmed = window.confirm(
      `Delete "${cohort.name}"? Students assigned to this cohort will no longer have that cohort assignment.`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("cohorts")
      .delete()
      .eq("id", cohort.id);

    if (error) {
      setMessage("Unable to delete cohort: " + error.message);
    } else {
      setMessage("Cohort deleted successfully.");
      await loadData();
    }
  }

  const filteredCohorts = cohorts.filter((cohort) =>
    cohort.name.toLowerCase().includes(search.toLowerCase())
  );

  function courseName(courseId: string | null) {
    return courses.find((course) => course.id === courseId)?.title || "Not assigned";
  }

  const cardStyle = {
    background: "#FFFFFF",
    border: "1px solid #E5EAF2",
    borderRadius: "14px",
    padding: "20px",
  };

  const inputStyle = {
    width: "100%",
    padding: "12px 14px",
    border: "1px solid #CBD5E1",
    borderRadius: "8px",
    color: "#111827",
    background: "#FFFFFF",
    fontSize: "14px",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    color: "#25324B",
    fontSize: "13px",
    fontWeight: 600 as const,
    marginBottom: "7px",
  };

  return (
    <main style={{ minHeight: "100vh", background: "#F7FAFC", padding: "30px 20px" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div style={{ marginBottom: "25px" }}>
          <Link href="/admin/dashboard" style={{ color: "#082C8B", textDecoration: "none", fontSize: "14px" }}>
            ← Back to Dashboard
          </Link>

          <h1 style={{ color: "#082C8B", fontSize: "28px", fontWeight: 800, margin: "18px 0 6px" }}>
            Cohort Management
          </h1>

          <p style={{ color: "#64748B", margin: 0, fontSize: "14px" }}>
            Create and manage training cohorts for MedCraft Telehealth Academy.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "15px", marginBottom: "25px" }}>
          <div style={cardStyle}>
            <p style={{ color: "#64748B", fontSize: "13px", margin: 0 }}>Total Cohorts</p>
            <h2 style={{ color: "#082C8B", fontSize: "28px", margin: "8px 0 0" }}>{cohorts.length}</h2>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748B", fontSize: "13px", margin: 0 }}>Upcoming</p>
            <h2 style={{ color: "#12B6AE", fontSize: "28px", margin: "8px 0 0" }}>
              {cohorts.filter((item) => item.status === "upcoming").length}
            </h2>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748B", fontSize: "13px", margin: 0 }}>Ongoing</p>
            <h2 style={{ color: "#D97706", fontSize: "28px", margin: "8px 0 0" }}>
              {cohorts.filter((item) => item.status === "ongoing").length}
            </h2>
          </div>

          <div style={cardStyle}>
            <p style={{ color: "#64748B", fontSize: "13px", margin: 0 }}>Completed</p>
            <h2 style={{ color: "#16A34A", fontSize: "28px", margin: "8px 0 0" }}>
              {cohorts.filter((item) => item.status === "completed").length}
            </h2>
          </div>
        </div>

        {message && (
          <div style={{ padding: "13px 16px", background: "#EAF5FF", color: "#082C8B", borderRadius: "8px", marginBottom: "20px", fontSize: "14px" }}>
            {message}
          </div>
        )}

        <section style={{ ...cardStyle, marginBottom: "25px" }}>
          <h2 style={{ color: "#082C8B", fontSize: "19px", marginTop: 0 }}>
            {editingId ? "Edit Cohort" : "Create New Cohort"}
          </h2>

          <form onSubmit={saveCohort}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "18px" }}>
              <div>
                <label style={labelStyle}>Cohort Name *</label>
                <input
                  style={inputStyle}
                  value={form.name}
                  onChange={(e) => updateForm("name", e.target.value)}
                  placeholder="e.g. January 2027 Cohort"
                  required
                />
              </div>

              <div>
                <label style={labelStyle}>Training Programme</label>
                <select
                  style={inputStyle}
                  value={form.course_id}
                  onChange={(e) => updateForm("course_id", e.target.value)}
                >
                  <option value="">Select a programme</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Start Date</label>
                <input
                  style={inputStyle}
                  type="date"
                  value={form.start_date}
                  onChange={(e) => updateForm("start_date", e.target.value)}
                />
              </div>

              <div>
                <label style={labelStyle}>End Date</label>
                <input
                  style={inputStyle}
                  type="date"
                  value={form.end_date}
                  onChange={(e) => updateForm("end_date", e.target.value)}
                />
              </div>

              <div>
                <label style={labelStyle}>Student Capacity</label>
                <input
                  style={inputStyle}
                  type="number"
                  min="1"
                  value={form.capacity}
                  onChange={(e) => updateForm("capacity", e.target.value)}
                />
              </div>

              <div>
                <label style={labelStyle}>Instructor Name</label>
                <input
                  style={inputStyle}
                  value={form.instructor_name}
                  onChange={(e) => updateForm("instructor_name", e.target.value)}
                  placeholder="Enter instructor name"
                />
              </div>

              <div>
                <label style={labelStyle}>Cohort Status</label>
                <select
                  style={inputStyle}
                  value={form.status}
                  onChange={(e) => updateForm("status", e.target.value)}
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: "18px" }}>
              <label style={labelStyle}>Description</label>
              <textarea
                style={{ ...inputStyle, minHeight: "90px", resize: "vertical" }}
                value={form.description}
                onChange={(e) => updateForm("description", e.target.value)}
                placeholder="Add information about this cohort..."
              />
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "20px", flexWrap: "wrap" }}>
              <button
                type="submit"
                disabled={saving}
                style={{ background: "#082C8B", color: "#FFFFFF", border: "none", padding: "12px 22px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }}
              >
                {saving ? "Saving..." : editingId ? "Update Cohort" : "Create Cohort"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  style={{ background: "#E2E8F0", color: "#334155", border: "none", padding: "12px 22px", borderRadius: "8px", cursor: "pointer" }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "15px", flexWrap: "wrap", marginBottom: "18px" }}>
            <h2 style={{ color: "#082C8B", fontSize: "19px", margin: 0 }}>All Cohorts</h2>

            <input
              style={{ ...inputStyle, maxWidth: "280px" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cohorts..."
            />
          </div>

          {loading ? (
            <p style={{ color: "#64748B" }}>Loading cohorts...</p>
          ) : filteredCohorts.length === 0 ? (
            <p style={{ color: "#64748B" }}>No cohorts found. Create your first cohort above.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "750px" }}>
                <thead>
                  <tr style={{ background: "#F1F5F9", textAlign: "left" }}>
                    {["Cohort", "Programme", "Training Dates", "Capacity", "Status", "Actions"].map((heading) => (
                      <th key={heading} style={{ padding: "13px", color: "#334155", fontSize: "12px" }}>{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredCohorts.map((cohort) => (
                    <tr key={cohort.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                      <td style={{ padding: "14px 13px", color: "#111827", fontWeight: 700 }}>{cohort.name}</td>
                      <td style={{ padding: "14px 13px", color: "#475569" }}>{courseName(cohort.course_id)}</td>
                      <td style={{ padding: "14px 13px", color: "#475569", fontSize: "13px" }}>
                        {cohort.start_date || "Not set"} – {cohort.end_date || "Not set"}
                      </td>
                      <td style={{ padding: "14px 13px", color: "#475569" }}>{cohort.capacity ?? 30}</td>
                      <td style={{ padding: "14px 13px" }}>
                        <span style={{ background: "#E0F2FE", color: "#075985", padding: "5px 9px", borderRadius: "20px", fontSize: "11px", fontWeight: 700 }}>
                          {cohort.status}
                        </span>
                      </td>
                      <td style={{ padding: "14px 13px" }}>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            onClick={() => editCohort(cohort)}
                            style={{ background: "#E0F2FE", color: "#075985", border: "none", padding: "7px 10px", borderRadius: "6px", cursor: "pointer" }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteCohort(cohort)}
                            style={{ background: "#FEE2E2", color: "#B91C1C", border: "none", padding: "7px 10px", borderRadius: "6px", cursor: "pointer" }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
