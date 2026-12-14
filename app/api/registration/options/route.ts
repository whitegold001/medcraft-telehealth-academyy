
import {
  connection,
  NextResponse,
} from "next/server";

import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export async function GET() {
  await connection();

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
      throw new Error("Supabase server configuration is missing.");
    }

    const admin = createSupabaseAdmin<any>(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const [offeringResult, cohortResult] =
      await Promise.all([
        admin
          .from("programme_offerings")
          .select(
            "id, programme_name, cohort_id, amount_kobo, currency"
          )
          .eq("is_active", true)
          .order("programme_name"),

        admin
          .from("cohorts")
          .select("id, name")
          .order("name"),
      ]);

    if (offeringResult.error) throw offeringResult.error;
    if (cohortResult.error) throw cohortResult.error;

    const cohortMap = new Map(
      (cohortResult.data || []).map((cohort: any) => [
        cohort.id,
        cohort.name,
      ])
    );

    const offerings = (offeringResult.data || []).map(
      (offering: any) => ({
        ...offering,
        cohort_name:
          cohortMap.get(offering.cohort_id) ||
          "Available cohort",
      })
    );

    return NextResponse.json(
      {
        success: true,
        offerings,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Registration options error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load registration options.",
      },
      { status: 500 }
    );
  }
}
