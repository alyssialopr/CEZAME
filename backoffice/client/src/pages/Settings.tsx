import React, { useEffect, useState } from 'react';
import { Header } from '../components/layout/Header.js';
import { Badge } from '../components/ui/Badge.js';
import api from '../services/api.js';
import {
  FlaskConical,
  Link as LinkIcon,
  Save,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface AppSettingsResponse {
  id: string;
  is_test_mode: boolean;
  feedback_form_url: string | null;
  updated_at?: string | null;
}

export const Settings: React.FC = () => {
  const [isTestMode, setIsTestMode] = useState(true);
  const [feedbackFormUrl, setFeedbackFormUrl] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    const fetchSettings = async () => {
      try {
        setLoading(true);
        const res = await api.get<AppSettingsResponse>('/settings');
        if (!active) return;
        setIsTestMode(Boolean(res.data.is_test_mode));
        setFeedbackFormUrl(res.data.feedback_form_url ?? '');
        setUpdatedAt(res.data.updated_at ?? null);
      } catch (err: any) {
        if (!active) return;
        setFeedback({
          kind: 'error',
          message: err?.response?.data?.error || 'Impossible de charger les paramètres de l’application.',
        });
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchSettings();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedUrl = feedbackFormUrl.trim();
    if (trimmedUrl) {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setFeedback({
            kind: 'error',
            message: 'Le lien du formulaire doit commencer par http:// ou https://.',
          });
          return;
        }
      } catch {
        setFeedback({
          kind: 'error',
          message: 'Le lien du formulaire est invalide.',
        });
        return;
      }
    }

    try {
      setSaving(true);
      const res = await api.put<AppSettingsResponse>('/settings', {
        is_test_mode: isTestMode,
        feedback_form_url: trimmedUrl || null,
      });
      setIsTestMode(Boolean(res.data.is_test_mode));
      setFeedbackFormUrl(res.data.feedback_form_url ?? '');
      setUpdatedAt(res.data.updated_at ?? null);
      setFeedback({
        kind: 'success',
        message: 'Paramètres enregistrés et appliqués à l’application.',
      });
    } catch (err: any) {
      setFeedback({
        kind: 'error',
        message: err?.response?.data?.error || 'Erreur lors de l’enregistrement des paramètres.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/70">
      <Header
        title="Paramètres de l’application"
        subtitle="Contrôlez le mode test et le formulaire d’avis affiché aux utilisateurs"
      />

      <main className="p-8 max-w-4xl">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Chargement des paramètres...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {feedback && (
              <div
                data-testid="settings-feedback"
                className={`flex items-center gap-3 p-4 rounded-2xl border text-sm font-medium ${
                  feedback.kind === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {feedback.kind === 'success' ? (
                  <CheckCircle2 size={18} className="shrink-0" />
                ) : (
                  <AlertCircle size={18} className="shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            {/* Carte 1 : Mode Test / Mode Normal */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                    <FlaskConical size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-bold text-slate-900">Mode de l’application</h2>
                      <Badge variant={isTestMode ? 'warning' : 'success'}>
                        {isTestMode ? 'Mode Test actif' : 'Mode Normal'}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      Basculez entre la période de test et le mode normal de production.
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    data-testid="test-mode-toggle"
                    checked={isTestMode}
                    onChange={(e) => setIsTestMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-7 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-purple-600"></div>
                </label>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={13} className="text-purple-600" />
                  Fonctionnalités activées uniquement en Mode Test
                </p>
                <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                  <li>Badge « Session Testeur MVP » dans les paramètres de l’application.</li>
                  <li>Bouton « Réinitialiser le parcours de test » pour enchaîner les sessions testeurs.</li>
                  <li>Section « Ton Avis de Testeur » dans les paramètres.</li>
                  <li>Modal de redirection vers le formulaire d’avis à la fin d’un exercice (si un lien est configuré).</li>
                </ul>
              </div>
            </section>

            {/* Carte 2 : Lien du formulaire externe */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <LinkIcon size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Formulaire d’avis externe</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Lien affiché dans la modal à la fin d’un exercice pendant la période de test.
                    Si le champ est vide, aucune modal ne s’affichera.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="feedback-form-url"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                >
                  URL du formulaire (Google Forms, Tally, Typeform…)
                </label>
                <div className="flex gap-2">
                  <input
                    id="feedback-form-url"
                    data-testid="feedback-form-url-input"
                    type="url"
                    value={feedbackFormUrl}
                    onChange={(e) => setFeedbackFormUrl(e.target.value)}
                    placeholder="https://forms.gle/..."
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {feedbackFormUrl.trim() && (
                    <a
                      href={feedbackFormUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      <ExternalLink size={14} />
                      Tester
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* Pied de formulaire */}
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-400">
                {updatedAt
                  ? `Dernière mise à jour : ${new Date(updatedAt).toLocaleString('fr-FR')}`
                  : 'Configuration par défaut'}
              </p>

              <button
                type="submit"
                data-testid="save-settings-button"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition shadow-sm shadow-blue-600/20"
              >
                <Save size={16} />
                <span>{saving ? 'Enregistrement...' : 'Enregistrer'}</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};
