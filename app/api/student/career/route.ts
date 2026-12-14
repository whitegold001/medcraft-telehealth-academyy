import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing.");
  return createSupabaseAdmin<any>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function normalize(value: unknown) { return String(value ?? "").trim().toLowerCase(); }
function safeHttpsUrl(value: unknown): string | null {
  if (value == null || String(value).trim() === "") return null;
  try {
    const url = new URL(String(value).trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch { return null; }
}

async function authenticateStudent(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { admin: null as any, studentId: null as string | null, response: NextResponse.json({ success: false, error: "Student login is required." }, { status: 401 }) };
  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { admin: null as any, studentId: null as string | null, response: NextResponse.json({ success: false, error: "Your session has expired. Please sign in again." }, { status: 401 }) };
  const { data: profile, error: profileError } = await admin.from("profiles").select("id, role").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile || normalize(profile.role) !== "student") return { admin: null as any, studentId: null as string | null, response: NextResponse.json({ success: false, error: "Student portal access is required." }, { status: 403 }) };
  return { admin, studentId: data.user.id, response: null };
}

// GET published vacancies and this student's applications.
export async function GET(request: Request) {
  await connection();
  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const studentId = auth.studentId!;
    const [jobsResult, applicationsResult] = await Promise.all([
      admin.from("career_jobs")
        .select("id, title, company_name, category, location, work_mode, employment_type, salary_range, description, responsibilities, requirements, application_instructions, application_deadline, created_at")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(200),
      admin.from("career_applications")
        .select("id, job_id, status, cover_note, resume_url, portfolio_url, created_at, updated_at, admin_notes")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    if (jobsResult.error) throw new Error(`Unable to load vacancies: ${jobsResult.error.message}`);
    if (applicationsResult.error) throw new Error(`Unable to load your applications: ${applicationsResult.error.message}`);
    const applications = applicationsResult.data || [];
    const appliedJobIds = [...new Set(applications.map((item: any) => String(item.job_id)))];
    const appliedJobsResult = appliedJobIds.length
      ? await admin.from("career_jobs").select("id, title, company_name, status").in("id", appliedJobIds)
      : { data: [], error: null };
    if (appliedJobsResult.error) throw new Error(`Unable to load application history: ${appliedJobsResult.error.message}`);
    const appliedJobMap = new Map<string, any>((appliedJobsResult.data || []).map((job: any): [string, any] => [String(job.id), job]));
    const enrichedApplications = applications.map((item: any) => ({
      ...item,
      job: appliedJobMap.get(String(item.job_id)) || null,
    }));
    const today = new Date().toISOString().slice(0, 10);
    const jobs = (jobsResult.data || []).filter((job: any) => !job.application_deadline || job.application_deadline >= today);
    return NextResponse.json({ success: true, jobs, applications: enrichedApplications }, {
      headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" },
    });
  } catch (error) {
    console.error("MedCraft student career GET error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to load career opportunities." }, { status: 500 });
  }
}

// POST a student's application to one published vacancy.
export async function POST(request: Request) {
  await connection();
  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const studentId = auth.studentId!;
    const body = await request.json().catch(() => ({}));
    const jobId = String(body.jobId || "").trim();
    const coverNote = String(body.coverNote || "").trim();
    const resumeUrl = body.resumeUrl ? safeHttpsUrl(body.resumeUrl) : null;
    const portfolioUrl = body.portfolioUrl ? safeHttpsUrl(body.portfolioUrl) : null;

    if (!jobId || coverNote.length < 40 || coverNote.length > 4000) {
      return NextResponse.json({ success: false, error: "Select a vacancy and write a cover note of at least 40 characters (maximum 4,000)." }, { status: 400 });
    }
    if (body.resumeUrl && !resumeUrl) return NextResponse.json({ success: false, error: "Resume link must be a valid HTTPS URL." }, { status: 400 });
    if (body.portfolioUrl && !portfolioUrl) return NextResponse.json({ success: false, error: "Portfolio link must be a valid HTTPS URL." }, { status: 400 });

    const { data: job, error: jobError } = await admin
      .from("career_jobs")
      .select("id, status, application_deadline")
      .eq("id", jobId)
      .eq("status", "published")
      .maybeSingle();
    if (jobError) throw new Error(jobError.message);
    if (!job) return NextResponse.json({ success: false, error: "This vacancy is no longer accepting applications." }, { status: 409 });
    if (job.application_deadline && job.application_deadline < new Date().toISOString().slice(0, 10)) {
      return NextResponse.json({ success: false, error: "The application deadline has passed." }, { status: 409 });
    }

    const { data: application, error: insertError } = await admin
      .from("career_applications")
      .insert({ job_id: jobId, student_id: studentId, cover_note: coverNote, resume_url: resumeUrl, portfolio_url: portfolioUrl })
      .select("id, job_id, status, created_at")
      .single();

    if (insertError?.code === "23505") {
      return NextResponse.json({ success: false, error: "You have already applied for this vacancy." }, { status: 409 });
    }
    if (insertError) throw new Error(insertError.message);
    return NextResponse.json({ success: true, application, message: "Your application has been submitted." }, { status: 201 });
  } catch (error) {
    console.error("MedCraft student career POST error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to submit your application." }, { status: 500 });
  }
}
