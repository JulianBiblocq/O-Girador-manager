import React, { useState, useEffect } from 'react';
import CordelButton from './CordelButton';
import { XiloClose, XiloFeedback } from './XiloIcons';
import useModalEscape from '../hooks/useModalEscape';
import { useTranslation } from './LanguageContext';

export default function FeedbackModal({ isOpen, onClose, profileData, associationName }) {
  const { t } = useTranslation();
  const [type, setType] = useState('bug');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useModalEscape(onClose, isOpen && !isSubmitting);

  useEffect(() => {
    if (isOpen) {
      setType('bug');
      setSubject('');
      setDescription('');
      setSuccess(false);
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      setErrorMsg("Veuillez remplir tous les champs.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const payload = {
      type,
      subject: subject.trim(),
      description: description.trim(),
      userId: profileData?.uid || 'N/A',
      context: {
        groupId: profileData?.groupId || 'N/A',
        associationName: associationName || 'N/A',
        userRole: profileData?.role || 'N/A',
        userEmail: profileData?.email || 'N/A',
        userId: profileData?.uid || 'N/A',
        pageUrl: window.location.href,
        appVersion: import.meta.env.VITE_APP_VERSION || 'N/A',
        userAgent: navigator.userAgent
      },
      timestamp: new Date().toISOString()
    };

    try {
      const hubUrl = import.meta.env.VITE_OGIRADOR_HUB_URL;
      const apiKey = import.meta.env.VITE_OGIRADOR_HUB_API_KEY || '';
      
      if (!hubUrl) {
        throw new Error("L'URL du Hub n'est pas configurée.");
      }

      const response = await fetch(hubUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey
        },
        body: JSON.stringify({
          collectionType: 'ticket',
          data: {
            ...payload,
            appSource: 'organizador'
          }
        })
      });

      if (!response.ok) {
        throw new Error('Hub API request failed');
      }
      
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 3000);
    } catch (err) {
      console.error("Erreur Feedback :", err);
      setErrorMsg("L'envoi a échoué. Veuillez réessayer plus tard.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in select-none">
      <div 
        className="absolute inset-0 cursor-pointer" 
        onClick={!isSubmitting ? onClose : undefined}
        aria-hidden="true"
      />

      <div className="relative z-10 bg-[#fcf8f2] dark:bg-[#1a1918] border-2 border-dashed border-cordel-master-dark/40 shadow-2xl rounded-lg max-w-md w-full text-left overflow-hidden flex flex-col max-h-[90dvh] mt-2 sm:mt-0">
        {/* Étage 1 : En-tête fixe */}
        <div className="shrink-0 p-4 border-b border-dashed border-cordel-master-dark/20 flex items-start justify-between gap-3 bg-[#fcf8f2] dark:bg-[#1a1918]">
          <div className="flex-1 min-w-0 pr-2 flex items-start gap-2.5">
            <span className="p-2 rounded border shadow-xs shrink-0 bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800">
              <XiloFeedback size={22} />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-[9px] font-black uppercase tracking-widest text-cordel-wood opacity-80">
                {t('lot9Ui.feedbackHeaderBadge')}
              </span>
              <h3 className="font-heading font-bold text-base uppercase tracking-wider text-encre-noire dark:text-cordel-bg break-words">
                {t('lot9Ui.feedbackHeaderTitle')}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-cordel-master-dark/60 hover:text-cordel-master-dark hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0 select-none touch-manipulation disabled:opacity-50"
            title={t('common.close')}
            aria-label={t('common.close')}
          >
            <XiloClose size={20} />
          </button>
        </div>

        {success ? (
          <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-2">
            <div className="bg-[var(--color-cordel-vert)]/10 p-4 rounded border border-[#2d6a4f]/30 w-full flex flex-col items-center gap-2">
              <span className="text-3xl">✅</span>
              <h4 className="font-black text-[var(--color-cordel-vert)] dark:text-emerald-400 uppercase tracking-wider text-sm">{t('lot9Ui.feedbackSentTitle')}</h4>
              <p className="text-xs font-semibold text-encre-noire dark:text-cordel-bg opacity-80">
                {t('lot9Ui.feedbackSentDesc')}
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            {/* Étage 2 : Corps défilable */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
              {errorMsg && (
                <div className="bg-[var(--theme-primary)]/10 p-2 rounded border border-[var(--theme-primary)]/30 text-xs font-bold text-[var(--theme-primary)] dark:text-red-400">
                  ⚠️ {errorMsg}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider opacity-70">{t('lot9Ui.feedbackTypeLabel')}</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('bug')}
                    className={`py-2 px-1 text-[10px] font-black uppercase tracking-wider rounded border-2 transition-all cursor-pointer ${
                      type === 'bug' 
                        ? 'bg-[var(--theme-primary)] text-white border-[var(--theme-primary)]' 
                        : 'bg-transparent border-cordel-master-dark/20 text-encre-noire dark:text-cordel-bg hover:border-cordel-master-dark/50'
                    }`}
                  >
                    {t('lot9Ui.feedbackTypeBug')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('idea')}
                    className={`py-2 px-1 text-[10px] font-black uppercase tracking-wider rounded border-2 transition-all cursor-pointer ${
                      type === 'idea' 
                        ? 'bg-[var(--color-cordel-vert)] text-white border-[#2d6a4f]' 
                        : 'bg-transparent border-cordel-master-dark/20 text-encre-noire dark:text-cordel-bg hover:border-cordel-master-dark/50'
                    }`}
                  >
                    {t('lot9Ui.feedbackTypeIdea')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('help')}
                    className={`py-2 px-1 text-[10px] font-black uppercase tracking-wider rounded border-2 transition-all cursor-pointer ${
                      type === 'help' 
                        ? 'bg-[var(--color-cordel-ocre)] text-white border-[#c05621]' 
                        : 'bg-transparent border-cordel-master-dark/20 text-encre-noire dark:text-cordel-bg hover:border-cordel-master-dark/50'
                    }`}
                  >
                    {t('lot9Ui.feedbackTypeHelp')}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="subject" className="text-[10px] font-black uppercase tracking-wider opacity-70">{t('lot9Ui.feedbackSubjectLabel')}</label>
                <input
                  id="subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={t('lot9Ui.feedbackSubjectPlaceholder')}
                  className="w-full bg-white dark:bg-black/30 border-2 border-cordel-master-dark/20 rounded p-2 text-xs font-semibold focus:border-cordel-master-dark focus:outline-none transition-colors"
                  maxLength={100}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="description" className="text-[10px] font-black uppercase tracking-wider opacity-70">{t('lot9Ui.feedbackDescLabel')}</label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('lot9Ui.feedbackDescPlaceholder')}
                  className="w-full bg-white dark:bg-black/30 border-2 border-cordel-master-dark/20 rounded p-2 text-xs font-semibold min-h-[100px] resize-y focus:border-cordel-master-dark focus:outline-none transition-colors"
                  required
                />
              </div>
              
              <p className="text-[9px] font-bold text-encre-noire dark:text-cordel-bg opacity-50 italic">
                {t('lot9Ui.feedbackAutoInfoNote')}
              </p>
            </div>

            {/* Étage 3 : Pied de page fixe */}
            <div className="shrink-0 border-t p-4 bg-[var(--theme-bg)] flex justify-end gap-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
              <CordelButton
                variant="default"
                onClick={onClose}
                disabled={isSubmitting}
                className="text-xs px-4 py-2 opacity-90 hover:opacity-100"
              >
                {t('common.cancel')}
              </CordelButton>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`text-xs font-black uppercase tracking-wider px-5 py-2 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all border border-encre-noire cursor-pointer bg-[var(--color-cordel-ocre)] hover:brightness-110 text-white disabled:opacity-70 disabled:cursor-wait`}
              >
                {isSubmitting ? t('lot9Ui.feedbackSendingBtn') : t('lot9Ui.feedbackSendBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
