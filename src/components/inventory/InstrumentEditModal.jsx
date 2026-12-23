import React from 'react';
// CordelCard retiré (non utilisé)
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import XiloAvatar from '../XiloAvatar';
import { resolveModalInstrumentTypes } from './instrumentFormUtils';
import InstrumentIdentityAndLutherieSection from './InstrumentIdentityAndLutherieSection';
import InstrumentKitChecklistSection from './InstrumentKitChecklistSection';
import InstrumentAcousticSpecSection from './InstrumentAcousticSpecSection';
import InstrumentAttributionSection from './InstrumentAttributionSection';
import InstrumentHistoryAndPartsSection from './InstrumentHistoryAndPartsSection';
import { useTranslation } from '../LanguageContext';
import useModalEscape from '../../hooks/useModalEscape';

/**
 * Modale / Formulaire complet d'ajout et d'édition d'un instrument,
 * incluant le kit d'accessoires, les assignations et la nomenclature.
 *
 * @param {Object} props
 * @param {boolean} props.isOpen Indique si le formulaire est visible
 * @param {Function} props.onClose Callback de fermeture
 * @param {string|null} props.editingId Identifiant de l'instrument en cours d'édition (ou null en ajout)
 * @param {Object} props.formData État du formulaire
 * @param {Function} props.setFormData Setter d'état du formulaire
 * @param {Function} props.onInputChange Gestionnaire de changement des inputs standards
 * @param {Function} props.onAssignationToggle Gestionnaire de bascule d'assignation d'un membre
 * @param {Function} props.onSave Callback de soumission du formulaire
 * @param {Function} props.onDelete Callback de suppression (en mode édition)
 * @param {boolean} props.saving État de chargement / sauvegarde en cours
 * @param {Array} props.usersList Liste des membres du groupe
 * @param {Array} props.instrumentModels Modèles de fabrication du catalogue lutherie
 * @param {Array} props.inventoryParts Pièces détachées de l'inventaire
 * @param {Array} props.logisticsKits Kits logistiques configurés
 * @param {Array} props.supplies Matières premières / fournitures pour le contrôle des stocks
 * @param {Array} [props.availableInstrumentTypes] Liste dynamique des types de pupitres/instruments
 * @param {Object} [props.associationData] Données de configuration de l'association
 * @param {string} [props.universeId] Identifiant de l'univers culturel actif
 * @param {Function} props.t Fonction de traduction
 */
export default function InstrumentEditModal({
  groupId,
  isOpen = false,
  onClose,
  editingId = null,
  formData = {},
  setFormData,
  onInputChange,
  onAssignationToggle,
  onSave,
  onSaveAndDuplicate,
  onDelete,
  saving = false,
  usersList = [],
  instrumentModels = [],
  inventoryParts = [],
  logisticsKits = [],
  supplies = [],
  availableInstrumentTypes: propAvailableTypes,
  associationData,
  universeId,
  t: propT
}) {
  const { t: hookT, locale } = useTranslation();
  const t = propT || hookT;
  const dateLocale = locale === 'pt' ? 'pt-BR' : 'fr-FR';

  // Fermeture accessible avec touche Échap
  useModalEscape(isOpen, onClose, saving);

  // Résolution dynamique des types d'instruments (Priorité 1: Asso, Priorité 2: Univers, Priorité 3: INSTRUMENT_TYPES)
  const availableTypes = React.useMemo(
    () => resolveModalInstrumentTypes(propAvailableTypes, associationData, universeId, formData.type),
    [propAvailableTypes, associationData, universeId, formData.type]
  );

  if (!isOpen) return null;

  const handleFormSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (onSave) onSave(e);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
      <div className="relative w-full max-w-2xl max-h-90-safe flex flex-col rounded-lg bg-[var(--theme-bg)] border-2 border-encre-noire shadow-2xl overflow-hidden text-left mt-2 sm:mt-0">
        {/* 1. Header (Fixe) */}
        <div className="shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/30 flex items-start justify-between gap-3 bg-cordel-bg-light">
          <div className="flex-1 min-w-0 pr-2">
            <h3 className="text-sm font-bold text-cordel-wood uppercase tracking-wider break-words">
              {editingId ? t('inventory.editTitle') : t('inventory.addTitle')}
            </h3>
          </div>

          {/* Bouton Fermeture Rapide */}
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-cordel-wood hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation disabled:opacity-50"
            title={t('logistics.closeFormTitle')}
            aria-label={t('common.close')}
          >
            <XiloClose size={18} />
          </button>
        </div>

        {/* Form Wrapper */}
        <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* 2. Body (Défilable verticalement) */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 flex flex-col gap-3.5 text-left">
            <InstrumentIdentityAndLutherieSection
              groupId={groupId}
              formData={formData}
              setFormData={setFormData}
              onInputChange={onInputChange}
              availableTypes={availableTypes}
              instrumentModels={instrumentModels}
              saving={saving}
              t={t}
            />

            <InstrumentKitChecklistSection
              formData={formData}
              setFormData={setFormData}
              logisticsKits={logisticsKits}
              supplies={supplies}
              saving={saving}
              t={t}
            />

            {/* Propriétaire */}
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('logistics.fieldProprietaire')}
              </label>
              <select
                name="proprietaire"
                value={formData.proprietaire || 'Association'}
                onChange={onInputChange}
                disabled={saving}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
              >
                <option value="Association">{t('logistics.ownerAssociation')}</option>
                {usersList.map((u) => (
                  <option key={u.id} value={u.id}>{t('logistics.ownerPersonalPrefix')} {u.prenom} {u.nom}</option>
                ))}
              </select>
            </div>

            {/* Localisation Physique */}
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('logistics.physicalLocation')}
              </label>
              <select
                name="localisationPhysique"
                value={formData.localisationPhysique || 'Local'}
                onChange={onInputChange}
                disabled={saving}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
              >
                <option value="Local">{t('logistics.locationLocalAssoc')}</option>
                {usersList.map((u) => (
                  <option key={u.id} value={u.id}>{t('logistics.locationAtMemberPrefixColon')} {u.prenom} {u.nom}</option>
                ))}
              </select>
            </div>

            {/* Statut de l'instrument */}
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark cursor-help" title={t('logistics.sortByStatutPretTitle')}>
                {t('logistics.instrumentStatusField')}
              </label>
              <select
                name="status"
                value={formData.status || 'En stock'}
                onChange={onInputChange}
                disabled={saving}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
              >
                <option value="En stock">{t('logistics.statusInStock')}</option>
                <option value="Emprunté">{t('logistics.statusBorrowed')}</option>
                <option value="En réparation">{t('logistics.statusInRepair')}</option>
              </select>
            </div>

            {/* Emprunteur (si statut === 'Emprunté') */}
            {formData.status === 'Emprunté' && (
              <div className="flex flex-col gap-1">
                <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
                  {t('logistics.borrowingMemberField')}
                </label>
                <select
                  name="borrowedBy"
                  value={formData.borrowedBy || ''}
                  onChange={onInputChange}
                  disabled={saving}
                  className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
                >
                  <option value="">{t('logistics.notSpecified')}</option>
                  {usersList.map((u) => (
                    <option key={u.id} value={u.id}>{u.prenom} {u.nom}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Régime d'attribution et Gestion du Dépôt de garantie / Caution */}
            <InstrumentAttributionSection
              groupId={groupId}
              formData={formData}
              setFormData={setFormData}
              saving={saving}
              t={t}
            />
            <InstrumentAcousticSpecSection formData={formData} setFormData={setFormData} saving={saving} t={t} />

            {/* Assignations (Membres désignés) */}
            <div className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/15 pt-2">
              <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark cursor-help" title={t('logistics.sortByAssignationsTitle')}>
                {t('logistics.assignationsDesignatedMembers')}
              </label>
              <div className="max-h-28 overflow-y-auto border border-dashed border-encre-noire/25 rounded p-2 flex flex-wrap gap-1.5 bg-[#fdfaf2] dark:bg-[#201d1a]">
                {usersList.length === 0 ? (
                  <span className="text-[10px] opacity-60 font-semibold">{t('logistics.noMemberAvailable')}</span>
                ) : (
                  usersList.map((u) => {
                    const isAssigned = (formData.assignations || []).includes(u.id);
                    const fullName = `${u.prenom} ${u.nom}`;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        disabled={saving}
                        onClick={() => onAssignationToggle && onAssignationToggle(u.id)}
                        className={`text-[9px] px-2 py-0.5 border rounded-[3px_5px_2px_4px] transition-all cursor-pointer font-bold flex items-center gap-1.5 ${
                          isAssigned
                            ? 'bg-cordel-wood text-cordel-bg-light border-encre-noire shadow-[1px_1px_0px_0px_#181716]'
                            : 'bg-transparent text-encre-noire border-dashed border-encre-noire/30'
                        }`}
                      >
                        {isAssigned && "🪢 "}
                        <XiloAvatar src={u.photoURL} name={fullName} size={14} />
                        <span>{fullName}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Nomenclature et historique des mouvements */}
            <InstrumentHistoryAndPartsSection
              formData={formData}
              setFormData={setFormData}
              inventoryParts={inventoryParts}
              usersList={usersList}
              saving={saving}
              dateLocale={dateLocale}
              t={t}
            />

          </div>

          {/* 3. Pied du formulaire : Boutons d'action (Fixe) */}
          <div className="shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 bg-[var(--theme-bg)] flex justify-between items-center gap-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
            {editingId ? (
              <button
                type="button"
                onClick={() => onDelete && onDelete(editingId)}
                disabled={saving}
                className="text-[9px] font-black uppercase tracking-wider bg-cordel-wood text-cordel-bg-light px-3 py-1.5 border border-encre-noire rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-110 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {t('logistics.btnRemove')}
              </button>
            ) : <div />}

            <div className="flex flex-wrap justify-end gap-2 shrink-0">
              <CordelButton
                type="button"
                variant="default"
                disabled={saving}
                onClick={onClose}
                className="text-xs px-3 py-1.5 shrink-0"
              >
                {t('logistics.btnCancel')}
              </CordelButton>
              {!editingId && onSaveAndDuplicate && (
                <CordelButton
                  type="button"
                  variant="ocre"
                  disabled={saving || !formData.nom?.trim()}
                  onClick={() => onSaveAndDuplicate()}
                  className="text-xs px-3 py-1.5 font-bold shrink-0"
                >
                  {t('inventory.saveAndDuplicateBtn')}
                </CordelButton>
              )}
              <CordelButton
                type="submit"
                variant="vert"
                useExtremeBorder={true}
                disabled={saving || !formData.nom?.trim()}
                className="text-xs px-4 py-1.5 font-bold shrink-0"
              >
                {saving ? '...' : t('common.save')}
              </CordelButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
