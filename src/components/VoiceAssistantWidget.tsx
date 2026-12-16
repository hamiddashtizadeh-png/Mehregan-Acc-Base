import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Send,
  CheckCircle2,
  XCircle,
  Sparkles,
  Wifi,
  WifiOff,
  FilePlus2,
  ShoppingCart,
  Radio,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { FoundationDataResponse } from '../types/foundation';
import { WorkspaceTab } from './layout/types';
import {
  VoiceAssistantMode,
  VoiceCommandExecutionPlan,
  interpretVoiceCommand,
} from '../utils/voiceCommandEngine';
import { AgentMessage, format3Digit } from '../utils/agentEngine';
import { normalizePersianText } from '../utils/persianOcrParser';
import {
  apiFetch,
  formatFetchErrorMessageFa,
  isFileProtocolRuntime,
  isNetworkFetchError,
} from '../utils/apiClient';
import { buildOfflineDatabaseBackup } from '../utils/offlineBackupRestore';

interface VoiceLogEntry {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  text: string;
  time: string;
  badgeFa?: string;
}

interface VoiceAssistantWidgetProps {
  foundationData: FoundationDataResponse | null;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenGlobalSearch?: () => void;
}

export const VoiceAssistantWidget: React.FC<VoiceAssistantWidgetProps> = ({
  foundationData,
  onRefresh,
  onNavigateTab,
  onOpenGlobalSearch,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceAssistantMode>('IDLE');
  const [isListening, setIsListening] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
  const [speechOutputEnabled, setSpeechOutputEnabled] = useState(true);
  const [interimText, setInterimText] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRecordingFallbackAudio, setIsRecordingFallbackAudio] = useState(false);
  const [micStatusNote, setMicStatusNote] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isMobileVoiceAllowed, setIsMobileVoiceAllowed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isWindowsDesktop = Boolean((window as any).mehreganDesktop?.isDesktop);
    if (isWindowsDesktop) return false;
    return typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : window.innerWidth < 768;
  });

  // Pending financial confirmation (expenses, receipts, invoices from agentEngine)
  const [pendingConfirmAgent, setPendingConfirmAgent] = useState<AgentMessage | null>(null);
  const [isCommittingPending, setIsCommittingPending] = useState(false);

  const [logs, setLogs] = useState<VoiceLogEntry[]>([
    {
      id: 'init',
      role: 'ASSISTANT',
      text: 'سلام! دستیار صوتی مهرگان آماده است (پشتیبانی آفلاین و آنلاین). میکروفون را بزنید و دستور بدهید؛ مثلاً:\n• «حساب فلان شخص رو بیار»\n• «یه فاکتور خرید جدید بزن» و اقلام را بگویید\n• «۵۰۰ هزار تومن هزینه حمل ثبت کن»',
      time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      badgeFa: 'آماده',
    },
  ]);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const isSpeakingRef = useRef(false);
  const shouldResumeAfterSpeakRef = useRef(false);
  const voiceModeRef = useRef<VoiceAssistantMode>(voiceMode);
  voiceModeRef.current = voiceMode;
  const continuousModeRef = useRef<boolean>(continuousMode);
  continuousModeRef.current = continuousMode;
  const foundationRef = useRef(foundationData);
  foundationRef.current = foundationData;
  const pendingConfirmRef = useRef(pendingConfirmAgent);
  pendingConfirmRef.current = pendingConfirmAgent;

  // Network listeners
  useEffect(() => {
    const onOn = () => setIsOnline(true);
    const onOff = () => setIsOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  // Auto-scroll conversation log
  useEffect(() => {
    if (isOpen && !isMinimized) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isOpen, isMinimized, interimText, pendingConfirmAgent]);

  // Restrict voice assistant exclusively to mobile viewports (never on Windows desktop / wide desktop screens)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).mehreganDesktop?.isDesktop) {
      setIsMobileVoiceAllowed(false);
      return;
    }
    const mq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 767px)') : null;
    const syncViewport = () => {
      setIsMobileVoiceAllowed(mq ? mq.matches : window.innerWidth < 768);
    };
    syncViewport();
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncViewport);
      return () => mq.removeEventListener('change', syncViewport);
    }
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  // Global triggers (Mobile Topbar button & shortcut — disabled on Windows/Desktop)
  useEffect(() => {
    if (!isMobileVoiceAllowed) {
      setIsOpen(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      setIsListening(false);
      setInterimText('');
      return;
    }

    const openHandler = (e?: Event) => {
      setIsOpen(true);
      setIsMinimized(false);
      const startMic = (e as CustomEvent)?.detail?.startListening;
      if (startMic) {
        setTimeout(() => startListeningRef.current?.(), 150);
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'v') || (e.altKey && e.key.toLowerCase() === 'm')) {
        e.preventDefault();
        setIsOpen(true);
        setIsMinimized(false);
        setTimeout(() => startListeningRef.current?.(), 150);
      }
    };
    window.addEventListener('open-mehregan-voice-assistant', openHandler);
    window.addEventListener('keydown', keyHandler);
    return () => {
      window.removeEventListener('open-mehregan-voice-assistant', openHandler);
      window.removeEventListener('keydown', keyHandler);
    };
  }, [isMobileVoiceAllowed]);

  const appendLog = useCallback((role: VoiceLogEntry['role'], text: string, badgeFa?: string) => {
    setLogs((prev) => [
      ...prev.slice(-30),
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role,
        text,
        time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        badgeFa,
      },
    ]);
  }, []);

  const stopSpeechRecognition = useCallback(() => {
    shouldResumeAfterSpeakRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const speakResponse = useCallback(
    (text: string, resumeAfter = false) => {
      if (!speechOutputEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (resumeAfter && continuousModeRef.current) {
          setTimeout(() => startListeningRef.current?.(), 250);
        }
        return;
      }

      try {
        window.speechSynthesis.cancel();
        // Temporarily pause mic so it does not capture TTS output
        if (recognitionRef.current) {
          try {
            recognitionRef.current.onend = null;
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
          recognitionRef.current = null;
          setIsListening(false);
        }

        const clean = text.replace(/[*#_`~•]/g, ' ').replace(/\s+/g, ' ').trim();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = 'fa-IR';
        utterance.rate = 1.05;
        isSpeakingRef.current = true;

        const finishSpeak = () => {
          isSpeakingRef.current = false;
          if (resumeAfter && continuousModeRef.current) {
            setTimeout(() => startListeningRef.current?.(), 300);
          }
        };

        utterance.onend = finishSpeak;
        utterance.onerror = finishSpeak;
        window.speechSynthesis.speak(utterance);

        // Safety fallback in case browser TTS doesn't fire onend
        setTimeout(() => {
          if (isSpeakingRef.current) {
            isSpeakingRef.current = false;
            if (resumeAfter && continuousModeRef.current) {
              startListeningRef.current?.();
            }
          }
        }, Math.min(8000, Math.max(2000, clean.length * 90)));
      } catch {
        isSpeakingRef.current = false;
        if (resumeAfter && continuousModeRef.current) {
          setTimeout(() => startListeningRef.current?.(), 250);
        }
      }
    },
    [speechOutputEnabled]
  );

  // Commit a pending financial transaction (from agentEngine)
  const commitPendingAgentAction = useCallback(
    async (msg: AgentMessage) => {
      setIsCommittingPending(true);
      try {
        const card = msg.cardAction;
        if (msg.intent === 'ACTION_CREATE_EXPENSE' && card?.expensePayload) {
          const ep = card.expensePayload;
          const res = await fetch('/api/treasury/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              titleFa: ep.title,
              amount: ep.amount,
              categoryFa: ep.category,
              cashBoxId: ep.cashBoxId || 1,
              dateJalali: ep.dateJalali,
              descriptionFa: `ثبت صوتی هوشمند - ${ep.title}`,
            }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.messageFa || 'خطا در ثبت هزینه');
          appendLog('ASSISTANT', `هزینه «${ep.title}» به مبلغ ${format3Digit(ep.amount)} تومان با موفقیت ثبت شد.`, 'ثبت شد');
          speakResponse('هزینه با موفقیت ثبت شد.', continuousModeRef.current);
          setPendingConfirmAgent(null);
          await onRefresh();
          return;
        }

        if (msg.intent === 'ACTION_CREATE_PAYMENT_RECEIPT' && card?.paymentReceiptPayload) {
          const p = card.paymentReceiptPayload;
          const res = await fetch('/api/treasury/transactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: p.type === 'PAYMENT' ? 'PAYMENT' : 'RECEIPT',
              partyId: p.partyId || 1,
              amountIrr: Math.round(p.amount * 10),
              paymentMethod: p.paymentMethod,
              bankAccountId: p.bankAccountId || 1,
              cashBoxId: p.cashBoxId || 1,
              dateJalali: p.dateJalali,
              descriptionFa: `ثبت صوتی ${p.type === 'PAYMENT' ? 'پرداخت' : 'دریافت'} - ${p.partyName}`,
            }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.messageFa || 'خطا در ثبت دریافت/پرداخت');
          appendLog('ASSISTANT', `قبض ${p.type === 'RECEIPT' ? 'دریافت' : 'پرداخت'} برای «${p.partyName}» به مبلغ ${format3Digit(p.amount)} تومان ثبت شد.`, 'ثبت شد');
          speakResponse('تراکنش با موفقیت ثبت شد.', continuousModeRef.current);
          setPendingConfirmAgent(null);
          await onRefresh();
          return;
        }

        if (msg.intent === 'ACTION_CREATE_JOURNAL_VOUCHER' && card?.journalVoucherPayload) {
          const jv = card.journalVoucherPayload;
          const res = await fetch('/api/accounting/documents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              docDateJalali: jv.dateJalali,
              docType: 'GENERAL',
              descriptionFa: jv.description,
              entries: jv.entries.map((e) => ({
                accountCode: e.accountCode,
                descriptionFa: jv.description,
                debitIrr: Math.round(e.debitIrr * 10),
                creditIrr: Math.round(e.creditIrr * 10),
              })),
            }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.messageFa || 'خطا در ثبت سند حسابداری');
          appendLog('ASSISTANT', `سند حسابداری «${jv.description}» ثبت شد.`, 'ثبت شد');
          speakResponse('سند حسابداری ثبت شد.', continuousModeRef.current);
          setPendingConfirmAgent(null);
          await onRefresh();
          return;
        }

        if (msg.intent === 'ACTION_CREATE_INVOICE' && card?.invoicePayload) {
          const inv = card.invoicePayload;
          const fd = foundationRef.current;
          const resolvedWh = inv.warehouseId || fd?.warehouses?.[0]?.id || 1;
          const resolvedPartyId = inv.partyId || fd?.parties?.[0]?.id || 1;
          const mappedItems = (inv.items || []).map((it) => ({
            title: it.title,
            itemId: it.itemId,
            quantity: it.quantity || 1,
            unitPrice: it.unitPrice || inv.totalAmount,
            totalPrice: it.totalPrice || inv.totalAmount,
          }));

          const res = await fetch('/api/ai/commit-document-action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: inv.type === 'PURCHASE' ? 'REGISTER_PURCHASE' : 'REGISTER_SALE',
              payload: {
                partyId: resolvedPartyId,
                partyName: inv.partyName,
                warehouseId: resolvedWh,
                items: mappedItems,
                totalAmount: inv.totalAmount,
                notes: 'ثبت مستقیم با دستیار صوتی',
              },
            }),
          });
          const data = await res.json();
          if (!data.ok && !data.success) throw new Error(data.messageFa || 'خطا در ثبت فاکتور');
          appendLog('ASSISTANT', data.messageFa || 'فاکتور با موفقیت ثبت شد.', 'ثبت شد');
          speakResponse('فاکتور با موفقیت ثبت شد.', continuousModeRef.current);
          setPendingConfirmAgent(null);
          await onRefresh();
        }
      } catch (err) {
        const msgErr = err instanceof Error ? err.message : 'خطا در ثبت عملیات';
        appendLog('SYSTEM', `⚠️ ${msgErr}`);
        speakResponse(msgErr, false);
      } finally {
        setIsCommittingPending(false);
      }
    },
    [appendLog, onRefresh, speakResponse]
  );

  // Trigger DB Backup Download directly via voice
  const triggerBackupDownload = useCallback(async () => {
    try {
      let backupObj: unknown;
      if (foundationData?.connection?.connectionStatus === 'OFFLINE_STANDALONE') {
        backupObj = buildOfflineDatabaseBackup(foundationData);
      } else {
        try {
          const res = await apiFetch('/api/settings/backup');
          const data = await res.json();
          if (!res.ok || !data.ok || !data.backup) {
            throw new Error(data.messageFa || 'خطا در دریافت فایل پشتیبان');
          }
          backupObj = data.backup;
        } catch (fetchErr) {
          if (foundationData && isFileProtocolRuntime() && isNetworkFetchError(fetchErr)) {
            backupObj = buildOfflineDatabaseBackup(foundationData);
          } else {
            throw fetchErr;
          }
        }
      }
      const jsonText = JSON.stringify(backupObj, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mehregan-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      appendLog('ASSISTANT', `فایل پشتیبان (${a.download}) با موفقیت دانلود شد.`, 'بکاپ');
    } catch (err) {
      appendLog('SYSTEM', formatFetchErrorMessageFa(err, 'خطا در دانلود فایل پشتیبان'));
    }
  }, [appendLog, foundationData]);

  // Execute VoiceCommandExecutionPlan across the ERP app
  const executePlan = useCallback(
    async (plan: VoiceCommandExecutionPlan) => {
      if (plan.nextMode !== undefined) {
        setVoiceMode(plan.nextMode);
      }

      if (plan.navigateSubTab && plan.navigateTab) {
        const subPayload = {
          tab: plan.navigateTab,
          subTab: plan.navigateSubTab,
          openNewItem: plan.openModal === 'NEW_ITEM',
        };
        (window as any).__mehreganPendingVoiceSubTab = subPayload;
        window.dispatchEvent(new CustomEvent('mehregan:voice-subtab', { detail: subPayload }));
      } else if (plan.openModal === 'NEW_ITEM') {
        const subPayload = { tab: 'INVENTORY', subTab: 'ITEMS', openNewItem: true };
        (window as any).__mehreganPendingVoiceSubTab = subPayload;
        window.dispatchEvent(new CustomEvent('mehregan:voice-subtab', { detail: subPayload }));
      }

      if (plan.partyAction) {
        (window as any).__mehreganPendingVoicePartyAction = plan.partyAction;
        window.dispatchEvent(new CustomEvent('mehregan:voice-party-action', { detail: plan.partyAction }));
      }

      if (plan.purchaseDirective) {
        (window as any).__mehreganPendingVoicePurchaseCmd = plan.purchaseDirective;
        window.dispatchEvent(
          new CustomEvent('mehregan:voice-purchase-invoice', { detail: plan.purchaseDirective })
        );
      }

      if (plan.salesDirective) {
        (window as any).__mehreganPendingVoiceSalesCmd = plan.salesDirective;
        window.dispatchEvent(
          new CustomEvent('mehregan:voice-sales-invoice', { detail: plan.salesDirective })
        );
      }

      if (plan.navigateTab) {
        onNavigateTab(plan.navigateTab);
      }

      if (plan.openModal === 'AI_SCANNER') {
        window.dispatchEvent(new CustomEvent('open-ai-doc-scanner'));
      } else if (plan.openModal === 'GLOBAL_SEARCH') {
        onOpenGlobalSearch?.();
      } else if (plan.openModal === 'DOWNLOAD_BACKUP') {
        await triggerBackupDownload();
      }

      if (
        plan.agentResult &&
        (plan.agentResult.intent === 'ACTION_CREATE_EXPENSE' ||
          plan.agentResult.intent === 'ACTION_CREATE_PAYMENT_RECEIPT' ||
          plan.agentResult.intent === 'ACTION_CREATE_JOURNAL_VOUCHER' ||
          plan.agentResult.intent === 'ACTION_CREATE_INVOICE')
      ) {
        setPendingConfirmAgent(plan.agentResult);
        appendLog(
          'ASSISTANT',
          `${plan.replyFa}\n\nبرای ثبت نهایی بگویید **«بله / ثبت کن»** یا برای لغو بگویید **«انصراف»**.`,
          'نیازمند تأیید'
        );
        speakResponse(`${plan.speakFa || plan.replyFa}. برای ثبت نهایی بگویید بله یا ثبت کن.`, true);
        return;
      }

      appendLog(
        'ASSISTANT',
        plan.replyFa,
        plan.handledOffline ? 'آفلاین' : 'هوش مصنوعی'
      );

      const keepListening =
        continuousModeRef.current ||
        (plan.nextMode !== undefined && plan.nextMode !== 'IDLE') ||
        (plan.nextMode === undefined && voiceModeRef.current !== 'IDLE');

      speakResponse(plan.speakFa || plan.replyFa, keepListening);
    },
    [appendLog, onNavigateTab, onOpenGlobalSearch, speakResponse, triggerBackupDownload]
  );

  // Process spoken or typed Persian text command
  const handleProcessCommand = useCallback(
    async (rawInput: string) => {
      const cleaned = rawInput.trim();
      if (!cleaned) return;

      setInterimText('');
      setTypedInput('');
      setMicStatusNote(null);
      appendLog('USER', cleaned);

      // 1) Check if waiting for yes/no confirmation on a pending financial operation
      const pending = pendingConfirmRef.current;
      if (pending) {
        const norm = normalizePersianText(cleaned).trim();
        if (/^(?:بله|اره|آره|تایید|تأیید|ثبت\s*کن|ثبت|اوکی|باشه|انجام\s*بده|انجامش\s*بده)$/.test(norm)) {
          await commitPendingAgentAction(pending);
          return;
        }
        if (/^(?:نه|خیر|لغو|انصراف|کنسل|بیخیال|نمیخوام)$/.test(norm)) {
          setPendingConfirmAgent(null);
          appendLog('ASSISTANT', 'عملیات پیشنهادی لغو شد.', 'لغو شد');
          speakResponse('عملیات لغو شد.', continuousModeRef.current);
          return;
        }
        // User uttered a completely different command; clear old pending state cleanly
        setPendingConfirmAgent(null);
      }

      setIsProcessing(true);
      try {
        const plan = await interpretVoiceCommand(
          cleaned,
          foundationRef.current,
          voiceModeRef.current
        );
        await executePlan(plan);
      } finally {
        setIsProcessing(false);
      }
    },
    [appendLog, commitPendingAgentAction, executePlan, speakResponse]
  );

  const handleProcessCommandRef = useRef(handleProcessCommand);
  handleProcessCommandRef.current = handleProcessCommand;

  // Fallback audio recording for environments without Web Speech API (uses Gemini 3.5 Transcribe when online)
  const startServerAudioFallback = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatusNote('مرورگر دسترسی به میکروفون ندارد. دستور را تایپ کنید یا از کیبورد صوتی گوشی/ویندوز استفاده کنید.');
      return;
    }
    if (!isOnline) {
      setMicStatusNote('موتور تشخیص گفتار مرورگر در دسترس نیست و اینترنت قطع است. لطفاً دستور را در کادر پایین وارد کنید (تحلیلگر دستور کاملاً آفلاین کار می‌کند).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsRecordingFallbackAudio(false);
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = String(reader.result || '');
          setIsProcessing(true);
          try {
            const res = await fetch('/api/ai/transcribe-voice', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
            });
            const data = await res.json();
            if (data.ok && data.transcript) {
              await handleProcessCommandRef.current(data.transcript);
            } else {
              setMicStatusNote(data.messageFa || 'تبدیل صدا به متن در سرور در دسترس نیست؛ از تایپ یا کیبورد صوتی استفاده کنید.');
            }
          } catch {
            setMicStatusNote('خطا در ارسال صدا به سرور. دستور را تایپ نمایید.');
          } finally {
            setIsProcessing(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingFallbackAudio(true);
      setMicStatusNote('در حال ضبط صدا... پس از پایان صحبت، دوباره دکمه توقف را بزنید.');
    } catch {
      setMicStatusNote('دسترسی به میکروفون رد شد. لطفاً مجوز میکروفون مرورگر را فعال کنید.');
    }
  }, [isOnline]);

  // Primary Browser Web Speech API (Works offline on OS voice packs & online!)
  const startListening = useCallback(() => {
    setMicStatusNote(null);

    if (isRecordingFallbackAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      return;
    }

    if (isListening) {
      stopSpeechRecognition();
      return;
    }

    // Cancel active TTS if user clicks mic to interrupt
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      isSpeakingRef.current = false;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      void startServerAudioFallback();
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = 'fa-IR';
      rec.continuous = false; // single-utterance per burst -> reliable finality + clean auto-restart loop
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
        setInterimText('');
      };

      rec.onresult = (event: any) => {
        let interim = '';
        let finalStr = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) finalStr += `${piece} `;
          else interim += piece;
        }
        if (interim) setInterimText(interim.trim());
        if (finalStr.trim()) {
          setIsListening(false);
          recognitionRef.current = null;
          void handleProcessCommandRef.current(finalStr.trim());
        }
      };

      rec.onerror = (event: any) => {
        const errCode = event?.error;
        setIsListening(false);
        recognitionRef.current = null;
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setMicStatusNote('مجوز استفاده از میکروفون مسدود است. از نوار آدرس مرورگر اجازه میکروفون بدهید.');
        } else if (errCode === 'network') {
          setMicStatusNote(
            isOnline
              ? 'سرویس گفتار مرورگر با خطا مواجه شد؛ در حال استفاده از ضبط صوت جایگزین یا کیبورد صوتی.'
              : 'موتور گفتار آنلاین مرورگر قطع است. برای دیکته کاملاً آفلاین، بسته زبان فارسی سیستم یا کیبورد صوتی/کادر متن زیر را به‌کار ببرید.'
          );
        } else if (errCode === 'no-speech') {
          // Restart quietly if in continuous invoice mode
          if (continuousModeRef.current && voiceModeRef.current !== 'IDLE') {
            setTimeout(() => startListeningRef.current?.(), 300);
          } else {
            setMicStatusNote('صدایی شنیده نشد. دوباره دکمه میکروفون را بزنید و صحبت کنید.');
          }
        }
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      void startServerAudioFallback();
    }
  }, [isListening, isOnline, isRecordingFallbackAudio, startServerAudioFallback, stopSpeechRecognition]);

  const startListeningRef = useRef<(() => void) | null>(null);
  startListeningRef.current = startListening;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSpeechRecognition();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [stopSpeechRecognition]);

  const modeBadge =
    voiceMode === 'PURCHASE_INVOICE'
      ? { label: 'دیکته اقلام فاکتور خرید', color: 'bg-indigo-600 text-white' }
      : voiceMode === 'SALES_INVOICE'
      ? { label: 'دیکته اقلام فاکتور فروش', color: 'bg-emerald-600 text-white' }
      : { label: 'آماده دستور سراسری', color: 'bg-cyan-600 text-white' };

  const quickCommands =
    voiceMode === 'PURCHASE_INVOICE'
      ? [
          { label: 'فروشنده شرکت گسترش', cmd: 'فروشنده شرکت گسترش' },
          { label: '+ ۵ تا دوربین دام فی ۱ میلیون', cmd: '۵ تا دوربین دام دونه‌ای ۱ میلیون تومن' },
          { label: '+ ۱۰ متر کابل فی ۴۰ هزار', cmd: '۱۰ متر کابل شبکه متری ۴۰ هزار تومن' },
          { label: 'حذف ردیف آخر', cmd: 'ردیف آخر رو حذف کن' },
          { label: 'ثبت نهایی فاکتور', cmd: 'ثبت کن' },
        ]
      : voiceMode === 'SALES_INVOICE'
      ? [
          { label: 'مشتری آقای دشتی', cmd: 'مشتری آقای دشتی' },
          { label: '+ ۲ تا دوربین بولت فی ۲ میلیون', cmd: '۲ تا دوربین بولت دونه‌ای ۲ میلیون تومن' },
          { label: 'پرداخت کارتخوان', cmd: 'پرداخت کارتخوان' },
          { label: 'ثبت نهایی فروش', cmd: 'ثبت کن' },
        ]
      : [
          { label: 'فاکتور خرید جدید بزن', cmd: 'یه فاکتور خرید جدید بزن' },
          { label: 'حساب دشتی رو بیار', cmd: 'حساب دشتی رو بیار' },
          { label: '۵۰۰ هزار تومن هزینه پیک', cmd: '۵۰۰ هزار تومان هزینه پیک ثبت کن' },
          { label: 'سند افتتاحیه', cmd: 'برو سند افتتاحیه' },
          { label: 'بکاپ بگیر', cmd: 'فایل پشتیبان دانلود کن' },
        ];

  if (!isMobileVoiceAllowed) {
    return null;
  }

  return (
    <>
      {/* Sleek Floating Voice Trigger Orb when minimized or closed (Mobile only) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="دستیار صوتی هوشمند مهرگان"
          className="md:hidden fixed bottom-20 left-4 z-40 group flex items-center gap-2.5 bg-gradient-to-l from-cyan-600 via-sky-600 to-indigo-700 hover:from-cyan-500 hover:to-indigo-600 text-white px-3.5 py-3 rounded-2xl shadow-xl shadow-cyan-900/25 border border-cyan-400/30 transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer"
        >
          <div className="relative flex items-center justify-center">
            <Mic className="w-5 h-5" />
            {voiceMode !== 'IDLE' && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            )}
          </div>
          <div className="text-right hidden sm:block leading-tight">
            <div className="text-xs font-black">دستیار صوتی مهرگان</div>
            <div className="text-[10px] text-cyan-100/90 font-medium">
              {voiceMode === 'PURCHASE_INVOICE'
                ? 'دیکته فاکتور خرید...'
                : voiceMode === 'SALES_INVOICE'
                ? 'دیکته فاکتور فروش...'
                : 'آفلاین و آنلاین · فرمان صوتی'}
            </div>
          </div>
        </button>
      )}

      {/* Main Voice Commander HUD (Mobile only) */}
      {isOpen && (
        <div
          dir="rtl"
          className={`md:hidden fixed bottom-20 left-3 right-3 sm:right-auto sm:left-5 z-50 ${
            isMinimized ? 'sm:w-80' : 'sm:w-[440px] max-w-[96vw]'
          } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col transition-all duration-200`}
        >
          {/* Header */}
          <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-cyan-950 text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                  isListening || isRecordingFallbackAudio
                    ? 'bg-rose-500 animate-pulse shadow-lg shadow-rose-500/40'
                    : 'bg-cyan-500/20 border border-cyan-400/30'
                }`}
              >
                {isListening || isRecordingFallbackAudio ? (
                  <Radio className="w-5 h-5 text-white" />
                ) : (
                  <Sparkles className="w-5 h-5 text-cyan-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-black truncate">دستیار صوتی مهرگان</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold flex items-center gap-1 ${
                      isOnline ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {isOnline ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                    {isOnline ? 'آنلاین+آفلاین' : 'آفلاین'}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${modeBadge.color}`}>
                    {modeBadge.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSpeechOutputEnabled((v) => !v)}
                title={speechOutputEnabled ? 'قطع صدای پاسخگو' : 'فعال‌سازی صدای پاسخگو'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                {speechOutputEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized((v) => !v)}
                title={isMinimized ? 'بزرگ‌نمایی' : 'کوچک‌کردن'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeechRecognition();
                  setIsOpen(false);
                }}
                title="بستن دستیار صوتی"
                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Active Invoice Context Banner */}
              {voiceMode !== 'IDLE' && (
                <div className="bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-200 dark:border-indigo-800 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-bold">
                    {voiceMode === 'PURCHASE_INVOICE' ? (
                      <FilePlus2 className="w-4 h-4 text-indigo-600 shrink-0" />
                    ) : (
                      <ShoppingCart className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span>
                      {voiceMode === 'PURCHASE_INVOICE'
                        ? 'هر کالا با تعداد و قیمت بگویید تا به اقلام فاکتور خرید اضافه شود.'
                        : 'اقلام را بگویید تا به سبد فاکتور فروش اضافه شوند.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVoiceMode('IDLE')}
                    className="text-[11px] font-black text-rose-600 hover:underline shrink-0 cursor-pointer"
                  >
                    خروج
                  </button>
                </div>
              )}

              {/* Conversation History */}
              <div className="h-64 overflow-y-auto px-3.5 py-3 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/50">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${
                      entry.role === 'USER' ? 'items-start' : 'items-end'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line shadow-2xs ${
                        entry.role === 'USER'
                          ? 'bg-cyan-600 text-white rounded-tr-sm font-bold'
                          : entry.role === 'SYSTEM'
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-sm'
                      }`}
                    >
                      {entry.text}
                      <div className="mt-1 flex items-center justify-between gap-2 text-[9px] opacity-75">
                        <span>{entry.time}</span>
                        {entry.badgeFa && (
                          <span className="px-1.5 py-0.2 rounded bg-black/10 dark:bg-white/10 font-bold">
                            {entry.badgeFa}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Live Interim Speech Preview */}
                {(isListening || isRecordingFallbackAudio || interimText) && (
                  <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
                    <span className="font-bold truncate">
                      {interimText || (isRecordingFallbackAudio ? 'در حال ضبط صدا (برای ارسال دوباره کلیک کنید)...' : 'در حال گوش دادن... بفرمایید')}
                    </span>
                  </div>
                )}

                {isProcessing && (
                  <div className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 px-2 animate-pulse">
                    در حال پردازش دستور...
                  </div>
                )}

                <div ref={logEndRef} />
              </div>

              {/* Pending Financial Confirmation Card */}
              {pendingConfirmAgent && (
                <div className="bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                    منتظر تأیید نهایی شما (بگویید «بله» یا کلیک کنید)
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isCommittingPending}
                      onClick={() => void commitPendingAgentAction(pendingConfirmAgent)}
                      className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg text-[11px] font-black cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      ثبت نهایی
                    </button>
                    <button
                      type="button"
                      disabled={isCommittingPending}
                      onClick={() => setPendingConfirmAgent(null)}
                      className="flex items-center gap-1 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-100 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      لغو
                    </button>
                  </div>
                </div>
              )}

              {/* Status / Mic Diagnostic Banner */}
              {micStatusNote && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200 font-medium">
                  {micStatusNote}
                </div>
              )}

              {/* Quick Interactive Voice Sample Actions */}
              <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
                {quickCommands.map((qc, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => void handleProcessCommand(qc.cmd)}
                    className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-cyan-50 dark:bg-slate-800 dark:hover:bg-cyan-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    {qc.label}
                  </button>
                ))}
              </div>

              {/* Microphone Studio Bar + Text/Dictation Input */}
              <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/95 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={startListening}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-black text-xs transition-all cursor-pointer shadow-sm ${
                      isListening || isRecordingFallbackAudio
                        ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                        : 'bg-gradient-to-l from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white'
                    }`}
                  >
                    {isListening || isRecordingFallbackAudio ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        <span>توقف گوش دادن</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>
                          {voiceMode !== 'IDLE' ? 'گفتن قلم بعدی یا دستور...' : 'شروع فرمان صوتی'}
                        </span>
                      </>
                    )}
                  </button>

                  <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-2 rounded-xl cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={continuousMode}
                      onChange={(e) => setContinuousMode(e.target.checked)}
                      className="rounded accent-cyan-600"
                    />
                    <span>گفتگوی پیوسته</span>
                  </label>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleProcessCommand(typedInput);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder="یا دستور را بنویسید / با کیبورد صوتی بگویید..."
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    disabled={!typedInput.trim() || isProcessing}
                    className="p-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white cursor-pointer transition-colors"
                    title="اجرای دستور"
                  >
                    <Send className="w-4 h-4 rotate-180" />
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};
