import { Router } from 'express';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';
import { logAudit } from '../middleware/audit.js';

const router = Router();
router.use(requireAuth);

const DEFAULT_SETTINGS = {
  id: 'default',
  is_test_mode: true,
  feedback_form_url: null as string | null,
};

function normalizeFeedbackUrl(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Le lien du formulaire doit être une chaîne de caractères.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Le lien du formulaire doit commencer par http:// ou https://.' };
    }
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, error: 'Le lien du formulaire est invalide (URL attendue).' };
  }
}

router.get('/', async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('app_settings')
      .select('id, is_test_mode, feedback_form_url, updated_at')
      .eq('id', 'default')
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json(data || DEFAULT_SETTINGS);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/', async (req: AuthenticatedRequest, res) => {
  try {
    const { is_test_mode, feedback_form_url } = req.body ?? {};

    if (typeof is_test_mode !== 'boolean') {
      res.status(400).json({ error: 'Le champ is_test_mode (booléen) est requis.' });
      return;
    }

    const urlCheck = normalizeFeedbackUrl(feedback_form_url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('app_settings')
      .upsert(
        {
          id: 'default',
          is_test_mode,
          feedback_form_url: urlCheck.value,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('id, is_test_mode, feedback_form_url, updated_at')
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    await logAudit({
      adminId: req.user?.id,
      adminEmail: req.user?.email,
      action: 'UPDATE_APP_SETTINGS',
      targetType: 'app_settings',
      targetId: 'default',
      details: {
        is_test_mode,
        feedback_form_url: urlCheck.value,
      },
    });

    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
