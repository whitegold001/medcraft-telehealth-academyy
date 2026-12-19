import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("learning_resource_folders")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ success: true, folders: data || [] });
  } catch (error) {
    console.error("Folders API error:", error);
    return NextResponse.json(
      { error: "Unable to load folders" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    if (!body.name?.trim()) {
      return NextResponse.json(
        { error: "Folder name is required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("learning_resource_folders")
      .insert({
        name: body.name.trim(),
        cohort_id: body.cohort_id || null,
        parent_id: body.parent_id || null,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, folder: data });
  } catch (error) {
    console.error("Create folder error:", error);
    return NextResponse.json(
      { error: "Unable to create folder" },
      { status: 500 }
    );
  }
}