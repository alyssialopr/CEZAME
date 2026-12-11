import { fetchAppSettings } from '@/hooks/useAppSettings';
import { onQuery } from '../../../test/fakeSupabase';

describe('fetchAppSettings', () => {
  it('retourne les paramètres configurés avec URL nettoyée', async () => {
    onQuery((c) => {
      if (c.table === 'app_settings') {
        return {
          data: {
            is_test_mode: true,
            feedback_form_url: '  https://forms.gle/test  ',
          },
        };
      }
      return undefined;
    });

    const result = await fetchAppSettings();
    expect(result).toEqual({
      isTestMode: true,
      feedbackFormUrl: 'https://forms.gle/test',
    });
  });

  it('normalise une URL vide en null', async () => {
    onQuery((c) => {
      if (c.table === 'app_settings') {
        return {
          data: {
            is_test_mode: true,
            feedback_form_url: '   ',
          },
        };
      }
      return undefined;
    });

    const result = await fetchAppSettings();
    expect(result).toEqual({
      isTestMode: true,
      feedbackFormUrl: null,
    });
  });

  it('retourne les valeurs par défaut sûres en cas d’erreur ou d’absence de données', async () => {
    onQuery((c) => {
      if (c.table === 'app_settings') {
        return { data: null, error: { message: 'relation not found' } };
      }
      return undefined;
    });

    const result = await fetchAppSettings();
    expect(result).toEqual({
      isTestMode: false,
      feedbackFormUrl: null,
    });
  });
});
