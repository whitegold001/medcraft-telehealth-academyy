-- =====================================================
-- MEDCRAFT STUDENT PROFILE & ACCOUNT SETTINGS
-- Stores student notification preferences.
-- Profile details remain in the existing profiles table.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.student_preferences (
    student_id UUID PRIMARY KEY
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    live_class_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    academy_announcements BOOLEAN NOT NULL DEFAULT TRUE,
    assessment_updates BOOLEAN NOT NULL DEFAULT TRUE,
    certificate_updates BOOLEAN NOT NULL DEFAULT TRUE,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.student_preferences ENABLE ROW LEVEL SECURITY;

-- The Account Settings API authenticates the user and accesses this
-- table with the service role on the server. Do not expose the table
-- directly to browser clients.
REVOKE ALL ON TABLE public.student_preferences FROM anon, authenticated;
GRANT ALL ON TABLE public.student_preferences TO service_role;

CREATE INDEX IF NOT EXISTS student_preferences_updated_at_idx
ON public.student_preferences (updated_at DESC);

