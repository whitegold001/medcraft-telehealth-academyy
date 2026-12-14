-- =====================================================
-- MEDCRAFT INTERACTIVE MEDICAL SKILLS LAB
-- Uses fictional training cases only. Not for real patient data.
-- Written responses require instructor review.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.skill_scenarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'Beginner',
    description TEXT NOT NULL,
    instructions TEXT NOT NULL,
    patient_case JSONB NOT NULL DEFAULT '{}'::jsonb,
    time_limit_minutes INTEGER NOT NULL DEFAULT 20 CHECK (time_limit_minutes BETWEEN 5 AND 180),
    pass_mark INTEGER NOT NULL DEFAULT 70 CHECK (pass_mark BETWEEN 0 AND 100),
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.skill_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id UUID NOT NULL REFERENCES public.skill_scenarios(id) ON DELETE CASCADE,
    question_order INTEGER NOT NULL,
    question_type TEXT NOT NULL CHECK (question_type IN ('multiple_choice', 'short_text', 'documentation')),
    question_text TEXT NOT NULL,
    options JSONB NOT NULL DEFAULT '[]'::jsonb,
    correct_answer TEXT,
    explanation TEXT,
    rubric TEXT,
    max_points INTEGER NOT NULL DEFAULT 10 CHECK (max_points BETWEEN 1 AND 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT skill_questions_scenario_order_unique UNIQUE (scenario_id, question_order)
);

CREATE TABLE IF NOT EXISTS public.skill_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    scenario_id UUID NOT NULL REFERENCES public.skill_scenarios(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'in_progress'
      CHECK (status IN ('in_progress', 'pending_review', 'graded', 'abandoned')),
    score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
    max_score INTEGER NOT NULL DEFAULT 0 CHECK (max_score >= 0),
    pass_mark INTEGER NOT NULL DEFAULT 70 CHECK (pass_mark BETWEEN 0 AND 100),
    passed BOOLEAN,
    is_late BOOLEAN NOT NULL DEFAULT FALSE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,
    graded_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    instructor_feedback TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.skill_attempt_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID NOT NULL REFERENCES public.skill_attempts(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.skill_questions(id) ON DELETE RESTRICT,
    answer_text TEXT NOT NULL DEFAULT '',
    awarded_points INTEGER,
    instructor_feedback TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT skill_attempt_answers_unique UNIQUE (attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS skill_scenarios_published_idx
    ON public.skill_scenarios (is_published, category);
CREATE INDEX IF NOT EXISTS skill_questions_scenario_order_idx
    ON public.skill_questions (scenario_id, question_order);
CREATE INDEX IF NOT EXISTS skill_attempts_student_created_idx
    ON public.skill_attempts (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS skill_attempts_status_created_idx
    ON public.skill_attempts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS skill_attempt_answers_attempt_idx
    ON public.skill_attempt_answers (attempt_id);

-- All access is through authenticated, role-checked server APIs.
ALTER TABLE public.skill_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_attempt_answers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.skill_scenarios FROM anon, authenticated;
REVOKE ALL ON TABLE public.skill_questions FROM anon, authenticated;
REVOKE ALL ON TABLE public.skill_attempts FROM anon, authenticated;
REVOKE ALL ON TABLE public.skill_attempt_answers FROM anon, authenticated;

GRANT ALL ON TABLE public.skill_scenarios TO service_role;
GRANT ALL ON TABLE public.skill_questions TO service_role;
GRANT ALL ON TABLE public.skill_attempts TO service_role;
GRANT ALL ON TABLE public.skill_attempt_answers TO service_role;

-- -----------------------------------------------------
-- Seed 3 fictional training scenarios (safe to rerun).
-- -----------------------------------------------------

INSERT INTO public.skill_scenarios
(slug, title, category, level, description, instructions, patient_case, time_limit_minutes, pass_mark, is_published)
VALUES
(
  'patient-intake-foundations',
  'Patient Intake & Registration Foundations',
  'Patient Intake',
  'Beginner',
  'Practise confirming identity, collecting registration details and escalating missing or inconsistent information.',
  'Review the fictional case. Answer the knowledge questions and complete the written intake handover. Do not invent missing information. Follow your organisation’s identity-verification and privacy procedures.',
  '{"patient_name":"Amara Okafor","date_of_birth":"1988-04-12","preferred_name":"Amara","contact_preference":"Phone","reason_for_visit":"New patient registration and a routine appointment request","missing_information":["Emergency contact","Preferred pharmacy"],"case_note":"The patient gives a phone number that differs from the number on the old registration form. No identity verification has yet been completed."}'::jsonb,
  20, 70, TRUE
),
(
  'ehr-documentation-quality',
  'EHR Documentation & Record Quality',
  'EHR Documentation',
  'Intermediate',
  'Practise producing clear, factual documentation while distinguishing reported information from verified information.',
  'Use only details supplied in the fictional case. Do not diagnose, infer findings or add clinical information that was not provided. Complete the structured documentation tasks for instructor review.',
  '{"patient_name":"Daniel Mensah","visit_type":"Telehealth follow-up","reported_concern":"The patient says they have had a headache since yesterday.","reported_medication":"The patient says they took a medicine but cannot recall its name.","observations":"No vital signs or examination findings were supplied in this scenario.","documentation_warning":"Do not add an unsupported diagnosis, medication name, vital sign or examination finding."}'::jsonb,
  25, 75, TRUE
),
(
  'telehealth-communication-escalation',
  'Telehealth Communication & Escalation',
  'Telehealth Support',
  'Intermediate',
  'Practise professional communication, privacy checks and prompt escalation of urgent concerns to the licensed clinical team.',
  'This is a workflow simulation, not a clinical diagnosis exercise. Do not provide medical advice or independently triage. Select the safe administrative response and document the escalation clearly.',
  '{"patient_name":"Fictional caller","contact_channel":"Telephone connected to a telehealth appointment","reported_concern":"The caller says they are experiencing a sudden severe symptom and feels unsafe waiting for the routine appointment.","staff_role":"Medical Virtual Assistant","key_rule":"The assistant must not diagnose or delay urgent escalation. Follow the organisation emergency protocol and alert the licensed clinical team immediately."}'::jsonb,
  15, 75, TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  level = EXCLUDED.level,
  description = EXCLUDED.description,
  instructions = EXCLUDED.instructions,
  patient_case = EXCLUDED.patient_case,
  time_limit_minutes = EXCLUDED.time_limit_minutes,
  pass_mark = EXCLUDED.pass_mark,
  is_published = EXCLUDED.is_published,
  updated_at = NOW();

-- Seed questions by stable scenario slug + question order.
INSERT INTO public.skill_questions
(scenario_id, question_order, question_type, question_text, options, correct_answer, explanation, rubric, max_points)
SELECT s.id, q.question_order, q.question_type, q.question_text, q.options, q.correct_answer, q.explanation, q.rubric, q.max_points
FROM public.skill_scenarios s
JOIN (VALUES
  ('patient-intake-foundations', 1, 'multiple_choice', 'The patient’s phone number conflicts with an older registration record. What should you do first?', '["Replace the old number immediately","Follow identity-verification and contact-update procedures before changing the record","Ignore the difference","Ask another patient to confirm the number"]'::jsonb, 'Follow identity-verification and contact-update procedures before changing the record', 'A conflicting identifier should be verified using the organisation’s approved process before the record is changed.', NULL, 10),
  ('patient-intake-foundations', 2, 'multiple_choice', 'Which action is appropriate when the emergency contact is missing?', '["Invent a likely contact","Leave the field blank or mark it pending according to policy, then ask the patient through the approved process","Copy another patient’s contact","Enter the clinic number as the emergency contact"]'::jsonb, 'Leave the field blank or mark it pending according to policy, then ask the patient through the approved process', 'Never fabricate patient information. Record missing information transparently and follow the approved process.', NULL, 10),
  ('patient-intake-foundations', 3, 'short_text', 'Write a concise intake handover for the clinical/admin team. Mention the conflicting phone number and the two missing fields. Do not invent details.', '[]'::jsonb, NULL, NULL, 'Award points for factual summary, explicit mention that the phone number requires verification, identification of missing emergency contact and preferred pharmacy, and no invented details.', 20),

  ('ehr-documentation-quality', 1, 'multiple_choice', 'The patient cannot remember the name of the medicine they took. How should this be documented?', '["Guess a common medicine","Record that the patient reports taking a medicine but cannot recall its name","Choose a medicine from the medication list","Leave the entire encounter undocumented"]'::jsonb, 'Record that the patient reports taking a medicine but cannot recall its name', 'Documentation should distinguish patient-reported information from verified medication details.', NULL, 10),
  ('ehr-documentation-quality', 2, 'multiple_choice', 'No vital signs or examination findings were supplied. What should the note contain?', '["Normal vital signs","A normal examination","No findings were supplied; do not document unobserved findings","Estimated values"]'::jsonb, 'No findings were supplied; do not document unobserved findings', 'Never invent observations, measurements or examination findings.', NULL, 10),
  ('ehr-documentation-quality', 3, 'documentation', 'Write a brief, neutral EHR note using only the details provided in the case. Clearly attribute statements to the patient and identify information that remains unverified.', '[]'::jsonb, NULL, NULL, 'Award points for concise neutral language, clear attribution to the patient, documenting unknown medication name and avoiding diagnosis or unsupported clinical findings.', 20),

  ('telehealth-communication-escalation', 1, 'multiple_choice', 'A caller reports a sudden severe symptom and feels unsafe waiting. What is the safest action for a Medical Virtual Assistant?', '["Reassure the caller that it is probably harmless","Give a diagnosis","Follow the organisation’s emergency protocol and immediately alert the licensed clinical team; do not delay urgent help","Tell the caller to wait for the next routine appointment"]'::jsonb, 'Follow the organisation’s emergency protocol and immediately alert the licensed clinical team; do not delay urgent help', 'The assistant must not diagnose or delay escalation of a potentially urgent concern. Follow the organisation’s emergency protocol.', NULL, 10),
  ('telehealth-communication-escalation', 2, 'multiple_choice', 'Before discussing personal information during a telehealth call, what should be confirmed?', '["The caller’s favourite hospital","The caller’s identity and privacy using the approved verification procedure","The caller’s social media profile","Nothing is required"]'::jsonb, 'The caller’s identity and privacy using the approved verification procedure', 'Verify identity and privacy according to organisational policy before disclosing confidential information.', NULL, 10),
  ('telehealth-communication-escalation', 3, 'short_text', 'Write a short escalation handover that states what the caller reported, what you did, and who needs to be notified. Do not diagnose or provide treatment advice.', '[]'::jsonb, NULL, NULL, 'Award points for factual description, immediate escalation, following emergency protocol, no diagnosis, and clear handover to the licensed clinical team.', 20)
) AS q(slug, question_order, question_type, question_text, options, correct_answer, explanation, rubric, max_points)
ON q.slug = s.slug
ON CONFLICT (scenario_id, question_order) DO UPDATE SET
  question_type = EXCLUDED.question_type,
  question_text = EXCLUDED.question_text,
  options = EXCLUDED.options,
  correct_answer = EXCLUDED.correct_answer,
  explanation = EXCLUDED.explanation,
  rubric = EXCLUDED.rubric,
  max_points = EXCLUDED.max_points;
