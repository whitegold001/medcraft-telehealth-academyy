import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // Next.js only exposes NEXT_PUBLIC_* variables to the browser, and it
  // replaces them at build time, so each one must be read by its full name.
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");

  const supabaseKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "");

  if (!supabaseUrl) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is missing. Add it to .env.local and restart the dev server."
    );
  }

  if (!/^https?:\/\//i.test(supabaseUrl)) {
    throw new Error(
      `NEXT_PUBLIC_SUPABASE_URL must start with https:// (current value: "${supabaseUrl}").`
    );
  }

  if (!supabaseKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY is missing. Add it to .env.local and restart the dev server."
    );
  }

  return createBrowserClient(supabaseUrl, supabaseKey);
}