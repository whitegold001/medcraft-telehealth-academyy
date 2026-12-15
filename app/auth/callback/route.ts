
import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@/lib/supabase/server";

const ALLOWED_DESTINATIONS = [
  "/student/set-password",
  "/student/reset-password",
  "/student/dashboard",
];

export async function GET(request: NextRequest) {
  const url = new URL(request.url);

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  let next =
    url.searchParams.get("next") ||
    "/student/reset-password";

  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    !ALLOWED_DESTINATIONS.includes(next)
  ) {
    next = "/student/reset-password";
  }

  try {
    const supabase = await createClient();

    let authError: Error | null = null;

    if (code) {
      const { error } =
        await supabase.auth.exchangeCodeForSession(code);

      authError = error;
    } else if (tokenHash && type) {
      const allowedTypes = [
        "invite",
        "recovery",
        "signup",
        "magiclink",
        "email_change",
      ] as const;

      if (
        !allowedTypes.includes(
          type as (typeof allowedTypes)[number]
        )
      ) {
        authError = new Error("Invalid verification type.");
      } else {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: type as (typeof allowedTypes)[number],
        });

        authError = error;
      }
    } else {
      authError = new Error(
        "Verification token or authorization code is missing."
      );
    }

    if (authError) {
      console.error("Authentication callback:", authError);

      const response = NextResponse.redirect(
        new URL(
          "/student/login?error=invalid_or_expired_link",
          url.origin
        )
      );

      return response;
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.redirect(
        new URL("/student/login", url.origin)
      );
    }

    return NextResponse.redirect(
      new URL(next, url.origin)
    );

  } catch (error) {
    console.error("Authentication callback error:", error);

    return NextResponse.redirect(
      new URL(
        "/student/login?error=authentication_failed",
        url.origin
      )
    );
  }
}
