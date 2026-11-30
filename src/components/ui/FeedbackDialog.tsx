import React, { useEffect, useRef } from 'react';
import { appDialog } from '../../contexts/NotificationDialogContext';

export interface GenericFeedbackPayload {
  type?: string;
  message?: string | null;
  textFa?: string | null;
  title?: string;
  details?: string;
}

export interface FeedbackDialogProps {
  feedback?: GenericFeedbackPayload | null;
  successMessage?: string | null;
  errorMessage?: string | null;
  warningMessage?: string | null;
  infoMessage?: string | null;
  onClose?: () => void;
  onClearSuccess?: () => void;
  onClearError?: () => void;
  onClearWarning?: () => void;
  onClearInfo?: () => void;
}

/**
 * Bridges component-level `feedback` / `successMessage` / `errorMessage` states
 * seamlessly into the global sleek NotificationDialog modal.
 */
export const FeedbackDialog: React.FC<FeedbackDialogProps> = ({
  feedback,
  successMessage,
  errorMessage,
  warningMessage,
  infoMessage,
  onClose,
  onClearSuccess,
  onClearError,
  onClearWarning,
  onClearInfo,
}) => {
  const shownKeyRef = useRef<string | null>(null);
  const shownDirectKeysRef = useRef<Record<string, string | null>>({});

  const feedbackMsg = feedback?.message || feedback?.textFa || '';
  const feedbackType = (feedback?.type || 'info').toLowerCase();

  useEffect(() => {
    if (!feedbackMsg) {
      shownKeyRef.current = null;
      return;
    }
    const key = `${feedbackType}:${feedbackMsg}`;
    if (shownKeyRef.current === key) return;
    shownKeyRef.current = key;

    const mappedType =
      feedbackType === 'success' ||
      feedbackType === 'error' ||
      feedbackType === 'warning' ||
      feedbackType === 'info'
        ? feedbackType
        : 'info';

    appDialog
      .notify(mappedType, feedbackMsg, {
        title: feedback?.title,
        details: feedback?.details,
      })
      .finally(() => {
        shownKeyRef.current = null;
        onClose?.();
      });
  }, [feedbackMsg, feedbackType, feedback?.title, feedback?.details, onClose]);

  useEffect(() => {
    const entries: Array<{
      slot: 'success' | 'error' | 'warning' | 'info';
      msg?: string | null;
      clear?: () => void;
    }> = [
      { slot: 'success', msg: successMessage, clear: onClearSuccess || onClose },
      { slot: 'error', msg: errorMessage, clear: onClearError || onClose },
      { slot: 'warning', msg: warningMessage, clear: onClearWarning || onClose },
      { slot: 'info', msg: infoMessage, clear: onClearInfo || onClose },
    ];

    entries.forEach(({ slot, msg, clear }) => {
      if (!msg) {
        shownDirectKeysRef.current[slot] = null;
        return;
      }
      const key = `${slot}:${msg}`;
      if (shownDirectKeysRef.current[slot] === key) return;
      shownDirectKeysRef.current[slot] = key;

      appDialog.notify(slot, msg).finally(() => {
        shownDirectKeysRef.current[slot] = null;
        clear?.();
      });
    });
  }, [
    successMessage,
    errorMessage,
    warningMessage,
    infoMessage,
    onClose,
    onClearSuccess,
    onClearError,
    onClearWarning,
    onClearInfo,
  ]);

  return null;
};
