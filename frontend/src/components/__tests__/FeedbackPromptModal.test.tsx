import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { FeedbackPromptModal } from '@/components/FeedbackPromptModal';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'opened' })),
  WebBrowserPresentationStyle: { AUTOMATIC: 0 },
}));

jest.mock('@/services/trackerService', () => ({
  tracker: {
    trackClick: jest.fn(),
  },
}));

describe('FeedbackPromptModal', () => {
  it('ne rend rien lorsque visible=false', async () => {
    await render(
      <FeedbackPromptModal
        visible={false}
        feedbackFormUrl="https://forms.gle/test"
        onClose={jest.fn()}
      />
    );
    expect(screen.queryByTestId('feedback-prompt-modal')).toBeNull();
  });

  it('ouvre le lien externe et ferme la modal au clic sur Donner mon avis', async () => {
    const onClose = jest.fn();
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);

    await render(
      <FeedbackPromptModal
        visible={true}
        feedbackFormUrl="https://forms.gle/test"
        onClose={onClose}
      />
    );

    expect(screen.getByTestId('feedback-prompt-title')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('feedback-prompt-submit'));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    openUrlSpy.mockRestore();
  });

  it('ferme la modal au clic sur Plus tard', async () => {
    const onClose = jest.fn();
    await render(
      <FeedbackPromptModal
        visible={true}
        feedbackFormUrl="https://forms.gle/test"
        onClose={onClose}
      />
    );

    await fireEvent.press(screen.getByTestId('feedback-prompt-later'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
