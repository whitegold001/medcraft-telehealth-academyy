
import { NextResponse, connection } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createSupabaseAdmin(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export async function GET() {
  await connection();

  try {
    const admin = getAdminClient();

    const { data, error } = await admin
      .from("live_classes")
      .select(`
        id,
        title,
        description,
        status,
        live_started_at,
        scheduled_at
      `)
      .eq("status", "live")
      .order("live_started_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    const liveClasses = (data || []).map((item: any) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      status: "live",
      live_started_at: item.live_started_at,
      scheduled_at: item.scheduled_at,
    }));

    return NextResponse.json(
      {
        success: true,
        liveClasses,
        liveCount: liveClasses.length,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    console.error("Public live class notification error:", error);

    return NextResponse.json(
      {
        success: false,
        liveClasses: [],
        error: "Unable to check live classes.",
      },
      { status: 500 }
    );
  }
}