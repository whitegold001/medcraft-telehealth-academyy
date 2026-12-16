
import {
  connection,
  NextResponse,
} from "next/server";

import {
  createClient as createSupabaseAdmin,
} from "@supabase/supabase-js";

// =====================================================
// MEDCRAFT TELEHEALTH ACADEMY
// PUBLIC PROGRAMME REGISTRATION OPTIONS API
// =====================================================

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase server configuration is missing."
    );
  }

  return createSupabaseAdmin<any>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

// =====================================================
// GET ACTIVE PROGRAMMES AND AVAILABLE COHORTS
// =====================================================

export async function GET() {
  await connection();

  try {
    const admin = createAdminClient();

    // LOAD ACTIVE PROGRAMME OFFERINGS

    const {
      data: offerings,
      error: offeringError,
    } = await admin
      .from("programme_offerings")
      .select(
        "id, programme_name, cohort_id, amount_kobo, currency"
      )
      .eq("is_active", true)
      .order("programme_name", {
        ascending: true,
      });

    if (offeringError) {
      throw offeringError;
    }

    // NO ACTIVE PROGRAMMES

    if (!offerings || offerings.length === 0) {
      return NextResponse.json(
        {
          success: true,
          offerings: [],
          message:
            "No programmes are currently available for registration.",
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // GET ONLY COHORTS ASSOCIATED WITH ACTIVE OFFERINGS

    const cohortIds = [
      ...new Set(
        offerings
          .map((offering: any) => offering.cohort_id)
          .filter(Boolean)
      ),
    ];

    let cohortMap = new Map<string, string>();

    if (cohortIds.length > 0) {
      const {
        data: cohorts,
        error: cohortError,
      } = await admin
        .from("cohorts")
        .select("id, name")
        .in("id", cohortIds);

      if (cohortError) {
        throw cohortError;
      }

      cohortMap = new Map(
        (cohorts || []).map((cohort: any) => [
          cohort.id,
          cohort.name,
        ])
      );
    }

    // FORMAT PUBLIC REGISTRATION DATA

    const formattedOfferings = offerings.map(
      (offering: any) => ({
        id: offering.id,

        programme_name:
          offering.programme_name,

        cohort_id:
          offering.cohort_id,

        cohort_name:
          cohortMap.get(offering.cohort_id) ||
          "Available cohort",

        amount_kobo:
          Number(offering.amount_kobo),

        currency:
          offering.currency,
      })
    );

    // RETURN SUCCESSFUL RESPONSE

    return NextResponse.json(
      {
        success: true,
        offerings: formattedOfferings,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );

  } catch (error) {
    console.error(
      "MedCraft registration options error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "Unable to load registration options. Please try again later.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}