/**
 * Modale tutoriel guidé étape par étape pour débloquer et activer les notifications Push
 * selon l'appareil de l'adhérent (Navigateur interne WhatsApp/Instagram, iPhone/iPad iOS, Android/Chrome).
 */

import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';

export function detectPushTutorialDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { mode: 'android', isInAppBrowser: false, isIosNotStandalone: false, isPermissionDenied: false };
  }
  const ua = navigator.userAgent || '';
  const isInAppBrowser = /WhatsApp|FBAN|FBAV|Instagram|Messenger|Line/i.test(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    Boolean(window.navigator.standalone) ||
    Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  const isIosNotStandalone = isIos && !isStandalone;
  const isPermissionDenied = 'Notification' in window && Notification.permission === 'denied';
  const mode = isInAppBrowser ? 'whatsapp' : (isIosNotStandalone || isIos ? 'ios' : 'android');
  return { mode, isInAppBrowser, isIosNotStandalone, isPermissionDenied };
}

export function openPushTutorialModal(preferredMode = null) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open-push-tutorial-modal', { detail: { mode: preferredMode } }));
  }
}

const TUTORIAL_SECTIONS = {
  whatsapp: {
    labelKey: 'lot9Ui.pushTutWaLabel',
    titleKey: 'lot9Ui.pushTutWaTitle',
    badgeKey: 'lot9Ui.pushTutWaBadge',
    steps: [
      { icon: '1️⃣', textKey: 'lot9Ui.pushTutWaStep1' },
      { icon: '2️⃣', textKey: 'lot9Ui.pushTutWaStep2' },
      { icon: '3️⃣', textKey: 'lot9Ui.pushTutWaStep3' }
    ]
  },
  ios: {
    labelKey: 'lot9Ui.pushTutIosLabel',
    titleKey: 'lot9Ui.pushTutIosTitle',
    badgeKey: 'lot9Ui.pushTutIosBadge',
    steps: [
      { icon: '1️⃣', textKey: 'lot9Ui.pushTutIosStep1' },
      { icon: '2️⃣', textKey: 'lot9Ui.pushTutIosStep2' },
      { icon: '3️⃣', textKey: 'lot9Ui.pushTutIosStep3' }
    ]
  },
  android: {
    labelKey: 'lot9Ui.pushTutAndroidLabel',
    titleKey: 'lot9Ui.pushTutAndroidTitle',
    badgeKey: 'lot9Ui.pushTutAndroidBadge',
    steps: [
      { icon: '1️⃣', textKey: 'lot9Ui.pushTutAndroidStep1' },
      { icon: '2️⃣', textKey: 'lot9Ui.pushTutAndroidStep2' },
      { icon: '3️⃣', textKey: 'lot9Ui.pushTutAndroidStep3' }
    ]
  }
};

export default function PushTutorialModal({ isOpen: controlledOpen, onClose, initialMode = null }) {
  const { t } = useTranslation();
  const env = detectPushTutorialDevice();
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(initialMode || env.mode);

  useEffect(() => {
    if (initialMode) setActiveTab(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const handleGlobalOpen = (e) => {
      setActiveTab(e?.detail?.mode || detectPushTutorialDevice().mode);
      setInternalOpen(true);
    };
    window.addEventListener('open-push-tutorial-modal', handleGlobalOpen);
    return () => window.removeEventListener('open-push-tutorial-modal', handleGlobalOpen);
  }, []);

  const visible = controlledOpen !== undefined ? controlledOpen : internalOpen;
  if (!visible) return null;

  const handleClose = () => {
    setInternalOpen(false);
    if (onClose) onClose();
  };

  const currentSection = TUTORIAL_SECTIONS[activeTab] || TUTORIAL_SECTIONS.android;

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn select-none" onClick={handleClose}>
      <div
        className="max-w-md w-full p-5 bg-[var(--cordel-paper,#fffdf8)] text-[var(--cordel-text,#181716)] border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] rounded-[var(--theme-border-radius,10px)] shadow-[5px_5px_0px_0px_var(--theme-shadow-color,#181716)] space-y-3.5 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-dashed border-[var(--theme-border-color,#181716)]/25 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xl">📲</span>
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider">{t('lot9Ui.pushTutModalTitle')}</h3>
          </div>
          <button type="button" onClick={handleClose} className="text-sm font-black opacity-65 hover:opacity-100 cursor-pointer px-1" aria-label={t('common.close')}>✕</button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {Object.entries(TUTORIAL_SECTIONS).map(([key, sec]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`py-1.5 px-2 text-[10px] font-black uppercase tracking-wider rounded-[var(--theme-border-radius,6px)] border transition-all cursor-pointer ${
                activeTab === key
                  ? 'bg-[var(--color-cordel-ocre,#c05621)] text-white border-[var(--theme-border-color,#181716)] shadow-[1.5px_1.5px_0px_0px_var(--theme-shadow-color,#181716)]'
                  : 'bg-[var(--cordel-bg,#f4ecd8)] text-[var(--cordel-text,#181716)] border-[var(--theme-border-color,#181716)]/30 hover:opacity-90'
              }`}
            >
              {t(sec.labelKey)}
            </button>
          ))}
        </div>

        <div className="p-3 bg-[var(--cordel-bg,#f4ecd8)] border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] rounded-[var(--theme-border-radius,8px)] space-y-2.5">
          <div className="text-[11px] font-black uppercase text-[var(--color-cordel-rouge,#8b2a1a)]">{t(currentSection.titleKey)}</div>
          <div className="inline-block px-2 py-0.5 text-[10px] font-black bg-[var(--cordel-paper,#fffdf8)] border border-[var(--theme-border-color,#181716)] rounded">
            {t(currentSection.badgeKey)}
          </div>
          <div className="space-y-2 pt-1">
            {currentSection.steps.map((s) => (
              <div key={s.icon} className="flex items-start gap-2.5 p-2 bg-[var(--cordel-paper,#fffdf8)] border border-[var(--theme-border-color,#181716)]/20 rounded">
                <span className="text-base leading-none shrink-0">{s.icon}</span>
                <p className="text-xs font-semibold leading-snug">{t(s.textKey)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="py-2 px-4 bg-[var(--color-cordel-vert,#2d6a4f)] text-white font-black text-xs uppercase tracking-wider border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] rounded-[var(--theme-border-radius,6px)] shadow-[2px_2px_0px_0px_var(--theme-shadow-color,#181716)] cursor-pointer"
          >
            {t('lot9Ui.pushTutGotItBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
