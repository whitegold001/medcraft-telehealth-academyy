-- =========================================================
-- MEDCRAFT CAREER LAUNCH & ACADEMY JOB BOARD
-- Independent tables: does not alter existing course records.
-- =========================================================

CREATE TABLE IF NOT EXISTS public.career_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    company_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Medical Virtual Assistant',
    location TEXT NOT NULL DEFAULT 'Remote',
    work_mode TEXT NOT NULL DEFAULT 'Remote'
      CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
    employment_type TEXT NOT NULL DEFAULT 'Full-time'
      CHECK (employment_type IN ('Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance')),
    salary_range TEXT,
    description TEXT NOT NULL,
    responsibilities TEXT,
    requirements TEXT NOT NULL,
    application_instructions TEXT,
    application_deadline DATE,
    status TEXT NOT NULL DEFAULT 'draft'
      CHECK (status IN ('draft', 'published', 'closed', 'archived')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.career_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.career_jobs(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    cover_note TEXT NOT NULL,
    resume_url TEXT,
    portfolio_url TEXT,
    status TEXT NOT NULL DEFAULT 'submitted'
      CHECK (status IN ('submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn')),
    admin_notes TEXT,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT career_applications_one_per_student_job UNIQUE (job_id, student_id)
);

CREATE INDEX IF NOT EXISTS career_jobs_status_deadline_idx
  ON public.career_jobs (status, application_deadline, created_at DESC);
CREATE INDEX IF NOT EXISTS career_jobs_category_idx
  ON public.career_jobs (category, work_mode);
CREATE INDEX IF NOT EXISTS career_applications_student_created_idx
  ON public.career_applications (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS career_applications_job_status_idx
  ON public.career_applications (job_id, status, created_at DESC);

ALTER TABLE public.career_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_applications ENABLE ROW LEVEL SECURITY;

-- All access runs through authenticated, role-checked server APIs.
REVOKE ALL ON TABLE public.career_jobs FROM anon, authenticated;
REVOKE ALL ON TABLE public.career_applications FROM anon, authenticated;
GRANT ALL ON TABLE public.career_jobs TO service_role;
GRANT ALL ON TABLE public.career_applications TO service_role;

NOTIFY pgrst, 'reload schema';
