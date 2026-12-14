
import {
  connection,
  NextResponse,
} from "next/server";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

type AttendanceRecord = {
  id: string;
  session_id: string;
  student_id: string;
  status: string;
  notes: string | null;
  marked_at: string;
};

type AttendanceSession = {
  id: string;
  cohort_id: string;
  title: string;
  session_date: string;
  start_time: string | null;
  end_time: string | null;
  status: string;
};

function chunkArray<T>(
  items: T[],
  size: number
): T[][] {
  const chunks: T[][] = [];

  for (
    let index = 0;
    index < items.length;
    index += size
  ) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export async function GET() {
  // Ensure this authenticated endpoint runs at request time.
  await connection();

  try {
    // 1. AUTHENTICATE STUDENT

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "Please sign in to view your attendance.",
        },
        { status: 401 }
      );
    }

    // 2. VERIFY STUDENT PROFILE

    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("id, full_name, role, programme")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        {
          success: false,
          error: "Student profile could not be found.",
        },
        { status: 404 }
      );
    }

    if (profile.role !== "student") {
      return NextResponse.json(
        {
          success: false,
          error: "Student access is required.",
        },
        { status: 403 }
      );
    }

    // 3. CREATE SERVER-SIDE DATABASE CLIENT

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error(
        "Supabase server configuration is missing."
      );
    }

    const admin = createSupabaseAdmin<any>(
      url,
      serviceKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // 4. RETRIEVE ONLY THIS STUDENT'S ATTENDANCE RECORDS

    const studentRecords: AttendanceRecord[] = [];

    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin
        .from("attendance_records")
        .select(
          "id, session_id, student_id, status, notes, marked_at"
        )
        .eq("student_id", user.id)
        .order("marked_at", { ascending: false })
        .range(offset, offset + 999);

      if (error) {
        throw error;
      }

      const rows = (data || []) as AttendanceRecord[];

      studentRecords.push(...rows);

      if (rows.length < 1000) {
        break;
      }
    }

    // 5. HANDLE EMPTY HISTORY

    if (studentRecords.length === 0) {
      return NextResponse.json(
        {
          success: true,

          student: {
            id: user.id,
            fullName: profile.full_name || "Student",
            programme: profile.programme || "Not specified",
          },

          statistics: {
            totalSessions: 0,
            present: 0,
            absent: 0,
            late: 0,
            excused: 0,
            attended: 0,
            eligibleSessions: 0,
            attendanceRate: 0,
          },

          records: [],
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // 6. LOAD COMPLETED SESSIONS

    const sessionIds = [
      ...new Set(
        studentRecords.map(
          (record) => record.session_id
        )
      ),
    ];

    const sessions: AttendanceSession[] = [];

    for (const group of chunkArray(sessionIds, 100)) {
      const { data, error } = await admin
        .from("attendance_sessions")
        .select(
          "id, cohort_id, title, session_date, start_time, end_time, status"
        )
        .in("id", group)
        .eq("status", "completed");

      if (error) {
        throw error;
      }

      sessions.push(
        ...((data || []) as AttendanceSession[])
      );
    }

    const sessionMap = new Map(
      sessions.map((session) => [
        session.id,
        session,
      ])
    );

    // 7. LOAD COHORT NAMES

    const cohortIds = [
      ...new Set(
        sessions.map((session) => session.cohort_id)
      ),
    ];

    const cohortMap = new Map<string, string>();

    for (const group of chunkArray(cohortIds, 100)) {
      if (group.length === 0) continue;

      const { data, error } = await admin
        .from("cohorts")
        .select("id, name")
        .in("id", group);

      if (error) {
        throw error;
      }

      for (const cohort of data || []) {
        cohortMap.set(cohort.id, cohort.name);
      }
    }

    // 8. BUILD PERSONAL ATTENDANCE HISTORY

    const records = studentRecords
      .filter((record) =>
        sessionMap.has(record.session_id)
      )
      .filter((record) =>
        ["present", "absent", "late", "excused"].includes(
          record.status?.toLowerCase()
        )
      )
      .map((record) => {
        const session = sessionMap.get(
          record.session_id
        )!;

        return {
          id: record.id,
          sessionId: session.id,
          sessionTitle: session.title,
          sessionDate: session.session_date,
          startTime: session.start_time,
          endTime: session.end_time,

          cohortName:
            cohortMap.get(session.cohort_id) ||
            "Not specified",

          status: record.status.toLowerCase(),
          notes: record.notes,
          markedAt: record.marked_at,
        };
      })
      .sort((a, b) =>
        b.sessionDate.localeCompare(a.sessionDate)
      );

    // 9. CALCULATE ATTENDANCE STATISTICS

    const present = records.filter(
      (record) => record.status === "present"
    ).length;

    const absent = records.filter(
      (record) => record.status === "absent"
    ).length;

    const late = records.filter(
      (record) => record.status === "late"
    ).length;

    const excused = records.filter(
      (record) => record.status === "excused"
    ).length;

    const eligibleSessions =
      present + absent + late;

    const attended = present + late;

    const attendanceRate =
      eligibleSessions > 0
        ? Math.round(
            (attended / eligibleSessions) * 10000
          ) / 100
        : 0;

    // 10. RETURN STUDENT REPORT

    return NextResponse.json(
      {
        success: true,

        student: {
          id: user.id,
          fullName: profile.full_name || "Student",
          programme: profile.programme || "Not specified",
        },

        statistics: {
          totalSessions: records.length,
          present,
          absent,
          late,
          excused,
          attended,
          eligibleSessions,
          attendanceRate,
        },

        records,

        rateDefinition:
          "Attendance rate = (Present + Late) / (Present + Absent + Late) × 100. Excused records are excluded.",

      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("Student attendance API error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve your attendance history.",
      },
      { status: 500 }
    );
  }
}
