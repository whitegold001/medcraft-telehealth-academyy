
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "class-resources";
const SIGNED_URL_EXPIRY = 60 * 60;

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is missing.");
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function json(data: object, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

function normalize(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export async function GET(request: NextRequest) {
  // Must remain outside try/catch.
  // This ensures Next.js handles the prerender bailout correctly.
  await connection();

  try {
    const authorization =
      request.headers.get("authorization");

    const token =
      authorization?.startsWith("Bearer ")
        ? authorization.slice(7)
        : "";

    if (!token) {
      return json({
        success: false,
        error: "Authentication required.",
      }, 401);
    }

    const supabase = getAdminClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return json({
        success: false,
        error: "Invalid student session. Please sign in again.",
      }, 401);
    }

    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select(`
          id,
          role,
          cohort_id,
          payment_status,
          enrollment_status
        `)
        .eq("id", user.id)
        .maybeSingle();

    if (profileError) throw profileError;

    if (!profile || normalize(profile.role) !== "student") {
      return json({
        success: false,
        error: "Student access only.",
      }, 403);
    }

    const paymentStatus = normalize(profile.payment_status);
    const enrollmentStatus = normalize(profile.enrollment_status);

    const paid = [
      "paid",
      "completed",
      "successful",
      "active",
    ].includes(paymentStatus);

    const enrolled = [
      "active",
      "approved",
      "enrolled",
    ].includes(enrollmentStatus);

    if (!paid || !enrolled || !profile.cohort_id) {
      return json({
        success: true,
        resources: [],
        message: "Published materials are available to eligible enrolled students.",
      });
    }

    const { data: classes, error: classesError } =
      await supabase
        .from("live_classes")
        .select("id, title")
        .eq("cohort_id", profile.cohort_id);

    if (classesError) throw classesError;

    if (!classes?.length) {
      return json({
        success: true,
        resources: [],
        message: "No class resources have been shared yet.",
      });
    }

    const classIds = classes.map((item) => item.id);

    const classTitles = new Map(
      classes.map((item) => [item.id, item.title])
    );

    const { data: resources, error: resourcesError } =
      await supabase
        .from("live_class_resources")
        .select(`
          id,
          live_class_id,
          title,
          description,
          resource_type,
          original_file_name,
          mime_type,
          file_size_bytes,
          storage_path,
          created_at,
          is_published
        `)
        .in("live_class_id", classIds)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

    if (resourcesError) throw resourcesError;

    const result = await Promise.all(
      (resources || []).map(async (resource) => {
        const { data: signed, error: signedError } =
          await supabase.storage
            .from(BUCKET)
            .createSignedUrl(
              resource.storage_path,
              SIGNED_URL_EXPIRY
            );

        if (signedError || !signed?.signedUrl) {
          console.error(
            "Unable to create resource preview URL:",
            signedError
          );
          return null;
        }

        const { data: download, error: downloadError } =
          await supabase.storage
            .from(BUCKET)
            .createSignedUrl(
              resource.storage_path,
              SIGNED_URL_EXPIRY,
              {
                download: resource.original_file_name,
              }
            );

        if (downloadError || !download?.signedUrl) {
          console.error(
            "Unable to create resource download URL:",
            downloadError
          );
          return null;
        }

        return {
          id: resource.id,
          live_class_id: resource.live_class_id,
          class_title:
            classTitles.get(resource.live_class_id) || "Live Class",
          title: resource.title,
          description: resource.description,
          resource_type: resource.resource_type,
          original_file_name: resource.original_file_name,
          mime_type: resource.mime_type,
          file_size_bytes: resource.file_size_bytes,
          created_at: resource.created_at,
          signed_url: signed.signedUrl,
          download_url: download.signedUrl,
        };
      })
    );

    const availableResources = result.filter(
      (item) => item !== null
    );

    return json({
      success: true,
      resources: availableResources,
      message: availableResources.length
        ? "Your published class materials are ready."
        : "No class materials have been shared yet.",
    });

  } catch (error) {
    console.error(
      "MEDCRAFT STUDENT CLASS RESOURCES API ERROR:",
      error
    );

    return json({
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to load class resources.",
    }, 500);
  }
}
