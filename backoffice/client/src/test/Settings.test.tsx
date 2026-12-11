import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  default: { get: mocks.get, put: mocks.put },
}));

vi.mock('../contexts/AuthContext.js', () => ({
  useAuth: () => ({ user: { email: 'admin@cezame.app', role: 'superadmin' }, isSuperadmin: true }),
}));

import { Settings } from '../pages/Settings';

describe('Settings page', () => {
  beforeEach(() => {
    mocks.get.mockReset().mockResolvedValue({
      data: {
        id: 'default',
        is_test_mode: true,
        feedback_form_url: 'https://forms.gle/initial',
        updated_at: null,
      },
    });
    mocks.put.mockReset().mockResolvedValue({
      data: {
        id: 'default',
        is_test_mode: false,
        feedback_form_url: 'https://forms.gle/updated',
        updated_at: '2026-12-11T10:00:00.000Z',
      },
    });
  });

  it('charge et affiche les paramètres actuels', async () => {
    render(<Settings />);
    await waitFor(() => {
      expect(screen.getByTestId('test-mode-toggle')).toBeChecked();
    });
    expect(screen.getByTestId('feedback-form-url-input')).toHaveValue('https://forms.gle/initial');
  });

  it('permet de basculer en mode normal et de mettre à jour le lien du formulaire', async () => {
    render(<Settings />);
    await waitFor(() => {
      expect(screen.getByTestId('test-mode-toggle')).toBeChecked();
    });

    await userEvent.click(screen.getByTestId('test-mode-toggle'));
    const input = screen.getByTestId('feedback-form-url-input');
    await userEvent.clear(input);
    await userEvent.type(input, 'https://forms.gle/updated');
    await userEvent.click(screen.getByTestId('save-settings-button'));

    await waitFor(() => {
      expect(mocks.put).toHaveBeenCalledWith('/settings', {
        is_test_mode: false,
        feedback_form_url: 'https://forms.gle/updated',
      });
    });

    expect(screen.getByTestId('settings-feedback')).toHaveTextContent(
      'Paramètres enregistrés et appliqués à l’application.'
    );
  });
});
