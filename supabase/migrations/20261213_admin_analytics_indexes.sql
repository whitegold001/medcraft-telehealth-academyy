-- Optional MedCraft Admin Analytics performance indexes.
-- Safe to run once in Supabase SQL Editor; no application data is changed.
CREATE INDEX IF NOT EXISTS profiles_role_created_at_analytics_idx
ON public.profiles (role, created_at DESC);

CREATE INDEX IF NOT EXISTS course_enrollments_enrolled_at_analytics_idx
ON public.course_enrollments (enrolled_at DESC);

CREATE INDEX IF NOT EXISTS course_enrollments_payment_enrollment_analytics_idx
ON public.course_enrollments (payment_status, enrollment_status);

CREATE INDEX IF NOT EXISTS live_classes_status_scheduled_at_analytics_idx
ON public.live_classes (status, scheduled_at DESC);

CREATE INDEX IF NOT EXISTS certificates_status_analytics_idx
ON public.certificates (status);

CREATE INDEX IF NOT EXISTS assessment_results_submitted_at_analytics_idx
ON public.assessment_results (submitted_at DESC);

CREATE INDEX IF NOT EXISTS student_notifications_read_created_at_analytics_idx
ON public.student_notifications (is_read, created_at DESC);
