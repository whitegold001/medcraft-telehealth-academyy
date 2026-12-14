import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

type SessionRow = {
  id: string;
  cohort_id: string;
  title: string;
  session_date: string;
  status: string;
};

type AttendanceRow = {
  id: string;
  session_id: string;
  student_id: string;
  status: string;
  notes: string | null;
  marked_at: string;
};

type StudentRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  cohort_id: string | null;
};

function validDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function calculateRate(attended: number, eligible: number) {
  if (eligible === 0) return 0;

  return Math.round((attended / eligible) * 10000) / 100;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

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

  return { admin };
}

// ================================================
// GET ATTENDANCE ANALYTICS
// ================================================

export async function GET(request: NextRequest) {
  // Must run before authorizeAdmin() calls the Supabase
  // server client, which reads authentication cookies.
  await connection();

  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const params = request.nextUrl.searchParams;

    const from = params.get("from") || "";
    const to = params.get("to") || "";
    const cohortId = params.get("cohortId") || "";

    if (from && !validDate(from)) {
      return NextResponse.json(
        { error: "Invalid report start date." },
        { status: 400 }
      );
    }

    if (to && !validDate(to)) {
      return NextResponse.json(
        { error: "Invalid report end date." },
        { status: 400 }
      );
    }

    if (from && to && from > to) {
      return NextResponse.json(
        { error: "Start date cannot be later than end date." },
        { status: 400 }
      );
    }

    // --------------------------------------------
    // 1. LOAD COHORTS
    // --------------------------------------------

    const { data: cohorts, error: cohortError } = await admin
      .from("cohorts")
      .select("id, name")
      .order("name");

    if (cohortError) {
      throw cohortError;
    }

    const cohortMap = new Map(
      (cohorts || []).map((cohort) => [
        cohort.id,
        cohort.name,
      ])
    );

    // Validate requested cohort.

    if (
      cohortId &&
      !(cohorts || []).some((cohort) => cohort.id === cohortId)
    ) {
      return NextResponse.json(
        { error: "Selected cohort could not be found." },
        { status: 404 }
      );
    }

    // --------------------------------------------
    // 2. LOAD COMPLETED SESSIONS
    // Only completed sessions count in analytics.
    // --------------------------------------------

    const sessions: SessionRow[] = [];

    for (let offset = 0; ; offset += 1000) {
      let query = admin
        .from("attendance_sessions")
        .select(
          "id, cohort_id, title, session_date, status"
        )
        .eq("status", "completed")
        .order("session_date", { ascending: false })
        .range(offset, offset + 999);

      if (from) {
        query = query.gte("session_date", from);
      }

      if (to) {
        query = query.lte("session_date", to);
      }

      if (cohortId) {
        query = query.eq("cohort_id", cohortId);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      const rows = (data || []) as SessionRow[];

      sessions.push(...rows);

      if (rows.length < 1000) {
        break;
      }
    }

    // --------------------------------------------
    // 3. LOAD ALL ATTENDANCE RECORDS
    // --------------------------------------------

    const attendanceRecords: AttendanceRow[] = [];

    const sessionIds = sessions.map((session) => session.id);

    // Chunk IDs to keep Supabase queries manageable.

    for (const group of chunkArray(sessionIds, 100)) {
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await admin
          .from("attendance_records")
          .select(
            "id, session_id, student_id, status, notes, marked_at"
          )
          .in("session_id", group)
          .range(offset, offset + 999);

        if (error) {
          throw error;
        }

        const rows = (data || []) as AttendanceRow[];

        attendanceRecords.push(...rows);

        if (rows.length < 1000) {
          break;
        }
      }
    }

    // --------------------------------------------
    // 4. LOAD STUDENT PROFILES
    // --------------------------------------------

    const students: StudentRow[] = [];

    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin
        .from("profiles")
        .select("id, full_name, email, cohort_id")
        .eq("role", "student")
        .range(offset, offset + 999);

      if (error) {
        throw error;
      }

      const rows = (data || []) as StudentRow[];

      students.push(...rows);

      if (rows.length < 1000) {
        break;
      }
    }

    const studentMap = new Map(
      students.map((student) => [
        student.id,
        student,
      ])
    );

    // --------------------------------------------
    // 5. INITIALIZE STUDENT STATISTICS
    // --------------------------------------------

    const studentStats = new Map<string, any>();

    const relevantCohortIds = new Set(
      sessions.map((session) => session.cohort_id)
    );

    for (const student of students) {
      if (
        relevantCohortIds.size > 0 &&
        student.cohort_id &&
        !relevantCohortIds.has(student.cohort_id)
      ) {
        // Keep students with historical records below.
        continue;
      }

      if (
        cohortId &&
        student.cohort_id !== cohortId
      ) {
        continue;
      }

      studentStats.set(student.id, {
        student_id: student.id,
        student_name:
          student.full_name || "Unnamed student",
        email: student.email || "",
        cohort_id: student.cohort_id,
        cohort_name:
          (student.cohort_id
            ? cohortMap.get(student.cohort_id)
            : null) || "Not assigned",

        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        sessions_recorded: 0,
        eligible_sessions: 0,
        attended_sessions: 0,
        attendance_rate: 0,
      });
    }

    // --------------------------------------------
    // 6. INITIALIZE COHORT STATISTICS
    // --------------------------------------------

    const cohortStats = new Map<string, any>();

    for (const session of sessions) {
      if (!cohortStats.has(session.cohort_id)) {
        cohortStats.set(session.cohort_id, {
          cohort_id: session.cohort_id,
          cohort_name:
            cohortMap.get(session.cohort_id) ||
            "Unknown cohort",

          session_count: 0,
          student_count: 0,

          present: 0,
          absent: 0,
          late: 0,
          excused: 0,

          eligible_attendance_count: 0,
          attended_count: 0,
          attendance_rate: 0,
        });
      }

      cohortStats.get(session.cohort_id).session_count++;
    }

    // --------------------------------------------
    // 7. CALCULATE INDIVIDUAL AND COHORT RESULTS
    // --------------------------------------------

    const sessionMap = new Map(
      sessions.map((session) => [
        session.id,
        session,
      ])
    );

    const sessionReportMap = new Map<string, any>();

    for (const session of sessions) {
      sessionReportMap.set(session.id, {
        session_id: session.id,
        session_title: session.title,
        session_date: session.session_date,
        cohort_id: session.cohort_id,
        cohort_name:
          cohortMap.get(session.cohort_id) ||
          "Unknown cohort",

        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        recorded_count: 0,
      });
    }

    // Prevent duplicate student records from inflating totals.

    const countedRecords = new Set<string>();

    // Detailed CSV source.

    const detailRows: Array<{
      session_id: string;
      session_title: string;
      session_date: string;
      cohort_name: string;
      student_id: string;
      student_name: string;
      email: string;
      attendance_status: string;
      notes: string;
      marked_at: string;
    }> = [];

    for (const record of attendanceRecords) {
      const session = sessionMap.get(record.session_id);

      if (!session) continue;

      const uniqueKey =
        `${record.session_id}:${record.student_id}`;

      if (countedRecords.has(uniqueKey)) continue;

      countedRecords.add(uniqueKey);

      const student = studentMap.get(record.student_id);

      if (!studentStats.has(record.student_id)) {
        studentStats.set(record.student_id, {
          student_id: record.student_id,
          student_name:
            student?.full_name || "Unknown student",
          email: student?.email || "",
          cohort_id: student?.cohort_id || session.cohort_id,
          cohort_name:
            cohortMap.get(session.cohort_id) ||
            "Unknown cohort",

          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          sessions_recorded: 0,
          eligible_sessions: 0,
          attended_sessions: 0,
          attendance_rate: 0,
        });
      }

      const stats = studentStats.get(record.student_id);

      const cohort = cohortStats.get(session.cohort_id);

      const sessionStats = sessionReportMap.get(
        record.session_id
      );

      const normalizedStatus =
        String(record.status).toLowerCase();

      if (
        !["present", "absent", "late", "excused"].includes(
          normalizedStatus
        )
      ) {
        continue;
      }

      stats[normalizedStatus]++;
      stats.sessions_recorded++;

      sessionStats[normalizedStatus]++;
      sessionStats.recorded_count++;

      if (cohort) {
        cohort[normalizedStatus]++;
      }

      // Present and late count as attendance.
      // Excused records are excluded from the rate denominator.

      if (
        normalizedStatus === "present" ||
        normalizedStatus === "late"
      ) {
        stats.attended_sessions++;
        stats.eligible_sessions++;

        if (cohort) {
          cohort.attended_count++;
          cohort.eligible_attendance_count++;
        }
      } else if (normalizedStatus === "absent") {
        stats.eligible_sessions++;

        if (cohort) {
          cohort.eligible_attendance_count++;
        }
      }

      detailRows.push({
        session_id: session.id,
        session_title: session.title,
        session_date: session.session_date,
        cohort_name:
          cohortMap.get(session.cohort_id) ||
          "Unknown cohort",
        student_id: record.student_id,
        student_name:
          student?.full_name || "Unknown student",
        email: student?.email || "",
        attendance_status: normalizedStatus,
        notes: record.notes || "",
        marked_at: record.marked_at,
      });
    }

    // --------------------------------------------
    // 8. COUNT STUDENTS PER COHORT
    // --------------------------------------------

    const studentsPerCohort = new Map<string, Set<string>>();

    for (const record of attendanceRecords) {
      const session = sessionMap.get(record.session_id);

      if (!session) continue;

      if (!studentsPerCohort.has(session.cohort_id)) {
        studentsPerCohort.set(
          session.cohort_id,
          new Set<string>()
        );
      }

      studentsPerCohort
        .get(session.cohort_id)!
        .add(record.student_id);
    }

    // --------------------------------------------
    // 9. FINALIZE STUDENT RESULTS
    // --------------------------------------------

    const studentAnalytics = Array.from(
      studentStats.values()
    )
      .map((student) => ({
        ...student,
        attendance_rate: calculateRate(
          student.attended_sessions,
          student.eligible_sessions
        ),
      }))
      .sort((a, b) =>
        a.student_name.localeCompare(b.student_name)
      );

    // --------------------------------------------
    // 10. FINALIZE COHORT RESULTS
    // --------------------------------------------

    const cohortAnalytics = Array.from(
      cohortStats.values()
    )
      .map((cohort) => ({
        ...cohort,
        student_count:
          studentsPerCohort.get(cohort.cohort_id)?.size || 0,
        attendance_rate: calculateRate(
          cohort.attended_count,
          cohort.eligible_attendance_count
        ),
      }))
      .sort((a, b) =>
        a.cohort_name.localeCompare(b.cohort_name)
      );

    // --------------------------------------------
    // 11. SESSION REPORT
    // --------------------------------------------

    const sessionAnalytics = Array.from(
      sessionReportMap.values()
    )
      .map((session) => {
        const eligible =
          session.present +
          session.absent +
          session.late;

        const attended =
          session.present + session.late;

        return {
          ...session,
          attendance_rate: calculateRate(
            attended,
            eligible
          ),
        };
      })
      .sort((a, b) =>
        b.session_date.localeCompare(a.session_date)
      );

    // --------------------------------------------
    // 12. OVERALL STATISTICS
    // --------------------------------------------

    const totals = attendanceRecords.reduce(
      (result, record) => {
        const status = String(record.status).toLowerCase();

        if (
          ["present", "absent", "late", "excused"].includes(status)
        ) {
          result[status as keyof typeof result]++;
        }

        return result;
      },
      {
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
      }
    );

    const totalEligible =
      totals.present + totals.absent + totals.late;

    const totalAttended =
      totals.present + totals.late;

    const overall = {
      total_sessions: sessions.length,
      total_students_recorded: new Set(
        attendanceRecords.map((record) => record.student_id)
      ).size,

      present: totals.present,
      absent: totals.absent,
      late: totals.late,
      excused: totals.excused,

      total_attendance_records: attendanceRecords.length,

      attendance_rate: calculateRate(
        totalAttended,
        totalEligible
      ),
    };

    // --------------------------------------------
    // 13. RETURN REPORT
    // --------------------------------------------

    return NextResponse.json(
      {
        success: true,

        filters: {
          from: from || null,
          to: to || null,
          cohortId: cohortId || null,
        },

        overall,

        cohortAnalytics,
        studentAnalytics,
        sessionAnalytics,

        detailRows,

        rateDefinition:
          "Attendance rate = (Present + Late) / (Present + Absent + Late) × 100. Excused and unmarked records are excluded.",

      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("Attendance analytics error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to generate attendance analytics.",
      },
      { status: 500 }
    );
  }
}
