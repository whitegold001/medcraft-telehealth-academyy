
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function authorizeRoom(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  roomId: string
) {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, cohort_id")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error("User profile not found.");
  }

  const role = profile.role?.toLowerCase();
  const isAdmin = ["admin", "super_admin"].includes(role);

  const { data: room, error: roomError } = await supabase
    .from("chat_rooms")
    .select("id, room_type, cohort_id")
    .eq("id", roomId)
    .single();

  if (roomError || !room) {
    return { allowed: false, status: 404 };
  }

  // Administrators can access all rooms.
  if (isAdmin) {
    return { allowed: true, status: 200 };
  }

  // Students can only access cohort rooms
  // belonging to their own cohort.
  if (
    room.room_type !== "cohort" ||
    !profile.cohort_id ||
    room.cohort_id !== profile.cohort_id
  ) {
    return { allowed: false, status: 403 };
  }

  // Confirm that the student is an actual room member.
  const { data: membership, error: membershipError } =
    await supabase
      .from("chat_room_members")
      .select("id")
      .eq("room_id", roomId)
      .eq("user_id", userId)
      .maybeSingle();

  if (membershipError) {
    throw membershipError;
  }

  return {
    allowed: !!membership,
    status: membership ? 200 : 403,
  };
}

// GET: Retrieve messages.
export async function GET(request: NextRequest) {
  await connection();

  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    const roomId = request.nextUrl.searchParams.get("room_id");

    if (!roomId) {
      return NextResponse.json(
        { success: false, error: "Room ID is required." },
        { status: 400 }
      );
    }

    const access = await authorizeRoom(
      supabase,
      user.id,
      roomId
    );

    if (!access.allowed) {
      return NextResponse.json(
        { success: false, error: "You cannot access this chat room." },
        { status: access.status }
      );
    }

    const { data: messages, error } = await supabase
      .from("chat_messages")
      .select(`
        id,
        room_id,
        sender_id,
        content,
        attachment_url,
        attachment_name,
        message_type,
        edited_at,
        deleted_at,
        created_at
      `)
      .eq("room_id", roomId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      messages: messages || [],
    });

  } catch (error) {
    console.error("Messages GET error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error
          ? error.message
          : "Unable to fetch messages.",
      },
      { status: 500 }
    );
  }
}

// POST: Send a message.
export async function POST(request: NextRequest) {
  await connection();

  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const roomId = body.room_id;
    const content =
      typeof body.content === "string"
        ? body.content.trim()
        : "";

    if (!roomId || !content) {
      return NextResponse.json(
        {
          success: false,
          error: "Room ID and message content are required.",
        },
        { status: 400 }
      );
    }

    if (content.length > 10000) {
      return NextResponse.json(
        {
          success: false,
          error: "Message cannot exceed 10,000 characters.",
        },
        { status: 400 }
      );
    }

    const access = await authorizeRoom(
      supabase,
      user.id,
      roomId
    );

    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "You cannot send messages to this chat room.",
        },
        { status: access.status }
      );
    }

    const { data: message, error } = await supabase
      .from("chat_messages")
      .insert({
        room_id: roomId,
        sender_id: user.id,
        content,
        message_type: "text",
      })
      .select(`
        id,
        room_id,
        sender_id,
        content,
        attachment_url,
        attachment_name,
        message_type,
        edited_at,
        deleted_at,
        created_at
      `)
      .single();

    if (error) throw error;

    return NextResponse.json(
      {
        success: true,
        message,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Messages POST error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error
          ? error.message
          : "Unable to send message.",
      },
      { status: 500 }
    );
  }
}
