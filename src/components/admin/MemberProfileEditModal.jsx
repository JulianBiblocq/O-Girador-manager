import React, { useState, useMemo } from 'react';
import CordelButton from '../CordelButton';
import { formatTagGender, getTagId, computePupitresList } from '../../utils/tagUtils';
import { DEFAULT_CUSTOM_CATEGORIES } from '../../utils/categoryUtils';
import { XiloUser, XiloShirt, XiloPhone, XiloSparkles, XiloTag } from '../XiloIcons';
import { getUniverseDefaultInstruments } from '../../constants/universeDefaults';
import { resolvePupitreSpecialtiesMap, readMemberPupitreRoles, getInitialRolesOnMemberValidation } from '../../utils/pupitreSpecialtiesUtils';
import { buildInitialMemberFormData, buildMemberProfileSavePayload } from '../../utils/memberProfileModalUtils';
import { hasAssociationDanceSection } from '../../utils/associationSectionsHelper';
import MemberInstrumentSpecialtiesBlock from './MemberInstrumentSpecialtiesBlock';
import PendingMemberOneClickApproval from './PendingMemberOneClickApproval';
import { useTranslation } from '../LanguageContext';

const CLOTHING_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

/**
 * Modale MemberProfileEditModal
 * Permet aux administrateurs (Mestre / Bureau) d'éditer l'intégralité du profil d'un membre.
 * L'email et le mot de passe (gérés par Firebase Auth) restent verrouillés en lecture seule.
 */
export default function MemberProfileEditModal({
  userItem,
  availableTags = [],
  customCategories = DEFAULT_CUSTOM_CATEGORIES,
  instrumentsDisponibles = [],
  linkedInstruments = [],
  associationSettings = null,
  universeId,
  onClose,
  onSave,
  onValidateNewMember,
  saving = false
}) {
  const { t } = useTranslation();
  const hasDanceSection = hasAssociationDanceSection(associationSettings || { universeId: universeId || userItem?.universeId || userItem?.universe });
  const baseInstruments = (Array.isArray(instrumentsDisponibles) && instrumentsDisponibles.length > 0)
    ? instrumentsDisponibles
    : getUniverseDefaultInstruments(universeId || userItem?.universeId || userItem?.universe);

  const pupitresList = useMemo(() => computePupitresList(baseInstruments, linkedInstruments), [baseInstruments, linkedInstruments]);

  const specialtiesMap = useMemo(() => resolvePupitreSpecialtiesMap({
    ...(associationSettings || {}),
    universeId: associationSettings?.universeId || universeId || userItem?.universeId || userItem?.universe,
    instrumentsDisponibles: baseInstruments,
    linkedInstruments
  }), [associationSettings, universeId, userItem?.universeId, userItem?.universe, baseInstruments, linkedInstruments]);

  const getPupitreConstituents = (pupitreName) => {
    const group = (linkedInstruments || []).find((g) => {
      const gName = g.name?.trim() || (Array.isArray(g.instruments) ? g.instruments.join(' + ') : '');
      return gName.toLowerCase() === (pupitreName || '').toLowerCase();
    });
    return group?.instruments?.length > 0 ? group.instruments : [pupitreName];
  };

  const [formData, setFormData] = useState(() => buildInitialMemberFormData(userItem, specialtiesMap));

  if (!userItem) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextVal = type === 'checkbox' ? checked : value;
    setFormData((prev) => {
      const updated = { ...prev, [name]: nextVal };
      if (name === 'instrument') {
        const stored = readMemberPupitreRoles(userItem, value, specialtiesMap);
        updated.primaryRoles = stored.length > 0
          ? stored
          : getInitialRolesOnMemberValidation(value, specialtiesMap);
      } else if (name === 'instrumentSecondaire') {
        updated.secondaryRoles = readMemberPupitreRoles(userItem, value, specialtiesMap);
      }
      return updated;
    });
  };

  const handleTagToggle = (tagId, isChecked) => {
    setFormData((prev) => {
      const currentTags = prev.tags || [];
      return {
        ...prev,
        tags: isChecked ? [...currentTags, tagId] : currentTags.filter((item) => item !== tagId)
      };
    });
  };

  const isPupitreChecked = (pupitreName) => {
    const currentJoues = formData.instrumentsJoues || [];
    if (currentJoues.includes(pupitreName)) return true;
    const constituents = getPupitreConstituents(pupitreName);
    return constituents.some((inst) => currentJoues.includes(inst));
  };

  const handlePupitreToggle = (pupitreName, isChecked) => {
    const constituents = getPupitreConstituents(pupitreName);
    setFormData((prev) => {
      const currentJoues = prev.instrumentsJoues || [];
      const currentNiveaux = prev.niveauxParInstrument || {};
      const nextJoues = currentJoues.filter((i) => i !== pupitreName && !constituents.includes(i));
      const nextNiveaux = { ...currentNiveaux };
      if (isChecked) {
        nextJoues.push(pupitreName);
        nextNiveaux[pupitreName] = currentNiveaux[pupitreName] || constituents.map((c) => currentNiveaux[c]).find(Boolean) || 'debutant';
      } else {
        delete nextNiveaux[pupitreName];
        constituents.forEach((c) => delete nextNiveaux[c]);
      }
      return { ...prev, instrumentsJoues: nextJoues, niveauxParInstrument: nextNiveaux };
    });
  };

  const handleNiveauPupitreChange = (pupitreName, niveau) => {
    const constituents = getPupitreConstituents(pupitreName);
    setFormData((prev) => {
      const nextNiveaux = { ...(prev.niveauxParInstrument || {}) };
      nextNiveaux[pupitreName] = niveau;
      constituents.forEach((c) => {
        if (c !== pupitreName) delete nextNiveaux[c];
      });
      return { ...prev, niveauxParInstrument: nextNiveaux };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const activeSelectedPupitres = pupitresList.filter(isPupitreChecked);
    const finalNiveaux = {};
    activeSelectedPupitres.forEach((pup) => {
      finalNiveaux[pup] = formData.niveauxParInstrument[pup]
        || getPupitreConstituents(pup).map((c) => formData.niveauxParInstrument[c]).find(Boolean)
        || 'debutant';
    });

    const updatedPayload = buildMemberProfileSavePayload({
      userItem,
      formData,
      activeSelectedPupitres,
      finalNiveaux,
      specialtiesMap
    });
    onSave(userItem.id, updatedPayload);
  };

  const activeSelectedPupitres = pupitresList.filter(isPupitreChecked);

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && !saving && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg-light border-4 border-encre-noire shadow-2xl overflow-hidden text-left">
        {/* 1. En-tête de la modale */}
        <div className="bg-cordel-bg border-b-2 border-dashed border-cordel-master-dark/30 px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            {userItem.photoUrl ? (
              <img src={userItem.photoUrl} alt={userItem.prenom} className="w-10 h-10 rounded-full border border-encre-noire object-cover shrink-0" />
            ) : (
              <div className="w-10 h-10 rounded-full border border-encre-noire bg-cordel-bg-light flex items-center justify-center font-black text-cordel-wood shrink-0">
                {userItem.prenom?.charAt(0)}{userItem.nom?.charAt(0)}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <h3 className="font-extrabold text-base uppercase text-encre-noire truncate leading-tight">
                {t('adminMembersUi.memberCardHeading', { name: `${userItem.prenom || ''} ${userItem.nom || ''}`.trim() })}
              </h3>
              <span className="text-[10px] font-bold text-cordel-wood">
                {t('adminMembersUi.systemAdminEditSubtitle')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(userItem.isNew === true || userItem.status === 'pending' || userItem.statutActuel === 'pending') && onValidateNewMember && (
              <PendingMemberOneClickApproval
                member={userItem}
                pupitresList={pupitresList}
                associationSettings={associationSettings}
                saving={saving}
                onApprove={onValidateNewMember}
                compact={true}
              />
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="text-cordel-master-dark hover:text-cordel-wood p-1 font-black text-lg cursor-pointer"
              aria-label={t('common.close')}
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-encre-noire">
            {/* Section 1 : Identité */}
            <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-3">
              <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
                <XiloUser size={14} /> {t('adminMembersUi.modalSec1Identity')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('userProfile.firstName')}</label>
                  <input type="text" name="prenom" value={formData.prenom} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" required />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('userProfile.lastName')}</label>
                  <input type="text" name="nom" value={formData.nom} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" required />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('onboarding.surnom')}</label>
                  <input type="text" name="surnom" value={formData.surnom} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" />
                </div>
              </div>
              <div>
                <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('userProfile.birthdate')}</label>
                <input type="date" name="dateNaissance" value={formData.dateNaissance} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" />
              </div>
            </div>

            {/* Section 2 : Coordonnées */}
            <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-3">
              <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
                <XiloPhone size={14} /> {t('adminMembersUi.modalSec2Contact')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('userProfile.phone')}</label>
                  <input type="text" name="telephone" value={formData.telephone} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('adminMembersUi.streetLabel')}</label>
                  <input type="text" name="adresseRue" value={formData.adresseRue} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('onboarding.adresseCP')}</label>
                  <input type="text" name="adresseCP" value={formData.adresseCP} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('onboarding.adresseVille')}</label>
                  <input type="text" name="adresseVille" value={formData.adresseVille} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2" />
                </div>
              </div>
            </div>

            {/* Section 3 : Placement, Mensurations & Santé */}
            <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-3">
              <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
                <XiloShirt size={14} /> {t('adminMembersUi.modalSec3Costumes')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('onboarding.tshirtSize')}</label>
                  <select name="tailleTshirt" value={formData.tailleTshirt} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    {CLOTHING_SIZES.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('onboarding.pantSize')}</label>
                  <select name="taillePantalon" value={formData.taillePantalon} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    {CLOTHING_SIZES.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('adminMembersUi.lateralitySequenciadorLabel')}</label>
                  <select name="lateralite" value={formData.lateralite} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    <option value="droitier">{t('onboarding.handRight')}</option>
                    <option value="gaucher">{t('onboarding.handLeft')}</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 mt-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold select-none">
                  <input type="checkbox" name="droitImage" checked={formData.droitImage} onChange={handleChange} className="w-4 h-4 rounded border-encre-noire text-cordel-wood" />
                  <span>{t('adminMembersUi.imageRightsGrantedCheck')}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold select-none">
                  <input type="checkbox" name="aptitudeMedicale" checked={formData.aptitudeMedicale} onChange={handleChange} className="w-4 h-4 rounded border-encre-noire text-cordel-wood" />
                  <span>{t('adminMembersUi.medicalCertAttestedCheck')}</span>
                </label>
              </div>
            </div>

            {/* Section 4 : Discipline, Pupitres & Niveaux */}
            <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-3">
              <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
                <XiloSparkles size={14} /> {hasDanceSection ? t('adminMembersUi.modalSec4MusicDance') : t('adminMembersUi.modalSec4MusicOnly')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('adminMembersUi.primaryPupitreMestreLabel')}</label>
                  <select name="instrument" value={formData.instrument} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    <option value="">{t('adminMembersUi.unassignedOption')}</option>
                    {formData.instrument && !pupitresList.includes(formData.instrument) && (
                      <option value={formData.instrument}>{formData.instrument}</option>
                    )}
                    {pupitresList.map((pup) => <option key={`p-${pup}`} value={pup}>{pup}</option>)}
                  </select>

                  <MemberInstrumentSpecialtiesBlock
                    primaryPupitre={formData.instrument}
                    secondaryPupitre={formData.instrumentSecondaire}
                    specialtiesMap={specialtiesMap}
                    primaryRoles={formData.primaryRoles}
                    secondaryRoles={formData.secondaryRoles}
                    onChangePrimaryRoles={(roles) => setFormData((prev) => ({ ...prev, primaryRoles: roles }))}
                    onChangeSecondaryRoles={(roles) => setFormData((prev) => ({ ...prev, secondaryRoles: roles }))}
                    disabled={saving}
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('userProfile.pupitreSecondaire')}</label>
                  <select name="instrumentSecondaire" value={formData.instrumentSecondaire} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    <option value="">{t('adminMembersUi.noneOptionDashes')}</option>
                    {formData.instrumentSecondaire && !pupitresList.includes(formData.instrumentSecondaire) && (
                      <option value={formData.instrumentSecondaire}>{formData.instrumentSecondaire}</option>
                    )}
                    {pupitresList.map((pup) => <option key={`s-${pup}`} value={pup}>{pup}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-3 mt-1">
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-1">
                    {t('adminMembersUi.allPlayedPupitresMulti')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {pupitresList.map((pup) => (
                      <label key={`check-${pup}`} className="flex items-center gap-1.5 text-xs cursor-pointer select-none bg-cordel-bg-light/60 border border-cordel-master-dark/20 px-2.5 py-1.5 rounded hover:bg-black/5">
                        <input
                          type="checkbox"
                          checked={isPupitreChecked(pup)}
                          onChange={(e) => handlePupitreToggle(pup, e.target.checked)}
                          className="rounded text-cordel-wood focus:ring-0 cursor-pointer"
                        />
                        <span>{pup}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {activeSelectedPupitres.length > 0 && (
                  <div className="sm:col-span-3 bg-amber-50 dark:bg-amber-950/30 border border-cordel-wood/30 p-2.5 rounded mt-1">
                    <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-1">
                      {t('profileUi.levelsPerPupitreLabel')}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {activeSelectedPupitres.map((pup) => {
                        const currentNiveau = formData.niveauxParInstrument[pup] ||
                          getPupitreConstituents(pup).map((c) => formData.niveauxParInstrument[c]).find(Boolean) ||
                          'debutant';
                        return (
                          <div key={`niv-${pup}`} className="flex flex-col gap-1">
                            <span className="text-xs font-bold text-cordel-wood">{pup}</span>
                            <select
                              value={currentNiveau}
                              onChange={(e) => handleNiveauPupitreChange(pup, e.target.value)}
                              className="theme-input text-xs font-bold py-1 px-1.5 bg-white"
                            >
                              <option value="debutant">{t('userProfile.levelBeginner')}</option>
                              {customCategories.filter((cat) => cat.toLowerCase() !== 'debutant').map((cat) => (
                                <option key={`cat-${pup}-${cat}`} value={cat}>{cat}</option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('adminMembersUi.globalMusicLevelLabel')}</label>
                  <select name="niveau" value={formData.niveau} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    <option value="aucun">{t('profileUi.noneLabel')}</option>
                    {customCategories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
                {hasDanceSection && (
                  <div>
                    <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('profileUi.danceLevelLabel')}</label>
                    <select name="niveauDanse" value={formData.niveauDanse} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                      <option value="aucun">{t('profileUi.noneLabel')}</option>
                      {customCategories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('adminMembersUi.wish1OrientationLabel')}</label>
                  <select name="voeuPrincipal" value={formData.voeuPrincipal} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    <option value="">{t('adminMembersUi.noneOptionDashes')}</option>
                    {formData.voeuPrincipal && !pupitresList.includes(formData.voeuPrincipal) && (
                      <option value={formData.voeuPrincipal}>{formData.voeuPrincipal}</option>
                    )}
                    {pupitresList.map((pup) => <option key={`v1-${pup}`} value={pup}>{pup}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">{t('adminMembersUi.wish2OrientationLabel')}</label>
                  <select name="voeuSecondaire" value={formData.voeuSecondaire} onChange={handleChange} className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light">
                    <option value="">{t('adminMembersUi.noneOptionDashes')}</option>
                    {formData.voeuSecondaire && !pupitresList.includes(formData.voeuSecondaire) && (
                      <option value={formData.voeuSecondaire}>{formData.voeuSecondaire}</option>
                    )}
                    {pupitresList.map((pup) => <option key={`v2-${pup}`} value={pup}>{pup}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 mt-2 border-t border-dashed border-cordel-master-dark/10 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold select-none">
                  <input type="checkbox" name="pratiquePercussion" checked={formData.pratiquePercussion} onChange={handleChange} className="w-4 h-4 rounded border-encre-noire text-cordel-wood" />
                  <span>{t('adminMembersUi.practicesPercussionCheck')}</span>
                </label>
                {hasDanceSection && (
                  <label className="flex items-center gap-2 cursor-pointer font-bold select-none">
                    <input type="checkbox" name="pratiqueDanse" checked={formData.pratiqueDanse} onChange={handleChange} className="w-4 h-4 rounded border-encre-noire text-cordel-wood" />
                    <span>{t('adminMembersUi.practicesDanceCheck')}</span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer font-bold select-none">
                  <input type="checkbox" name="estAncienMembre" checked={formData.estAncienMembre} onChange={handleChange} className="w-4 h-4 rounded border-encre-noire text-cordel-wood" />
                  <span>{t('adminMembersUi.formerMemberCheck')}</span>
                </label>
              </div>
            </div>

            {/* Section 5 : Régime Alimentaire & Allergies */}
            <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-3">
              <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
                🍽️ {t('adminMembersUi.modalSec5DietAllergies')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
                    {t('adminMembersUi.dietCommaSeparatedLabel')}
                  </label>
                  <input
                    type="text"
                    name="dietaryRestrictionsText"
                    placeholder={t('adminMembersUi.dietCommaPlaceholder')}
                    value={formData.dietaryRestrictionsText}
                    onChange={handleChange}
                    className="theme-input text-xs font-bold w-full py-1 px-2"
                  />
                </div>
                <div>
                  <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
                    {t('adminMembersUi.allergiesHealthNotesLabel')}
                  </label>
                  <input
                    type="text"
                    name="allergies"
                    placeholder={t('adminMembersUi.allergiesHealthPlaceholder')}
                    value={formData.allergies}
                    onChange={handleChange}
                    className="theme-input text-xs font-bold w-full py-1 px-2"
                  />
                </div>
              </div>
            </div>

            {/* Section 6 : Étiquettes (Tags) */}
            {availableTags.length > 0 && (
              <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-2">
                <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
                  <XiloTag size={14} /> {t('adminMembersUi.modalSec6AssignedTags')}
                </h4>
                <div className="flex flex-wrap gap-x-4 gap-y-2 mt-1">
                  {availableTags.map((tag) => {
                    const tagId = getTagId(tag);
                    const isChecked = formData.tags.includes(tagId) || (typeof tag === 'string' && formData.tags.includes(tag));
                    const formattedLabel = formatTagGender(tag, formData.genre, false, availableTags);
                    return (
                      <label key={tagId} className="flex items-center gap-1.5 cursor-pointer text-xs font-bold select-none hover:opacity-80">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => handleTagToggle(tagId, e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-encre-noire text-cordel-wood focus:ring-cordel-wood"
                        />
                        <span className="theme-stamp-badge theme-stamp-badge-wood text-[9px] px-1.5 py-0.5 bg-transparent border border-dashed">
                          {formattedLabel}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex-shrink-0 p-4 border-t border-dashed border-cordel-master-dark/30 flex justify-between items-center bg-cordel-bg-light">
            <CordelButton type="button" variant="default" onClick={onClose} disabled={saving} className="py-2 px-4 text-xs font-bold uppercase">
              {t('common.cancel')}
            </CordelButton>
            <CordelButton
              type="submit"
              variant="ocre"
              useExtremeBorder={true}
              disabled={saving}
              className="py-2 px-6 text-xs font-extrabold uppercase tracking-wider !bg-amber-600 !text-white shadow-[2px_2px_0px_0px_#181716]"
            >
              {saving ? t('adminMembersUi.savingChangesBtn') : `💾 ${t('adminMembersUi.saveAllChangesBtn')}`}
            </CordelButton>
          </div>
        </form>
      </div>
    </div>
  );
}
