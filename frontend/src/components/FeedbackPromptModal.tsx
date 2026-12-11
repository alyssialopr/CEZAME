import React from 'react';
import {
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { ExternalLink as ExternalLinkIcon, MessageSquareHeart } from 'lucide-react-native';
import { tracker } from '@/services/trackerService';

interface FeedbackPromptModalProps {
  visible: boolean;
  feedbackFormUrl: string;
  onClose: () => void;
}

export function FeedbackPromptModal({
  visible,
  feedbackFormUrl,
  onClose,
}: FeedbackPromptModalProps) {
  if (!visible) return null;

  const handleOpenForm = async () => {
    tracker.trackClick('feedback_prompt_open_form', { url: feedbackFormUrl });
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
          window.open(feedbackFormUrl, '_blank', 'noopener,noreferrer');
        } else {
          await Linking.openURL(feedbackFormUrl);
        }
      } else {
        await openBrowserAsync(feedbackFormUrl, {
          presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
        });
      }
    } catch (error) {
      console.error('[FeedbackPromptModal] Failed to open feedback URL', error);
    }
    onClose();
  };

  const handleLater = () => {
    tracker.trackClick('feedback_prompt_later');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleLater}>
      <View style={styles.overlay} testID="feedback-prompt-modal">
        <View style={styles.card}>
          <View style={styles.mascotWrapper}>
            <Image
              source={require('@/images/RicoHappy.svg')}
              style={styles.mascotImg}
              contentFit="contain"
            />
          </View>

          <View style={styles.badge}>
            <MessageSquareHeart size={16} color="#059669" />
            <Text style={styles.badgeText}>Période de test</Text>
          </View>

          <Text testID="feedback-prompt-title" style={styles.title}>
            Ton avis compte !
          </Text>

          <Text style={styles.subtitle}>
            Tu viens de terminer un exercice ! Prends 1 minute pour partager ton ressenti sur notre formulaire et nous aider à améliorer Cézame.
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity
              testID="feedback-prompt-submit"
              style={styles.primaryButton}
              onPress={handleOpenForm}
              activeOpacity={0.85}>
              <ExternalLinkIcon size={18} color="#1A1A1A" />
              <Text style={styles.primaryButtonText}>Donner mon avis</Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="feedback-prompt-later"
              style={styles.secondaryButton}
              onPress={handleLater}
              activeOpacity={0.75}>
              <Text style={styles.secondaryButtonText}>Plus tard</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  mascotWrapper: {
    width: 110,
    height: 110,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotImg: {
    width: '100%',
    height: '100%',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 10,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 22,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
  primaryButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#A8EA73',
    borderWidth: 2,
    borderColor: '#87CE4E',
    borderBottomWidth: 5,
    borderRadius: 16,
    paddingVertical: 14,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  secondaryButton: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
});
