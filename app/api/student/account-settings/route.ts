import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

// MedCraft Student Account Settings API
// Only the authenticated student can read or update their own profile
// and preferences. The Supabase service-role key remains server-side.

type StudentAuth = {
  admin: any | null;
  user: { id: string; email?: string } | null;
  response: NextResponse | null;
};

const DEFAULT_PREFERENCES = {
  email_notifications: true,
  live_class_notifications: true,
  academy_announcements: true,
  assessment_updates: true,
  certificate_updates: true,
};

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server configuration is missing.");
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

async function authenticateStudent(request: Request): Promise<StudentAuth> {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { success: false, error: "Student login is required." },
        { status: 401 }
      ),
    };
  }

  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);

  if (error || !data?.user) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { success: false, error: "Your session has expired. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    normalize(profile.role) !== "student"
  ) {
    return {
      admin: null,
      user: null,
      response: NextResponse.json(
        { success: false, error: "Student portal access is required." },
        { status: 403 }
      ),
    };
  }

  return {
    admin,
    user: { id: data.user.id, email: data.user.email || undefined },
    response: null,
  };
}

// GET /api/student/account-settings
export async function GET(request: Request) {
  await connection();

  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const user = auth.user!;

    const [profileResult, preferenceResult] = await Promise.all([
      admin
        .from("profiles")
        .select("id, full_name, email, phone, programme, role")
        .eq("id", user.id)
        .maybeSingle(),
      admin
        .from("student_preferences")
        .select(
          "email_notifications, live_class_notifications, academy_announcements, assessment_updates, certificate_updates"
        )
        .eq("student_id", user.id)
        .maybeSingle(),
    ]);

    if (profileResult.error) {
      throw new Error(`Unable to load profile: ${profileResult.error.message}`);
    }
    if (preferenceResult.error) {
      throw new Error(
        `Unable to load preferences: ${preferenceResult.error.message}. Run the Student Account Settings SQL migration in Supabase first.`
      );
    }
    if (!profileResult.data) {
      return NextResponse.json(
        { success: false, error: "Your student profile could not be found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        profile: {
          ...profileResult.data,
          email: profileResult.data.email || user.email || "",
        },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...(preferenceResult.data || {}),
        },
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    console.error("MedCraft account settings GET error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load your account settings.",
      },
      { status: 500 }
    );
  }
}

// PATCH /api/student/account-settings
// Accepts { profile: { full_name, phone } } and/or
// { preferences: DEFAULT_PREFERENCES shape }.
export async function PATCH(request: Request) {
  await connection();

  try {
    const auth = await authenticateStudent(request);
    if (auth.response) return auth.response;

    const admin = auth.admin!;
    const studentId = auth.user!.id;
    const body = await request.json().catch(() => ({}));

    let updatedProfile: any = null;
    let updatedPreferences: any = null;

    if (body.profile !== undefined) {
      const fullName = String(body.profile?.full_name ?? "").trim();
      const phone = String(body.profile?.phone ?? "").trim();

      if (!fullName || fullName.length > 120) {
        return NextResponse.json(
          {
            success: false,
            error: "Full name is required and must be 120 characters or fewer.",
          },
          { status: 400 }
        );
      }
      if (phone.length > 30) {
        return NextResponse.json(
          { success: false, error: "Phone number must be 30 characters or fewer." },
          { status: 400 }
        );
      }

      const { data, error } = await admin
        .from("profiles")
        .update({ full_name: fullName, phone: phone || null })
        .eq("id", studentId)
        .eq("role", "student")
        .select("id, full_name, email, phone, programme, role")
        .maybeSingle();

      if (error) {
        throw new Error(`Unable to save profile: ${error.message}`);
      }
      if (!data) {
        return NextResponse.json(
          { success: false, error: "Student profile was not updated." },
          { status: 404 }
        );
      }
      updatedProfile = data;
    }

    if (body.preferences !== undefined) {
      const incoming = body.preferences;
      const preferenceKeys = Object.keys(DEFAULT_PREFERENCES) as (keyof typeof DEFAULT_PREFERENCES)[];
      const preferences: Record<string, boolean> = {};

      for (const key of preferenceKeys) {
        const value = incoming?.[key];
        if (typeof value !== "boolean") {
          return NextResponse.json(
            { success: false, error: `Invalid preference value for ${key}.` },
            { status: 400 }
          );
        }
        preferences[key] = value;
      }

      const { data, error } = await admin
        .from("student_preferences")
        .upsert(
          {
            student_id: studentId,
            ...preferences,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "student_id" }
        )
        .select(
          "email_notifications, live_class_notifications, academy_announcements, assessment_updates, certificate_updates"
        )
        .single();

      if (error) {
        throw new Error(
          `Unable to save preferences: ${error.message}. Confirm the student_preferences SQL migration has been run.`
        );
      }
      updatedPreferences = data;
    }

    return NextResponse.json({
      success: true,
      message: "Your account settings have been saved.",
      profile: updatedProfile,
      preferences: updatedPreferences,
    });
  } catch (error) {
    console.error("MedCraft account settings PATCH error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to save your account settings.",
      },
      { status: 500 }
    );
  }
}

