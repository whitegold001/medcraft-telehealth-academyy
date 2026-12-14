import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT STUDENT ACHIEVEMENTS API
// - Awards 20 XP once for each completed lesson.
// - Calculates learning streaks using Africa/Lagos dates.
// - Unlocks achievement badges automatically.
// - Shows a leaderboard limited to the student's cohort.
// =====================================================

type AchievementDefinition = {
  key: string;
  title: string;
  description: string;
  category: "learning" | "streak";
  threshold: number;
};

const XP_PER_LESSON = 20;

const ACHIEVEMENTS: AchievementDefinition[] = [
  { key: "first_lesson", title: "First Steps", description: "Complete your first lesson.", category: "learning", threshold: 1 },
  { key: "five_lessons", title: "Getting Started", description: "Complete 5 lessons.", category: "learning", threshold: 5 },
  { key: "ten_lessons", title: "Knowledge Builder", description: "Complete 10 lessons.", category: "learning", threshold: 10 },
  { key: "twenty_five_lessons", title: "Learning Champion", description: "Complete 25 lessons.", category: "learning", threshold: 25 },
  { key: "fifty_lessons", title: "MedCraft Scholar", description: "Complete 50 lessons.", category: "learning", threshold: 50 },
  { key: "three_day_streak", title: "Three-Day Streak", description: "Learn on 3 consecutive days.", category: "streak", threshold: 3 },
  { key: "seven_day_streak", title: "One-Week Streak", description: "Learn on 7 consecutive days.", category: "streak", threshold: 7 },
  { key: "fourteen_day_streak", title: "Consistency Pro", description: "Learn on 14 consecutive days.", category: "streak", threshold: 14 },
];

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server configuration is missing. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  return createSupabaseAdmin<any>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function localDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return year && month && day ? `${year}-${month}-${day}` : null;
}

function dateDifferenceInDays(first: string, second: string): number {
  const firstTime = Date.parse(`${first}T00:00:00Z`);
  const secondTime = Date.parse(`${second}T00:00:00Z`);
  return Math.round((secondTime - firstTime) / 86_400_000);
}

function calculateStreaks(dateKeys: string[]) {
  const dates = [...new Set(dateKeys)].sort((a, b) => b.localeCompare(a));
  if (dates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastActivityDate: null as string | null };
  }

  let longestStreak = 1;
  let runningStreak = 1;

  for (let index = 1; index < dates.length; index += 1) {
    if (dateDifferenceInDays(dates[index], dates[index - 1]) === 1) {
      runningStreak += 1;
      longestStreak = Math.max(longestStreak, runningStreak);
    } else {
      runningStreak = 1;
    }
  }

  const today = localDateKey(new Date().toISOString())!;
  const latest = dates[0];
  let currentStreak = 0;

  if (dateDifferenceInDays(latest, today) <= 1) {
    currentStreak = 1;
    for (let index = 1; index < dates.length; index += 1) {
      if (dateDifferenceInDays(dates[index], dates[index - 1]) === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    longestStreak,
    lastActivityDate: latest,
  };
}

function getLevel(xp: number) {
  const levels = [
    { name: "Starter", min: 0, next: 100 },
    { name: "Learner", min: 100, next: 300 },
    { name: "Practitioner", min: 300, next: 600 },
    { name: "Professional", min: 600, next: 1000 },
    { name: "Master", min: 1000, next: null as number | null },
  ];

  const current = [...levels].reverse().find((level) => xp >= level.min) || levels[0];
  const progress = current.next
    ? Math.min(100, Math.round(((xp - current.min) / (current.next - current.min)) * 100))
    : 100;

  return {
    name: current.name,
    minimumXp: current.min,
    nextLevelXp: current.next,
    progress,
    xpToNextLevel: current.next ? Math.max(0, current.next - xp) : 0,
  };
}

export async function GET(request: Request) {
  // Required before reading request.headers with Next.js Cache Components.
  await connection();

  try {
    const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      return NextResponse.json({ success: false, error: "Student login is required." }, { status: 401 });
    }

    const admin = getAdminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const user = authData?.user;

    if (authError || !user) {
      return NextResponse.json({ success: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, full_name, role, cohort_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile || normalize(profile.role) !== "student") {
      return NextResponse.json({ success: false, error: "Student portal access is required." }, { status: 403 });
    }

    // Read lesson completions for this authenticated student only.
    const { data: progressRows, error: progressError } = await admin
      .from("lesson_progress")
      .select("lesson_id, completed, completed_at, last_accessed_at")
      .eq("student_id", user.id)
      .eq("completed", true)
      .range(0, 9999);

    if (progressError) {
      throw new Error(`Unable to read learning progress: ${progressError.message}`);
    }

    const completedRows = progressRows || [];
    const lessonIds = [...new Set(completedRows.map((row: any) => String(row.lesson_id)).filter(Boolean))];

    // Idempotent XP events: a lesson can only award XP once per student.
    if (lessonIds.length > 0) {
      const events = lessonIds.map((lessonId) => ({
        student_id: user.id,
        event_type: "lesson_completed",
        source_id: lessonId,
        points: XP_PER_LESSON,
      }));

      const { error: xpInsertError } = await admin
        .from("student_xp_events")
        .upsert(events, {
          onConflict: "student_id,event_type,source_id",
          ignoreDuplicates: true,
        });

      if (xpInsertError) {
        throw new Error(`Unable to award learning points: ${xpInsertError.message}. Run the Student Achievements SQL migration first.`);
      }
    }

    const activityDates = completedRows
      .map((row: any) => localDateKey(row.completed_at || row.last_accessed_at))
      .filter((value: string | null): value is string => Boolean(value));

    const streaks = calculateStreaks(activityDates);
    const completedLessons = lessonIds.length;

    const earnedKeys = ACHIEVEMENTS.filter((item) =>
      item.category === "learning"
        ? completedLessons >= item.threshold
        : streaks.longestStreak >= item.threshold
    ).map((item) => item.key);

    if (earnedKeys.length > 0) {
      const unlockRows = earnedKeys.map((key) => ({
        student_id: user.id,
        achievement_key: key,
      }));

      const { error: unlockError } = await admin
        .from("student_achievements")
        .upsert(unlockRows, {
          onConflict: "student_id,achievement_key",
          ignoreDuplicates: true,
        });

      if (unlockError) {
        throw new Error(`Unable to unlock achievements: ${unlockError.message}`);
      }
    }

    const { data: xpRows, error: xpReadError } = await admin
      .from("student_xp_events")
      .select("points")
      .eq("student_id", user.id)
      .range(0, 9999);

    if (xpReadError) throw new Error(`Unable to calculate XP: ${xpReadError.message}`);

    const totalXp = (xpRows || []).reduce((sum: number, row: any) => sum + Number(row.points || 0), 0);

    const { error: gamificationError } = await admin
      .from("student_gamification")
      .upsert(
        {
          student_id: user.id,
          xp_points: totalXp,
          current_streak: streaks.currentStreak,
          longest_streak: streaks.longestStreak,
          last_activity_date: streaks.lastActivityDate,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "student_id" }
      );

    if (gamificationError) {
      throw new Error(`Unable to update your learning summary: ${gamificationError.message}`);
    }

    const { data: unlockedRows, error: achievementsError } = await admin
      .from("student_achievements")
      .select("achievement_key, unlocked_at")
      .eq("student_id", user.id);

    if (achievementsError) throw new Error(`Unable to load badges: ${achievementsError.message}`);

    const unlockedMap = new Map<string, string>(
      (unlockedRows || []).map((row: any): [string, string] => [String(row.achievement_key), String(row.unlocked_at)])
    );

    const achievements = ACHIEVEMENTS.map((item) => ({
      ...item,
      unlocked: unlockedMap.has(item.key),
      unlockedAt: unlockedMap.get(item.key) || null,
    }));

    // Leaderboard is limited to students with paid, active enrolments
    // in this student's own cohort. No other cohort is queried.
    let leaderboard: { rank: number; studentName: string; xp: number; isCurrentStudent: boolean }[] = [];
    let currentStudentRank: number | null = null;
    let cohortName: string | null = null;
    let cohortStudentIdsCount = 0;

    if (profile.cohort_id) {
      const [{ data: cohort }, { data: cohortEnrollments, error: cohortEnrollmentError }] = await Promise.all([
        admin.from("cohorts").select("name").eq("id", profile.cohort_id).maybeSingle(),
        admin
          .from("course_enrollments")
          .select("student_id")
          .eq("cohort_id", profile.cohort_id)
          .ilike("payment_status", "paid")
          .ilike("enrollment_status", "active")
          .range(0, 999),
      ]);

      if (cohortEnrollmentError) {
        throw new Error(`Unable to load cohort leaderboard: ${cohortEnrollmentError.message}`);
      }

      cohortName = cohort?.name || null;
      const cohortStudentIds = [...new Set((cohortEnrollments || []).map((row: any) => String(row.student_id)).filter(Boolean))];
      cohortStudentIdsCount = cohortStudentIds.length;

      if (cohortStudentIds.length > 0) {
        const [{ data: cohortProfiles, error: cohortProfilesError }, { data: cohortProgress, error: cohortProgressError }] = await Promise.all([
          admin
            .from("profiles")
            .select("id, full_name")
            .ilike("role", "student")
            .in("id", cohortStudentIds),
          admin
            .from("lesson_progress")
            .select("student_id, lesson_id")
            .in("student_id", cohortStudentIds)
            .eq("completed", true)
            .range(0, 9999),
        ]);

        if (cohortProfilesError) throw new Error(`Unable to load cohort students: ${cohortProfilesError.message}`);
        if (cohortProgressError) throw new Error(`Unable to load cohort learning progress: ${cohortProgressError.message}`);

        // Calculate cohort XP from source lesson-progress rows so the
        // leaderboard is accurate even before classmates visit this page.
        const lessonsByStudent = new Map<string, Set<string>>();
        for (const row of cohortProgress || []) {
          const studentId = String((row as any).student_id);
          const lessonId = String((row as any).lesson_id);
          if (!lessonsByStudent.has(studentId)) lessonsByStudent.set(studentId, new Set<string>());
          lessonsByStudent.get(studentId)!.add(lessonId);
        }

        const sorted = (cohortProfiles || [])
          .map((student: any) => ({
            id: String(student.id),
            studentName: String(student.full_name || "MedCraft Student"),
            xp: (lessonsByStudent.get(String(student.id))?.size || 0) * XP_PER_LESSON,
          }))
          .sort((a: any, b: any) => b.xp - a.xp || a.studentName.localeCompare(b.studentName));

        const currentIndex = sorted.findIndex((student: any) => student.id === user.id);
        currentStudentRank = currentIndex >= 0 ? currentIndex + 1 : null;
        leaderboard = sorted.slice(0, 10).map((student: any, index: number) => ({
          rank: index + 1,
          studentName: student.studentName,
          xp: student.xp,
          isCurrentStudent: student.id === user.id,
        }));
      }
    }

    return NextResponse.json(
      {
        success: true,
        student: {
          fullName: profile.full_name || "MedCraft Student",
          cohortName,
        },
        summary: {
          xp: totalXp,
          completedLessons,
          currentStreak: streaks.currentStreak,
          longestStreak: streaks.longestStreak,
          lastActivityDate: streaks.lastActivityDate,
          currentStudentRank,
          cohortLeaderboardSize: cohortStudentIdsCount,
          level: getLevel(totalXp),
        },
        achievements,
        leaderboard,
        pointsPerCompletedLesson: XP_PER_LESSON,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    console.error("MedCraft student achievements API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unable to load learning achievements.",
      },
      { status: 500 }
    );
  }
}
