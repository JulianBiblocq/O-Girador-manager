import React, { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { XiloChisel, XiloClose } from './XiloIcons';
import { useTranslation } from './LanguageContext';
import { showCordelToast } from '../utils/cordelToastBus';
import { getCachedDashboardItem, setCachedDashboardItem } from '../utils/dashboardCacheUtils';

export default function WidgetMotMestre({ role, isSystemAdmin, groupId, profileData, onNavigateToView }) {
  const { t } = useTranslation();
  const [motDuMestre, setMotDuMestre] = useState(() => getCachedDashboardItem(groupId, 'mot_du_mestre', ''));
  const [auteurNom, setAuteurNom] = useState(() => getCachedDashboardItem(groupId, 'mot_du_mestre_auteur', ''));
  const [actionText, setActionText] = useState(() => getCachedDashboardItem(groupId, 'mot_du_mestre_action_text', ''));
  const [actionLink, setActionLink] = useState(() => getCachedDashboardItem(groupId, 'mot_du_mestre_action_link', ''));
  const [loading, setLoading] = useState(() => !motDuMestre);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [saving, setSaving] = useState(false);
  const [publie, setPublie] = useState(() => getCachedDashboardItem(groupId, 'mot_du_mestre_publie', true));

  const isAuthorized = role === 'mestre' || role === 'super-admin' || isSystemAdmin === true;

  const handleCtaClick = (link) => {
    if (!link) return;
    const trimmed = link.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
      return;
    }
    const cleanRoute = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
    if (onNavigateToView) {
      onNavigateToView(cleanRoute);
    } else {
      window.location.href = trimmed;
    }
  };

  // Synchronisation en temps réel avec la collection Firestore associations/{groupId}
  useEffect(() => {
    const hasAuthSession = Boolean(profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setMotDuMestre('');
      setLoading(false);
      return;
    }

    if (!motDuMestre) {
      setLoading(true);
    }
    const docRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const m = data.motDuMestre || '';
        const a = data.motDuMestreAuteur || '';
        const p = data.motDuMestrePublie !== false;
        const at = data.motDuMestreActionText || '';
        const al = data.motDuMestreActionLink || '';
        setMotDuMestre(m);
        setAuteurNom(a);
        setPublie(p);
        setActionText(at);
        setActionLink(al);
        setCachedDashboardItem(groupId, 'mot_du_mestre', m);
        setCachedDashboardItem(groupId, 'mot_du_mestre_auteur', a);
        setCachedDashboardItem(groupId, 'mot_du_mestre_publie', p);
        setCachedDashboardItem(groupId, 'mot_du_mestre_action_text', at);
        setCachedDashboardItem(groupId, 'mot_du_mestre_action_link', al);
      } else {
        setMotDuMestre('');
        setAuteurNom('');
        setActionText('');
        setActionLink('');
        setPublie(true);
      }
      setLoading(false);
    }, (error) => {
      console.error("WidgetMotMestre - Erreur onSnapshot :", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, motDuMestre]);

  const handleEditToggle = () => {
    setDraftText(motDuMestre || t('widgetMotMestre.welcomeDefault'));
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!groupId) {
      showCordelToast(t('lot9Ui.motMestreNoGroupError'), 'error');
      return;
    }
    setSaving(true);
    try {
      const docRef = doc(db, 'associations', groupId);
      // La fusion (merge) met uniquement à jour les champs motDuMestre et motDuMestreAuteur
      await setDoc(docRef, { 
        motDuMestre: draftText,
        motDuMestreAuteur: profileData?.prenom || "L'équipe"
      }, { merge: true });
      setIsEditing(false);
    } catch (error) {
      console.error("WidgetMotMestre - Erreur setDoc :", error);
      showCordelToast(t('widgetMotMestre.errorSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const displayedMessage = motDuMestre || t('widgetMotMestre.welcomeDefault');

  if (!publie) {
    return null;
  }

  // Si l'utilisateur n'est pas autorisé et qu'aucun message n'est disponible, masquage immédiat (zéro CLS)
  if (!isAuthorized && (!motDuMestre || !motDuMestre.trim())) {
    return null;
  }

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="relative overflow-hidden">
      {/* Simulateur de filigrane décoratif en arrière-plan */}
      <div className="absolute -right-4 -bottom-4 text-8xl opacity-[0.06] select-none pointer-events-none transform rotate-12">
        M
      </div>

      {/* Boutons d'édition (visibles uniquement pour les membres autorisés quand le chargement est terminé) */}
      {!loading && isAuthorized && (
        <div className="absolute top-3 right-3 z-10 flex gap-2">
          {isEditing ? (
            <>
              <button 
                onClick={handleCancel}
                disabled={saving}
                className="theme-btn bg-neutral-200 text-encre-noire p-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer select-none disabled:opacity-50 flex items-center justify-center"
                title={t('widgetMotMestre.cancel')}
              >
                <XiloClose size={12} />
              </button>
              <button 
                onClick={handleSave}
                disabled={saving}
                className="theme-btn bg-cordel-vert text-encre-noire p-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer select-none disabled:opacity-50 flex items-center justify-center"
                title={t('widgetMotMestre.save')}
              >
                {saving ? "..." : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="xilo-icon">
                    <path d="M20 6 L9 17 L4 12" />
                  </svg>
                )}
              </button>
            </>
          ) : (
            <button 
              onClick={handleEditToggle}
              className="theme-btn bg-cordel-bg-light hover:bg-cordel-hover p-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer select-none flex items-center justify-center"
              title={t('widgetMotMestre.editTooltip')}
            >
              <XiloChisel size={12} />
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center py-4">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
        </div>
      ) : (
        <div className="flex gap-4 items-start text-left">
          {/* Avatar/Tampon du Mestre */}
          <div className="w-12 h-12 bg-cordel-master-dark text-cordel-bg-light border-2 border-encre-noire flex items-center justify-center font-bold text-lg shrink-0 rounded-[8px_14px_6px_10px] shadow-[2px_2px_0px_0px_#181716] select-none">
            M
          </div>
          
          <div className="flex-1 pr-12 min-h-[64px]">
            <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-1">
              {t('widgetMotMestre.title')}
            </h3>
            
            {isEditing ? (
              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                disabled={saving}
                className="theme-input w-full min-h-[80px] text-sm resize-none disabled:opacity-50"
                rows="3"
                placeholder={t('widgetMotMestre.placeholder')}
              />
            ) : (
              <p className="text-sm italic leading-relaxed font-medium whitespace-pre-wrap">
                "{displayedMessage}"
              </p>
            )}

            {!isEditing && (
              <div className="text-right mt-2 text-[10px] font-bold uppercase tracking-widest opacity-65">
                — {t('widgetMotMestre.signedBy') || "Signé"} {auteurNom || t('widgetMotMestre.team') || "L'équipe"}
              </div>
            )}

            {!isEditing && actionText && actionLink && (
              <div className="mt-3 pt-2.5 border-t border-dashed border-cordel-master-dark/20 flex justify-start select-none">
                <CordelButton
                  type="button"
                  variant="ocre"
                  useExtremeBorder={true}
                  onClick={() => handleCtaClick(actionLink)}
                  className="text-xs py-2 px-3.5 font-black uppercase tracking-wider flex items-center gap-2 shadow-sm hover:scale-[1.02] transition-transform"
                >
                  <span>🚀 {actionText}</span>
                  <span className="text-sm font-bold">→</span>
                </CordelButton>
              </div>
            )}
          </div>
        </div>
      )}
    </CordelCard>
  );
}
