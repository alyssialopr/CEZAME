-- ====================================================================
-- MIGRATION: Configuration globale de l'application (Mode Test & Formulaire d'avis)
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.app_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    is_test_mode BOOLEAN NOT NULL DEFAULT true,
    feedback_form_url TEXT DEFAULT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (id, is_test_mode, feedback_form_url)
VALUES ('default', true, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read for app_settings') THEN
    CREATE POLICY "Public read for app_settings"
      ON public.app_settings FOR SELECT
      USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage app_settings') THEN
    CREATE POLICY "Admins manage app_settings"
      ON public.app_settings FOR ALL
      USING (public.is_admin(auth.uid()));
  END IF;
END $$;
