
import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const allowedStatuses = [
  "present",
  "absent",
  "late",
  "excused",
] as const;

type AttendanceStatus = (typeof allowedStatuses)[number];

type SubmittedRecord = {
  studentId: string;
  status: AttendanceStatus;
  notes?: string;
};

// ================================================
// ADMIN AUTHORIZATION
// ================================================

async function authorizeAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      response: NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

  if (
    profileError ||
    !profile ||
    !["admin", "super_admin"].includes(profile.role)
  ) {
    return {
      response: NextResponse.json(
        { error: "Administrator access is required." },
        { status: 403 }
      ),
    };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return {
      response: NextResponse.json(
        { error: "Supabase server configuration is missing." },
        { status: 500 }
      ),
    };
  }

  const admin = createSupabaseAdmin(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return { admin, user };
}

// ================================================
// GET: LOAD COHORTS AND SESSIONS
// OR LOAD STUDENTS FOR A SELECTED SESSION
// ================================================

export async function GET(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const sessionId = request.nextUrl.searchParams
      .get("sessionId")
      ?.trim();

    // LOAD SELECTED SESSION DETAILS

    if (sessionId) {
      const { data: session, error: sessionError } =
        await admin
          .from("attendance_sessions")
          .select("*")
          .eq("id", sessionId)
          .single();

      if (sessionError || !session) {
        return NextResponse.json(
          { error: "Attendance session could not be found." },
          { status: 404 }
        );
      }

      const [studentResult, attendanceResult] =
        await Promise.all([
          admin
            .from("profiles")
            .select("id, full_name, email, cohort_id")
            .eq("role", "student")
            .eq("cohort_id", session.cohort_id)
            .order("full_name"),

          admin
            .from("attendance_records")
            .select("*")
            .eq("session_id", sessionId),
        ]);

      if (studentResult.error) {
        throw studentResult.error;
      }

      if (attendanceResult.error) {
        throw attendanceResult.error;
      }

      return NextResponse.json(
        {
          success: true,
          session,
          students: studentResult.data || [],
          records: attendanceResult.data || [],
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // LOAD DASHBOARD DATA

    const [cohortResult, sessionResult] = await Promise.all([
      admin
        .from("cohorts")
        .select("id, name")
        .order("name"),

      admin
        .from("attendance_sessions")
        .select("*")
        .order("session_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (cohortResult.error) {
      throw cohortResult.error;
    }

    if (sessionResult.error) {
      throw sessionResult.error;
    }

    return NextResponse.json(
      {
        success: true,
        cohorts: cohortResult.data || [],
        sessions: sessionResult.data || [],
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Attendance GET error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load attendance information.",
      },
      { status: 500 }
    );
  }
}

// ================================================
// POST: CREATE SESSION OR SAVE ATTENDANCE
// ================================================

export async function POST(request: NextRequest) {
  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin, user } = authorization;
    const body = await request.json();

    // ============================================
    // ACTION A: CREATE SESSION
    // ============================================

    if (body.action === "create_session") {
      const cohortId = String(body.cohortId || "").trim();
      const title = String(body.title || "").trim();
      const sessionDate = String(body.sessionDate || "").trim();
      const startTime = String(body.startTime || "").trim();
      const endTime = String(body.endTime || "").trim();
      const notes = String(body.notes || "").trim();

      if (!cohortId || !title || !sessionDate) {
        return NextResponse.json(
          {
            error: "Cohort, session title and session date are required.",
          },
          { status: 400 }
        );
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
        return NextResponse.json(
          { error: "Enter a valid session date." },
          { status: 400 }
        );
      }

      
// TIMEZONE-SAFE DATE VALIDATION

const [year, month, day] = sessionDate
  .split("-")
  .map(Number);

const isLeapYear =
  year % 400 === 0 ||
  (year % 4 === 0 && year % 100 !== 0);

const daysInMonth = [
  31,
  isLeapYear ? 29 : 28,
  31,
  30,
  31,
  30,
  31,
  31,
  30,
  31,
  30,
  31,
];

const validDate =
  year >= 1 &&
  month >= 1 &&
  month <= 12 &&
  day >= 1 &&
  day <= (daysInMonth[month - 1] || 0);

if (!validDate) {
  return NextResponse.json(
    { error: "The selected session date is invalid." },
    { status: 400 }
  );
}


      if (title.length > 160 || notes.length > 2000) {
        return NextResponse.json(
          { error: "Session title or notes are too long." },
          { status: 400 }
        );
      }

      const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

      if (
        (startTime && !timePattern.test(startTime)) ||
        (endTime && !timePattern.test(endTime))
      ) {
        return NextResponse.json(
          { error: "Enter valid session times." },
          { status: 400 }
        );
      }

      if (startTime && endTime && endTime <= startTime) {
        return NextResponse.json(
          { error: "End time must be later than start time." },
          { status: 400 }
        );
      }

      const { data: cohort, error: cohortError } =
        await admin
          .from("cohorts")
          .select("id, name")
          .eq("id", cohortId)
          .single();

      if (cohortError || !cohort) {
        return NextResponse.json(
          { error: "Selected cohort could not be found." },
          { status: 404 }
        );
      }

      const { data: session, error: insertError } =
        await admin
          .from("attendance_sessions")
          .insert({
            cohort_id: cohortId,
            title,
            session_date: sessionDate,
            start_time: startTime || null,
            end_time: endTime || null,
            notes: notes || null,
            status: "scheduled",
            created_by: user.id,
          })
          .select()
          .single();

      if (insertError) {
        throw insertError;
      }

      return NextResponse.json(
        {
          success: true,
          message: "Attendance session created successfully.",
          session,
        },
        { status: 201 }
      );
    }

    // ============================================
    // ACTION B: SAVE ATTENDANCE
    // ============================================

    if (body.action === "save_attendance") {
      const sessionId = String(body.sessionId || "").trim();
      const completeSession = body.completeSession === true;

      if (!sessionId || !Array.isArray(body.records)) {
        return NextResponse.json(
          { error: "Session and attendance records are required." },
          { status: 400 }
        );
      }

      const { data: session, error: sessionError } =
        await admin
          .from("attendance_sessions")
          .select("id, cohort_id, status")
          .eq("id", sessionId)
          .single();

      if (sessionError || !session) {
        return NextResponse.json(
          { error: "Attendance session not found." },
          { status: 404 }
        );
      }

      if (session.status === "cancelled") {
        return NextResponse.json(
          { error: "Attendance cannot be recorded for a cancelled session." },
          { status: 400 }
        );
      }

      const { data: students, error: studentsError } =
        await admin
          .from("profiles")
          .select("id, full_name")
          .eq("role", "student")
          .eq("cohort_id", session.cohort_id);

      if (studentsError) {
        throw studentsError;
      }

      const studentMap = new Map(
        (students || []).map((student) => [
          student.id,
          student.full_name,
        ])
      );

      // Validate and normalize submitted records.

      const submittedMap = new Map<string, SubmittedRecord>();

      for (const item of body.records) {
        const studentId = String(item?.studentId || "").trim();
        const status = String(item?.status || "").toLowerCase();

        if (!studentId || !allowedStatuses.includes(status as AttendanceStatus)) {
          return NextResponse.json(
            { error: "One or more attendance records are invalid." },
            { status: 400 }
          );
        }

        if (!studentMap.has(studentId)) {
          return NextResponse.json(
            { error: "A selected student does not belong to this cohort." },
            { status: 403 }
          );
        }

        if (submittedMap.has(studentId)) {
          return NextResponse.json(
            { error: "Duplicate student attendance records were submitted." },
            { status: 400 }
          );
        }

        submittedMap.set(studentId, {
          studentId,
          status: status as AttendanceStatus,
          notes: String(item?.notes || "").trim().slice(0, 1000),
        });
      }

      // Check existing records before marking session completed.

      const { data: existingRecords, error: existingError } =
        await admin
          .from("attendance_records")
          .select("student_id, status")
          .eq("session_id", sessionId);

      if (existingError) {
        throw existingError;
      }

      const finalStatusMap = new Map<string, string>();

      for (const record of existingRecords || []) {
        finalStatusMap.set(record.student_id, record.status);
      }

      for (const record of submittedMap.values()) {
        finalStatusMap.set(record.studentId, record.status);
      }

      if (
        completeSession &&
        (students || []).some(
          (student) => !finalStatusMap.has(student.id)
        )
      ) {
        const unmarked = (students || []).filter(
          (student) => !finalStatusMap.has(student.id)
        );

        return NextResponse.json(
          {
            error:
              `${unmarked.length} student(s) are still unmarked. Complete every attendance record before closing the session.`,
            unmarkedStudents: unmarked.map(
              (student) => student.full_name || student.id
            ),
          },
          { status: 400 }
        );
      }

      // Save submitted records.

      const recordsToSave = Array.from(
        submittedMap.values()
      ).map((record) => ({
        session_id: sessionId,
        student_id: record.studentId,
        status: record.status,
        notes: record.notes || null,
        marked_by: user.id,
        marked_at: new Date().toISOString(),
      }));

      if (recordsToSave.length > 0) {
        const { error: upsertError } = await admin
          .from("attendance_records")
          .upsert(recordsToSave, {
            onConflict: "session_id,student_id",
          });

        if (upsertError) {
          throw upsertError;
        }
      }

      // Mark session completed only when explicitly requested.

      if (completeSession) {
        const { error: updateError } = await admin
          .from("attendance_sessions")
          .update({ status: "completed" })
          .eq("id", sessionId);

        if (updateError) {
          throw updateError;
        }
      }

      return NextResponse.json({
        success: true,
        message: completeSession
          ? "Attendance saved and session completed."
          : "Attendance draft saved successfully.",
        savedCount: recordsToSave.length,
        totalStudents: students?.length || 0,
        completed: completeSession,
      });
    }

    return NextResponse.json(
      { error: "Unsupported attendance action." },
      { status: 400 }
    );
  } catch (error) {
    console.error("Attendance POST error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to save attendance.",
      },
      { status: 500 }
    );
  }
}