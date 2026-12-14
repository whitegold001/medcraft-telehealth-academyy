
import {
  connection,
  NextRequest,
  NextResponse,
} from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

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

  const { data: profile, error: profileError } = await supabase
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
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secret) {
    return {
      response: NextResponse.json(
        { error: "Supabase server configuration is missing." },
        { status: 500 }
      ),
    };
  }

  const admin = createSupabaseAdmin(url, secret, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return { admin };
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    const authorization = await authorizeAdmin();

    if ("response" in authorization) {
      return authorization.response;
    }

    const { admin } = authorization;

    const campaignId = request.nextUrl.searchParams
      .get("id")
      ?.trim();

    // --------------------------------------------
    // LOAD A SINGLE CAMPAIGN AND ITS RECIPIENTS
    // --------------------------------------------

    if (campaignId) {
      const { data: campaign, error: campaignError } =
        await admin
          .from("communication_campaigns")
          .select("*")
          .eq("id", campaignId)
          .single();

      if (campaignError || !campaign) {
        return NextResponse.json(
          { error: "Campaign history record not found." },
          { status: 404 }
        );
      }

      const { data: recipients, error: recipientError } =
        await admin
          .from("communication_recipients")
          .select(
            "id, student_id, recipient_name, recipient_email, status, error_message, sent_at, created_at"
          )
          .eq("campaign_id", campaignId)
          .order("created_at", { ascending: true });

      if (recipientError) {
        throw recipientError;
      }

      return NextResponse.json(
        {
          success: true,
          campaign,
          recipients: recipients || [],
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // --------------------------------------------
    // LOAD LATEST 100 CAMPAIGNS
    // --------------------------------------------

    const { data: campaigns, error: listError } = await admin
      .from("communication_campaigns")
      .select(
        "id, campaign_type, subject, audience_description, status, recipient_count, sent_count, failed_count, skipped_count, created_at, completed_at, created_by"
      )
      .order("created_at", { ascending: false })
      .limit(100);

    if (listError) {
      throw listError;
    }

    return NextResponse.json(
      {
        success: true,
        campaigns: campaigns || [],
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    console.error("Communication history error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve communication history.",
      },
      { status: 500 }
    );
  }
}
