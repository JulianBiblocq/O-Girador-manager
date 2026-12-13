import React, { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { createManualMember } from '../../services/memberService';
import {
  resolveAssociationSections,
  associationHasSecondaryMovementDiscipline
} from '../../utils/associationSectionsHelper';
import ManualMemberDisciplinesSection from './ManualMemberDisciplinesSection';

/**
 * Modale Cordel de création manuelle d'un adhérent par le Secrétariat / Bureau.
 * S'adapte dynamiquement aux sections et disciplines configurées par l'association (Multi-Univers).
 */
export default function ManualMemberModal({ isOpen, onClose, groupId, profileData, onMemberCreated }) {
  const { t } = useTranslation();
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [pratiquePercussion, setPratiquePercussion] = useState(true);
  const [pratiqueDanse, setPratiqueDanse] = useState(false);
  const [instrument, setInstrument] = useState('');
  const [cotisationAjour, setCotisationAjour] = useState(false);
  const [sectionsList, setSectionsList] = useState([]);
  const [hasSecondaryDiscipline, setHasSecondaryDiscipline] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Chargement dynamique des sections / pupitres configurés de l'association
  useEffect(() => {
    if (!groupId) return;
    let isMounted = true;
    const fetchSections = async () => {
      try {
        const snap = await getDoc(doc(db, 'associations', groupId));
        if (snap.exists() && isMounted) {
          const data = snap.data();
          const { sections } = resolveAssociationSections(data);
          setSectionsList(sections);
          setHasSecondaryDiscipline(associationHasSecondaryMovementDiscipline(data));
        }
      } catch (err) {
        console.warn('ManualMemberModal - Erreur chargement sections :', err);
      }
    };
    fetchSections();
    return () => { isMounted = false; };
  }, [groupId]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!prenom.trim() || !nom.trim()) {
      setErrorMessage(t('lot2.manualMember.requiredError'));
      return;
    }

    setSaving(true);
    try {
      const res = await createManualMember({
        prenom,
        nom,
        email,
        telephone,
        pratiquePercussion,
        pratiqueDanse,
        instrument,
        cotisationAjour
      }, groupId, profileData);
      if (onMemberCreated) onMemberCreated(res.member);
      onClose();
    } catch (err) {
      console.error("ManualMemberModal - Erreur lors de l'enregistrement :", err);
      setErrorMessage(err.message || t('lot2.manualMember.createError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fade-in select-none">
      <div className="relative w-full max-w-lg my-auto">
        <CordelCard
          variant="default"
          useExtremeBorder={true}
          className="p-5 sm:p-6 flex flex-col gap-4 text-left border-2 border-encre-noire shadow-[4px_4px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] bg-cordel-bg-light"
        >
          {/* En-tête */}
          <div className="flex items-center justify-between border-b-2 border-dashed border-cordel-master-dark/20 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">➕</span>
              <div>
                <h3 className="font-extrabold text-sm sm:text-base uppercase tracking-wider text-cordel-wood">
                  {t('lot2.manualMember.title')}
                </h3>
                <p className="text-[10px] text-cordel-master-dark opacity-75 font-semibold">
                  {t('lot2.manualMember.subtitle')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-stone-500 hover:text-encre-noire font-bold text-lg p-1 cursor-pointer"
              aria-label={t('lot2.manualMember.close')}
            >
              ✕
            </button>
          </div>

          {/* Formulaire */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {/* Prénom & Nom */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
                  {t('lot2.manualMember.firstName')} <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  placeholder={t('lot2.manualMember.firstNamePlaceholder')}
                  disabled={saving}
                  className="theme-input text-xs font-bold py-1.5 px-2 bg-white"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
                  {t('lot2.manualMember.lastName')} <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder={t('lot2.manualMember.lastNamePlaceholder')}
                  disabled={saving}
                  className="theme-input text-xs font-bold py-1.5 px-2 bg-white"
                />
              </div>
            </div>

            {/* Email & Téléphone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark flex items-center justify-between">
                  <span>{t('lot2.manualMember.email')}</span>
                  <span className="text-[8px] font-semibold text-stone-500 normal-case">{t('lot2.manualMember.optional')}</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('lot2.manualMember.emailPlaceholder')}
                  disabled={saving}
                  className="theme-input text-xs font-bold py-1.5 px-2 bg-white"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark flex items-center justify-between">
                  <span>{t('lot2.manualMember.phone')}</span>
                  <span className="text-[8px] font-semibold text-stone-500 normal-case">{t('lot2.manualMember.optional')}</span>
                </label>
                <input
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder={t('lot2.manualMember.phonePlaceholder')}
                  disabled={saving}
                  className="theme-input text-xs font-bold py-1.5 px-2 bg-white"
                />
              </div>
            </div>

            {/* Note d'information réconciliation */}
            <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 text-[10px] text-amber-900 dark:text-amber-200 leading-relaxed">
              💡 <strong>{t('lot2.manualMember.reconciliationTitle')}</strong> {t('lot2.manualMember.reconciliationDesc')}
            </div>

            <ManualMemberDisciplinesSection
              pratiquePercussion={pratiquePercussion}
              setPratiquePercussion={setPratiquePercussion}
              pratiqueDanse={pratiqueDanse}
              setPratiqueDanse={setPratiqueDanse}
              hasSecondaryDiscipline={hasSecondaryDiscipline}
              instrument={instrument}
              setInstrument={setInstrument}
              sectionsList={sectionsList}
              cotisationAjour={cotisationAjour}
              setCotisationAjour={setCotisationAjour}
              saving={saving}
            />

            {errorMessage && (
              <div className="p-2.5 rounded bg-red-50 text-xs font-bold text-red-800 border border-red-300">
                ⚠️ {errorMessage}
              </div>
            )}

            {/* Boutons d'action */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-dashed border-cordel-master-dark/20">
              <CordelButton
                type="button"
                variant="default"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 text-xs font-bold uppercase"
              >
                {t('lot2.manualMember.cancel')}
              </CordelButton>
              <CordelButton
                type="submit"
                variant="vert"
                useExtremeBorder={true}
                disabled={saving || !prenom.trim() || !nom.trim()}
                className="px-5 py-2 text-xs font-black uppercase tracking-wider shadow-sm"
              >
                {saving ? t('lot2.manualMember.saving') : `💾 ${t('lot2.manualMember.submit')}`}
              </CordelButton>
            </div>
          </form>
        </CordelCard>
      </div>
    </div>
  );
}
