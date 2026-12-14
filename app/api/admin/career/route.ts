import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

const JOB_STATUSES = ["draft", "published", "closed", "archived"] as const;
const APPLICATION_STATUSES = ["submitted", "reviewing", "shortlisted", "interview", "offered", "hired", "rejected", "withdrawn"] as const;
const WORK_MODES = ["Remote", "Hybrid", "On-site"] as const;
const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance"] as const;

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing.");
  return createSupabaseAdmin<any>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
function normalize(value: unknown) { return String(value ?? "").trim().toLowerCase(); }

async function authenticateAdmin(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { admin: null as any, adminId: null as string | null, response: NextResponse.json({ success: false, error: "Administrator login is required." }, { status: 401 }) };
  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { admin: null as any, adminId: null as string | null, response: NextResponse.json({ success: false, error: "Your session has expired. Please sign in again." }, { status: 401 }) };
  const { data: profile, error: profileError } = await admin.from("profiles").select("id, role").eq("id", data.user.id).maybeSingle();
  if (profileError || !profile || !["admin", "super_admin"].includes(normalize(profile.role))) {
    return { admin: null as any, adminId: null as string | null, response: NextResponse.json({ success: false, error: "Administrator access is required." }, { status: 403 }) };
  }
  return { admin, adminId: data.user.id, response: null };
}

// GET vacancies and application pipeline.
export async function GET(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const [jobsResult, applicationsResult] = await Promise.all([
      admin.from("career_jobs").select("*").order("created_at", { ascending: false }).limit(300),
      admin.from("career_applications").select("id, job_id, student_id, cover_note, resume_url, portfolio_url, status, admin_notes, created_at, updated_at, reviewed_at").order("created_at", { ascending: false }).limit(500),
    ]);
    if (jobsResult.error) throw new Error(`Unable to load vacancies: ${jobsResult.error.message}`);
    if (applicationsResult.error) throw new Error(`Unable to load applications: ${applicationsResult.error.message}`);

    const applications = applicationsResult.data || [];
    const studentIds = [...new Set(applications.map((item: any) => String(item.student_id)))];
    const jobMap = new Map<string, any>((jobsResult.data || []).map((job: any): [string, any] => [String(job.id), job]));
    const { data: students, error: studentsError } = studentIds.length
      ? await admin.from("profiles").select("id, full_name, email, phone, programme, cohort_id").in("id", studentIds)
      : { data: [], error: null };
    if (studentsError) throw new Error(`Unable to load applicant profiles: ${studentsError.message}`);
    const studentMap = new Map<string, any>((students || []).map((student: any): [string, any] => [String(student.id), student]));

    const enrichedApplications = applications.map((application: any) => ({
      ...application,
      job: jobMap.get(String(application.job_id)) || null,
      student: studentMap.get(String(application.student_id)) || { full_name: "Student", email: null },
    }));

    const statusCounts: Record<string, number> = {};
    for (const status of APPLICATION_STATUSES) statusCounts[status] = applications.filter((item: any) => item.status === status).length;

    return NextResponse.json({
      success: true,
      jobs: jobsResult.data || [],
      applications: enrichedApplications,
      statusCounts,
      limits: { jobs: 300, applications: 500 },
    }, { headers: { "Cache-Control": "private, no-store", Pragma: "no-cache" } });
  } catch (error) {
    console.error("MedCraft admin career GET error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to load Career Centre." }, { status: 500 });
  }
}

// POST creates a vacancy.
export async function POST(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const adminId = auth.adminId!;
    const body = await request.json().catch(() => ({}));

    const title = String(body.title || "").trim();
    const companyName = String(body.companyName || "").trim();
    const category = String(body.category || "Medical Virtual Assistant").trim();
    const location = String(body.location || "Remote").trim();
    const workMode = String(body.workMode || "Remote");
    const employmentType = String(body.employmentType || "Full-time");
    const description = String(body.description || "").trim();
    const requirements = String(body.requirements || "").trim();
    const responsibilities = String(body.responsibilities || "").trim();
    const instructions = String(body.applicationInstructions || "").trim();
    const salaryRange = String(body.salaryRange || "").trim();
    const deadline = body.applicationDeadline ? String(body.applicationDeadline) : null;
    const status = String(body.status || "draft");

    if (!title || title.length > 160 || !companyName || companyName.length > 160 || !description || description.length > 6000 || !requirements || requirements.length > 6000) {
      return NextResponse.json({ success: false, error: "Provide a title, company, description and requirements. Text fields must be within their length limits." }, { status: 400 });
    }
    if (!(WORK_MODES as readonly string[]).includes(workMode)) return NextResponse.json({ success: false, error: "Invalid work mode." }, { status: 400 });
    if (!(EMPLOYMENT_TYPES as readonly string[]).includes(employmentType)) return NextResponse.json({ success: false, error: "Invalid employment type." }, { status: 400 });
    if (!(JOB_STATUSES as readonly string[]).includes(status)) return NextResponse.json({ success: false, error: "Invalid vacancy status." }, { status: 400 });
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return NextResponse.json({ success: false, error: "Application deadline must be a valid date." }, { status: 400 });

    const { data: job, error } = await admin.from("career_jobs").insert({
      title, company_name: companyName, category: category || "Medical Virtual Assistant", location: location || "Remote",
      work_mode: workMode, employment_type: employmentType, salary_range: salaryRange || null,
      description, responsibilities: responsibilities || null, requirements,
      application_instructions: instructions || null, application_deadline: deadline,
      status, created_by: adminId,
    }).select("*").single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, job, message: "Career opportunity created." }, { status: 201 });
  } catch (error) {
    console.error("MedCraft admin career POST error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to create vacancy." }, { status: 500 });
  }
}

// PATCH changes either vacancy status or an applicant's pipeline status.
export async function PATCH(request: Request) {
  await connection();
  try {
    const auth = await authenticateAdmin(request);
    if (auth.response) return auth.response;
    const admin = auth.admin!;
    const adminId = auth.adminId!;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");

    if (action === "job_status") {
      const jobId = String(body.jobId || "");
      const status = String(body.status || "");
      if (!jobId || !(JOB_STATUSES as readonly string[]).includes(status)) return NextResponse.json({ success: false, error: "A valid vacancy and status are required." }, { status: 400 });
      const { data, error } = await admin.from("career_jobs").update({ status, updated_at: new Date().toISOString() }).eq("id", jobId).select("id, status").maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return NextResponse.json({ success: false, error: "Vacancy not found." }, { status: 404 });
      return NextResponse.json({ success: true, job: data, message: "Vacancy status updated." });
    }

    if (action === "application_status") {
      const applicationId = String(body.applicationId || "");
      const status = String(body.status || "");
      const adminNotes = String(body.adminNotes || "").trim().slice(0, 4000);
      if (!applicationId || !(APPLICATION_STATUSES as readonly string[]).includes(status)) return NextResponse.json({ success: false, error: "A valid application and status are required." }, { status: 400 });
      const { data, error } = await admin.from("career_applications").update({
        status, admin_notes: adminNotes || null, reviewed_by: adminId,
        reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", applicationId).select("id, status, admin_notes, reviewed_at").maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return NextResponse.json({ success: false, error: "Application not found." }, { status: 404 });
      return NextResponse.json({ success: true, application: data, message: "Application pipeline updated." });
    }

    return NextResponse.json({ success: false, error: "Unsupported Career Centre action." }, { status: 400 });
  } catch (error) {
    console.error("MedCraft admin career PATCH error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unable to update Career Centre record." }, { status: 500 });
  }
}
