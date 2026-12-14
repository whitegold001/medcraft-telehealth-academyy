
import {
  connection,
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
  await connection();

  const url = new URL(request.url);

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  let next =
    url.searchParams.get("next") ||
    "/student/set-password";

  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    !ALLOWED_DESTINATIONS.includes(next)
  ) {
    next = "/student/set-password";
  }

  const destination = new URL(next, url.origin);

  try {
    const supabase = await createClient();

    let authError: Error | null = null;

    // Standard Supabase PKCE callback.

    if (code) {
      const { error } =
        await supabase.auth.exchangeCodeForSession(code);

      authError = error;
    }

    // Custom invitation and recovery callback.

    else if (tokenHash && type) {
      const allowedTypes = [
        "invite",
        "recovery",
        "signup",
        "magiclink",
        "email_change",
      ] as const;

      if (
        !allowedTypes.includes(
          type as typeof allowedTypes[number]
        )
      ) {
        authError = new Error("Invalid verification type.");
      } else {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: type as typeof allowedTypes[number],
        });

        authError = error;
      }
    } else {
      authError = new Error(
        "Verification token or authorization code is missing."
      );
    }

    if (authError) {
      console.error(
        "MedCraft authentication callback error:",
        authError
      );

      const errorUrl = new URL(
        "/student/login",
        url.origin
      );

      errorUrl.searchParams.set(
        "error",
        "Your account link has expired or is invalid. Request another link."
      );

      return NextResponse.redirect(errorUrl);
    }

    // Confirm authenticated user exists.

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.redirect(
        new URL("/student/login", url.origin)
      );
    }

    // Invite and recovery links both lead to the
    // respective password page selected by next.

    return NextResponse.redirect(destination);

  } catch (error) {
    console.error(
      "MedCraft authentication callback error:",
      error
    );

    return NextResponse.redirect(
      new URL("/student/login", url.origin)
    );
  }
}
