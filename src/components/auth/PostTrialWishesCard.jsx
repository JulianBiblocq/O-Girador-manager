import React, { useState, useEffect, useMemo } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { filterPublicPercussionInstruments, computePupitresList } from '../../utils/tagUtils';
import { getUniverseDefaultInstruments } from '../../constants/universeDefaults';

const DEFAULT_INSTRUMENTS = getUniverseDefaultInstruments('maracatu');

/**
 * Encart Cordel permettant aux adhérents en attente d'approbation d'exprimer
 * leurs 3 vœux d'instruments post-essai pour aider le Mestre à équilibrer les pupitres.
 */
export default function PostTrialWishesCard({ profileData }) {
  const { t } = useTranslation();
  const existingWishes = useMemo(() => {
    if (Array.isArray(profileData?.voeuxInstruments) && profileData.voeuxInstruments.length > 0) {
      return profileData.voeuxInstruments;
    }
    return [
      profileData?.voeuPrincipal || '',
      profileData?.voeuSecondaire || '',
      profileData?.voeuTertiaire || ''
    ];
  }, [profileData]);

  const [wish1, setWish1] = useState(existingWishes[0] || '');
  const [wish2, setWish2] = useState(existingWishes[1] || '');
  const [wish3, setWish3] = useState(existingWishes[2] || '');

  const [pupitresList, setPupitresList] = useState(DEFAULT_INSTRUMENTS);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const groupId = profileData?.groupId;
    if (!groupId) return;

    let isMounted = true;
    const fetchAssocInstruments = async () => {
      try {
        const assocRef = doc(db, 'associations', groupId);
        const assocSnap = await getDoc(assocRef);
        if (assocSnap.exists() && isMounted) {
          const data = assocSnap.data();
          const rawInsts = (Array.isArray(data.instrumentsDisponibles) && data.instrumentsDisponibles.length > 0)
            ? data.instrumentsDisponibles
            : (Array.isArray(data.instrumentsActifs) && data.instrumentsActifs.length > 0)
              ? data.instrumentsActifs
              : getUniverseDefaultInstruments(data.universe || 'maracatu');

          const percussions = filterPublicPercussionInstruments(rawInsts);
          const computed = computePupitresList(percussions, data.linkedInstruments || []);
          if (computed.length > 0) {
            setPupitresList(computed);
          }
        }
      } catch (err) {
        console.warn("PostTrialWishesCard - Impossible de charger les instruments d'association :", err);
      }
    };

    fetchAssocInstruments();
    return () => { isMounted = false; };
  }, [profileData?.groupId]);

  useEffect(() => {
    setWish1(existingWishes[0] || '');
    setWish2(existingWishes[1] || '');
    setWish3(existingWishes[2] || '');
  }, [existingWishes]);

  const handleSaveWishes = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const userId = profileData?.id || profileData?.uid || auth.currentUser?.uid;
    if (!userId) {
      setErrorMessage(t('profileUi.postTrialMissingUid'));
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setSavedSuccess(false);

    try {
      const cleanWishes = [wish1, wish2, wish3].map((w) => (w || '').trim()).filter(Boolean);
      await updateDoc(doc(db, 'users', userId), {
        voeuxInstruments: cleanWishes,
        voeuPrincipal: cleanWishes[0] || '',
        voeuSecondaire: cleanWishes[1] || '',
        voeuTertiaire: cleanWishes[2] || '',
        dateVoeuxPostEssai: new Date().toISOString()
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 5000);
    } catch (err) {
      console.error("PostTrialWishesCard - Erreur lors de l'enregistrement des vœux :", err);
      setErrorMessage(t('profileUi.postTrialSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const validWishes = [wish1, wish2, wish3].filter(Boolean);
  const wishesSummary = validWishes.length > 0 ? validWishes.join(' > ') : t('profileUi.noneLabel');
  const wishSlots = [
    { key: 'w1', value: wish1, setter: setWish1, others: [wish2, wish3], label: t('profileUi.wish1Label'), empty: t('profileUi.wishPrimaryPlaceholder'), primary: true },
    { key: 'w2', value: wish2, setter: setWish2, others: [wish1, wish3], label: t('profileUi.wish2Label'), empty: t('profileUi.wishOptionalPlaceholder'), primary: false },
    { key: 'w3', value: wish3, setter: setWish3, others: [wish1, wish2], label: t('profileUi.wish3Label'), empty: t('profileUi.wishOptionalPlaceholder'), primary: false }
  ];

  return (
    <CordelCard
      variant="default"
      useExtremeBorder={true}
      className="p-5 flex flex-col gap-3.5 text-left border-2 border-dashed border-cordel-wood/40 bg-cordel-bg-light/90 shadow-md"
    >
      <div className="flex items-start gap-2.5">
        <span className="text-2xl shrink-0 p-1.5 bg-amber-100 dark:bg-amber-950/60 rounded-md border border-amber-300">
          🥁
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="font-extrabold text-xs sm:text-sm uppercase tracking-wider text-cordel-wood">
            {t('profileUi.postTrialTitle')}
          </h3>
          <p className="text-xs text-encre-noire leading-relaxed font-medium">
            {t('profileUi.postTrialDesc')}
          </p>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-500/40 rounded text-xs text-green-800 dark:text-green-300 font-bold flex items-center gap-2">
          <span>✅</span> {t('profileUi.postTrialSaveSuccess')}
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-500/40 rounded text-xs text-red-800 dark:text-red-300 font-bold flex items-center gap-2">
          <span>⚠️</span> {errorMessage}
        </div>
      )}

      {validWishes.length > 0 && !savedSuccess && (
        <div className="text-[11px] text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 rounded border border-dashed border-amber-300 flex items-center gap-1.5">
          <span>💡</span> {t('profileUi.postTrialCurrentWishesPrefix')} <strong>{wishesSummary}</strong>. {t('profileUi.postTrialAdjustHint')}
        </div>
      )}

      <form onSubmit={handleSaveWishes} className="flex flex-col gap-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {wishSlots.map((slot) => (
            <div key={slot.key} className="flex flex-col gap-1 text-left">
              <label className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${slot.primary ? 'text-cordel-wood' : 'text-cordel-master-dark opacity-80'}`}>
                {slot.label}
              </label>
              <select
                value={slot.value}
                onChange={(e) => slot.setter(e.target.value)}
                disabled={saving}
                className={`theme-input w-full text-xs ${slot.primary ? 'font-bold' : 'font-semibold'} bg-white`}
              >
                <option value="">{slot.empty}</option>
                {pupitresList
                  .filter((pup) => !slot.others.includes(pup))
                  .map((pup) => (
                    <option key={`${slot.key}-${pup}`} value={pup}>{pup}</option>
                  ))}
              </select>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-1">
          <CordelButton
            type="submit"
            variant="ocre"
            useExtremeBorder={true}
            disabled={saving || validWishes.length === 0}
            className="w-full sm:w-auto py-2 px-4 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm"
          >
            <span>{saving ? `⏳ ${t('onboarding.saving')}` : `💾 ${t('profileUi.postTrialSubmitBtn')}`}</span>
          </CordelButton>
        </div>
      </form>
    </CordelCard>
  );
}
