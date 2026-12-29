
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: NextRequest) {
  // Ensure this route runs dynamically and not during prerendering.
  await connection();

  try {
    const supabase = await createClient();

    // Authenticate the current user.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized",
        },
        { status: 401 }
      );
    }

    // Retrieve the user's profile.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role, cohort_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        {
          success: false,
          error: "User profile not found.",
        },
        { status: 404 }
      );
    }

    const role = profile.role?.toLowerCase();

    // Administrators can access all chat rooms.
    if (["admin", "super_admin"].includes(role)) {
      const { data: rooms, error } = await supabase
        .from("chat_rooms")
        .select("*")
        .order("updated_at", { ascending: false });

      if (error) {
        throw error;
      }

      return NextResponse.json({
        success: true,
        rooms: rooms || [],
        user: profile,
      });
    }

    // Retrieve rooms where the student is a member.
    const { data: memberships, error: membershipError } =
      await supabase
        .from("chat_room_members")
        .select("room_id")
        .eq("user_id", user.id);

    if (membershipError) {
      throw membershipError;
    }

    const roomIds = (memberships || []).map(
      (membership) => membership.room_id
    );

    // Return an empty list if the user has no memberships.
    if (roomIds.length === 0) {
      return NextResponse.json({
        success: true,
        rooms: [],
        user: profile,
      });
    }

    // Retrieve accessible chat rooms.
    const { data: rooms, error: roomsError } = await supabase
      .from("chat_rooms")
      .select("*")
      .in("id", roomIds)
      .order("updated_at", { ascending: false });

    if (roomsError) {
      throw roomsError;
    }

    return NextResponse.json({
      success: true,
      rooms: rooms || [],
      user: profile,
    });

  } catch (error) {
    console.error("Chat rooms API error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve chat rooms.",
      },
      { status: 500 }
    );
  }
}
