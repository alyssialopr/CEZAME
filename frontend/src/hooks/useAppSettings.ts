import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface AppSettings {
  isTestMode: boolean;
  feedbackFormUrl: string | null;
}

const DEFAULT_APP_SETTINGS: AppSettings = {
  isTestMode: false,
  feedbackFormUrl: null,
};

const SETTINGS_STALE_TIME_MS = 60 * 1000;

export async function fetchAppSettings(): Promise<AppSettings> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('is_test_mode, feedback_form_url')
      .eq('id', 'default')
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_APP_SETTINGS;
    }

    const trimmedUrl = typeof data.feedback_form_url === 'string'
      ? data.feedback_form_url.trim()
      : '';

    return {
      isTestMode: Boolean(data.is_test_mode),
      feedbackFormUrl: trimmedUrl || null,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function useAppSettings() {
  const query = useQuery<AppSettings>({
    queryKey: ['app_settings'],
    queryFn: fetchAppSettings,
    staleTime: SETTINGS_STALE_TIME_MS,
  });

  const data = query.data ?? DEFAULT_APP_SETTINGS;

  return {
    isTestMode: data.isTestMode,
    feedbackFormUrl: data.feedbackFormUrl,
    isLoading: query.isLoading,
  };
}
