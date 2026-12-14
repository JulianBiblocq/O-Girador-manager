import React, { useState, useEffect } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import MemberTreasuryRow from '../MemberTreasuryRow';
import { useTranslation } from '../LanguageContext';
import CotisationsBlock from './CotisationsBlock';
import FormulesManager from '../association-settings/FormulesManager';
import TreasuryFeedbackBanner from './TreasuryFeedbackBanner';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { syncHelloAssoPayments } from '../../services/helloAssoService';
import { resolveMemberCotisationStatus } from '../../utils/memberTreasuryHelper';
import { buildCotisationsCsvContent } from '../../utils/treasuryCsvBuilders';

export default function TreasuryCotisations({
  members = [],
  associationSettings,
  helloAssoSignatureKey,
  savingSettings,
  handleSaveAssociationSettings,
  groupId,
  cautionsByMember = {},
  handleUpdateCaution
}) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCaution, setFilterCaution] = useState('all');
  const [isSyncingHelloAsso, setIsSyncingHelloAsso] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  const { feedback: configFeedback, showFeedback: showConfigFeedback, clearFeedback: clearConfigFeedback } = useFeedbackBanner(5000);
  const { feedback: syncFeedback, showFeedback: showSyncFeedback, clearFeedback: clearSyncFeedback } = useFeedbackBanner(7000);

  const [formConfig, setFormConfig] = useState({
    montantAdhesion: 0,
    adhesionAmount: 0,
    montantCautionDefaut: 150,
    cautionInstrumentDefault: 150,
    optionsCotisation: [],
    cotisationOptions: [],
    formulesAdhesion: [],
    lienPaiementExterne: '',
    helloAssoLink: '',
    instructionsPaiement: '',
    helloAssoSignatureKey: '',
    currency: 'EUR'
  });

  // Synchronisation des paramètres associatifs reçus
  useEffect(() => {
    if (!associationSettings) return;
    const existingFormules = Array.isArray(associationSettings.formulesAdhesion) && associationSettings.formulesAdhesion.length > 0
      ? associationSettings.formulesAdhesion
      : (Array.isArray(associationSettings.publicTheme?.formulesRecrutement) ? associationSettings.publicTheme.formulesRecrutement : []);

    const rawCaution = associationSettings.montantCautionDefaut ?? associationSettings.cautionInstrumentDefault ?? associationSettings.cautionParDefaut;
    const parsedCaution = (rawCaution !== undefined && rawCaution !== null && rawCaution !== '' && !isNaN(Number(rawCaution)))
      ? Number(rawCaution)
      : 150;

    const rawAdhesion = associationSettings.montantAdhesion ?? associationSettings.adhesionAmount ?? associationSettings.montantCotisation;
    const parsedAdhesion = (rawAdhesion !== undefined && rawAdhesion !== null && rawAdhesion !== '' && !isNaN(Number(rawAdhesion)))
      ? Number(rawAdhesion)
      : 0;

    const opts = Array.isArray(associationSettings.optionsCotisation) && associationSettings.optionsCotisation.length > 0
      ? associationSettings.optionsCotisation
      : (Array.isArray(associationSettings.cotisationOptions) ? associationSettings.cotisationOptions : []);

    setFormConfig({
      montantAdhesion: parsedAdhesion,
      adhesionAmount: parsedAdhesion,
      montantCautionDefaut: parsedCaution,
      cautionInstrumentDefault: parsedCaution,
      optionsCotisation: [...opts],
      cotisationOptions: [...opts],
      formulesAdhesion: existingFormules,
      lienPaiementExterne: associationSettings.lienPaiementExterne || associationSettings.helloAssoLink || '',
      helloAssoLink: associationSettings.lienPaiementExterne || associationSettings.helloAssoLink || '',
      instructionsPaiement: associationSettings.instructionsPaiement || '',
      helloAssoSignatureKey: helloAssoSignatureKey || '',
      currency: associationSettings.currency || associationSettings.devise || 'EUR'
    });
  }, [associationSettings, helloAssoSignatureKey]);

  // Statistiques globales (tient compte de isCotisationExoneree et cotisation.statut)
  const totalActive = members.length;
  const countPaid = members.filter((m) => resolveMemberCotisationStatus(m) === 'paid').length;
  const countPartial = members.filter((m) => resolveMemberCotisationStatus(m) === 'partial').length;
  const countExempted = members.filter((m) => resolveMemberCotisationStatus(m) === 'exempted').length;
  const countUnpaid = members.filter((m) => resolveMemberCotisationStatus(m) === 'unpaid').length;

  const baseAdhesionAmount = associationSettings?.montantAdhesion !== undefined
    ? associationSettings.montantAdhesion
    : (associationSettings?.adhesionAmount !== undefined ? associationSettings.adhesionAmount : (associationSettings?.montantCotisation || 0));

  const optionsCotisation = Array.isArray(associationSettings?.optionsCotisation) && associationSettings.optionsCotisation.length > 0
    ? associationSettings.optionsCotisation
    : (Array.isArray(associationSettings?.cotisationOptions) ? associationSettings.cotisationOptions : []);

  const filteredMembers = members.filter((member) => {
    const fullName = `${member.prenom || ''} ${member.nom || ''}`.toLowerCase();
    const matchesSearch = fullName.includes(searchQuery.toLowerCase());
    const resolvedStatus = resolveMemberCotisationStatus(member);

    let matchesStatus = false;
    if (filterStatus === 'all') {
      matchesStatus = true;
    } else if (filterStatus === 'en_cours') {
      matchesStatus = resolvedStatus === 'partial' && (member.paymentStatus === 'en_cours' || member.cotisation?.statut === 'en_cours');
    } else {
      matchesStatus = resolvedStatus === filterStatus;
    }

    const caution = cautionsByMember?.[member.id] || { statutGlobal: 'na' };
    const matchesCaution = filterCaution === 'all' || caution.statutGlobal === filterCaution;
    return matchesSearch && matchesStatus && matchesCaution;
  });

  // Action de resynchronisation manuelle HelloAsso
  const handleSyncHelloAsso = async () => {
    if (!groupId) {
      showSyncFeedback('error', t('treasury.cotMissingGroupId'));
      return;
    }
    setIsSyncingHelloAsso(true);
    clearSyncFeedback();
    try {
      const result = await syncHelloAssoPayments(groupId);
      if (result.success) {
        showSyncFeedback(
          'success',
          t('treasury.cotSyncSuccess', { members: result.syncedMembersCount, tx: result.syncedTxCount })
        );
      } else {
        showSyncFeedback('error', t('treasury.cotSyncError', { error: result.error || 'Error' }));
      }
    } catch (err) {
      console.error('handleSyncHelloAsso - Erreur :', err);
      showSyncFeedback('error', t('treasury.cotSyncError', { error: err.message || err }));
    } finally {
      setIsSyncingHelloAsso(false);
    }
  };

  const handleConfigChange = (key, value) => {
    setFormConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveConfig = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const rawCaution = formConfig.montantCautionDefaut ?? formConfig.cautionInstrumentDefault;
      const parsedCaution = (rawCaution !== undefined && rawCaution !== null && rawCaution !== '' && !isNaN(Number(rawCaution)))
        ? Number(rawCaution)
        : 150;

      const rawAdhesion = formConfig.montantAdhesion ?? formConfig.adhesionAmount;
      const parsedAdhesion = (rawAdhesion !== undefined && rawAdhesion !== null && rawAdhesion !== '' && !isNaN(Number(rawAdhesion)))
        ? Number(rawAdhesion)
        : 0;

      const rawOpts = Array.isArray(formConfig.optionsCotisation) && formConfig.optionsCotisation.length > 0
        ? formConfig.optionsCotisation
        : (Array.isArray(formConfig.cotisationOptions) ? formConfig.cotisationOptions : []);

      const normalizedOptions = rawOpts.map((opt) => {
        const id = opt.id || `cot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const label = opt.label || opt.nom || '';
        const nom = opt.nom || opt.label || '';
        const amount = opt.amount !== undefined && opt.amount !== ''
          ? Number(opt.amount)
          : (opt.montant !== undefined && opt.montant !== '' ? Number(opt.montant) : 0);
        const montant = opt.montant !== undefined && opt.montant !== ''
          ? Number(opt.montant)
          : (opt.amount !== undefined && opt.amount !== '' ? Number(opt.amount) : 0);
        return { id, nom, label, montant, amount };
      });

      const updates = {
        montantAdhesion: parsedAdhesion,
        adhesionAmount: parsedAdhesion,
        montantCautionDefaut: parsedCaution,
        cautionInstrumentDefault: parsedCaution,
        optionsCotisation: normalizedOptions,
        cotisationOptions: normalizedOptions,
        formulesAdhesion: formConfig.formulesAdhesion || [],
        'publicTheme.formulesRecrutement': formConfig.formulesAdhesion || [],
        lienPaiementExterne: formConfig.lienPaiementExterne || formConfig.helloAssoLink || '',
        helloAssoLink: formConfig.lienPaiementExterne || formConfig.helloAssoLink || '',
        instructionsPaiement: formConfig.instructionsPaiement || '',
        helloAssoSignatureKey: formConfig.helloAssoSignatureKey || ''
      };

      await handleSaveAssociationSettings(updates, {});
      showConfigFeedback('success', t('treasury.cotConfigSavedSuccess'));
    } catch (err) {
      console.error('handleSaveConfig - Erreur enregistrement :', err);
      showConfigFeedback('error', err.message || t('treasury.cotConfigSaveError'));
    }
  };

  // Export comptable complet au format CSV avec libération immédiate du Blob URL
  const exportToCSV = () => {
    const csvContent = buildCotisationsCsvContent({
      members: filteredMembers,
      optionsCotisation,
      baseAdhesionAmount,
      cautionsByMember,
      associationSettings,
      t
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `tresorerie_pointage_${groupId || 'membres'}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6 w-full" data-tour="tour-treasury-cotisations">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[3px_5px_4px_3px] text-[10px] font-black uppercase tracking-wider bg-cordel-wood text-white border border-[var(--theme-border)] shadow-[1px_1px_0px_0px_var(--theme-border)]">
          🔒 {t('treasury.badgeReservedTreasurer')}
        </span>
      </div>

      {/* Barre de Statistiques */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
        <div className="border border-encre-noire/25 p-2 bg-white/40 dark:bg-black/10 rounded">
          <div className="text-[10px] uppercase font-bold text-cordel-master-dark opacity-60">{t('widgetTreasury.activeMembers')}</div>
          <div className="text-xl font-black text-encre-noire">{totalActive}</div>
        </div>
        <div className="border border-[var(--finance-positive-border)] p-2 bg-[var(--finance-positive-bg)] rounded">
          <div className="text-[10px] uppercase font-bold text-[var(--finance-positive-text)] opacity-85">{t('treasury.statusPaidCashCheck')}</div>
          <div className="text-xl font-black text-[var(--finance-positive-text)]">{countPaid}</div>
        </div>
        <div className="border border-encre-noire/25 p-2 bg-[var(--color-cordel-ocre)]/10 rounded">
          <div className="text-[10px] uppercase font-bold text-[var(--color-cordel-ocre)] opacity-80">{t('treasury.remainderToPay')}</div>
          <div className="text-xl font-black text-[var(--color-cordel-ocre)]">{countPartial}</div>
        </div>
        <div className="border border-encre-noire/25 p-2 bg-blue-100/35 dark:bg-blue-950/15 rounded">
          <div className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-400 opacity-80">{t('treasury.statusExempted')}</div>
          <div className="text-xl font-black text-blue-700 dark:text-blue-400">{countExempted}</div>
        </div>
        <div className="border border-[var(--finance-negative-border)] p-2 bg-[var(--finance-negative-bg)] rounded">
          <div className="text-[10px] uppercase font-bold text-[var(--finance-negative-text)] opacity-85">{t('treasury.statusPending')}</div>
          <div className="text-xl font-black text-[var(--finance-negative-text)]">{countUnpaid}</div>
        </div>
      </div>

      {/* Section Paramètres & Configuration des Cotisations (Accordéon) */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-4">
        <div className="flex justify-between items-center cursor-pointer select-none" onClick={() => setShowConfig(!showConfig)}>
          <h3 className="text-xs font-extrabold tracking-wider text-cordel-wood uppercase">
            ⚙️ {t('treasury.contributionsTitle')} - {t('common.settings')}
          </h3>
          <span className="text-xs font-black">
            {showConfig ? `▲ ${t('treasury.btnCollapseConfig')}` : `▼ ${t('treasury.btnDeployConfig')}`}
          </span>
        </div>

        <TreasuryFeedbackBanner feedback={configFeedback} onDismiss={clearConfigFeedback} className="mt-3" />

        {showConfig && (
          <form onSubmit={handleSaveConfig} className="flex flex-col gap-4 mt-4 pt-4 border-t border-dashed border-cordel-master-dark/20 text-left">
            <CotisationsBlock
              formData={formConfig}
              handleChange={handleConfigChange}
              saving={savingSettings}
              groupId={groupId}
              handleSaveHelloAssoKey={() => handleSaveConfig({ preventDefault: () => {} })}
              onSaveAll={handleSaveConfig}
            />

            <div className="pt-2 border-t border-dashed border-cordel-master-dark/20">
              <FormulesManager
                formules={formConfig.formulesAdhesion}
                onChangeFormules={(updatedList) => {
                  setFormConfig((prev) => ({ ...prev, formulesAdhesion: updatedList }));
                }}
                saving={savingSettings}
                groupId={groupId}
              />
            </div>

            <div className="flex justify-end mt-2 pt-3 border-t border-dashed border-cordel-master-dark/15">
              <CordelButton
                type="submit"
                variant="vert"
                useExtremeBorder={true}
                disabled={savingSettings}
                className="px-6 py-2.5 uppercase font-black tracking-wider text-xs shadow-[2px_2px_0px_0px_var(--theme-border)] flex items-center gap-1.5 cursor-pointer"
              >
                {savingSettings ? `⏳ ${t('treasury.btnSavingEllipsis')}` : `💾 ${t('treasury.cotBlockSaveAllBtn')}`}
              </CordelButton>
            </div>
          </form>
        )}
      </CordelCard>

      <TreasuryFeedbackBanner feedback={syncFeedback} onDismiss={clearSyncFeedback} />

      {/* Barre d'outils, Recherche et Filtres */}
      <CordelCard variant="default" useExtremeBorder={false} className="p-4 bg-[var(--cordel-bg)] flex flex-col md:flex-row gap-3 items-end">
        <div className="flex-1 flex flex-col gap-1 text-left w-full">
          <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-wood">
            🔍 {t('treasury.searchMemberPlaceholder')}
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('treasury.searchMemberPlaceholder')}
            className="theme-input w-full text-xs font-bold py-1.5"
          />
        </div>

        <div className="flex flex-col gap-1 text-left min-w-[130px] w-full md:w-auto">
          <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-wood">
            {t('treasury.paymentStatus')}
          </label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
          >
            <option value="all">{t('widgetTreasury.allStatuses')}</option>
            <option value="paid">{t('treasury.statusPaidCashCheck')}</option>
            <option value="partial">{t('treasury.remainderToPay')}</option>
            <option value="en_cours">⏳ {t('treasury.statusPending')} (3x)</option>
            <option value="exempted">{t('treasury.statusExempted')}</option>
            <option value="unpaid">{t('treasury.statusPending')}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1 text-left min-w-[140px] w-full md:w-auto">
          <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-wood">
            {t('treasury.cautionInstrumentLabel')}
          </label>
          <select
            value={filterCaution}
            onChange={(e) => setFilterCaution(e.target.value)}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
          >
            <option value="all">{t('treasury.filterAllCautions')}</option>
            <option value="en_attente">⏳ {t('treasury.cotFilterCautionPending')}</option>
            <option value="recue">✓ {t('treasury.cotFilterCautionReceived')}</option>
            <option value="na">{t('treasury.cotFilterCautionNa')}</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleSyncHelloAsso}
          disabled={isSyncingHelloAsso}
          title={t('treasury.cotSyncBtnTitle')}
          className="text-[10px] font-black uppercase tracking-wider bg-cordel-wood hover:brightness-110 text-white border-2 border-[var(--theme-border)] px-3 py-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1.5 w-full md:w-auto h-[34px] disabled:opacity-50 disabled:cursor-not-allowed select-none"
        >
          {isSyncingHelloAsso ? (
            <>
              <span className="inline-block animate-spin">🔄</span>
              <span>{t('treasury.cotSyncingShort')}</span>
            </>
          ) : (
            <>
              <span>🔄</span>
              <span>{t('treasury.btnSyncHelloasso')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={exportToCSV}
          className="text-[10px] font-black uppercase tracking-widest bg-[var(--finance-positive-badge-bg)] hover:brightness-95 text-[var(--finance-positive-text)] border-2 border-[var(--finance-positive-border)] px-4 py-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1.5 w-full md:w-auto h-[34px]"
        >
          {t('widgetTreasury.exportCSV')}
        </button>
      </CordelCard>

      {/* Tableau de pointage de rentrée */}
      <div className="flex flex-col gap-3">
        {filteredMembers.length === 0 ? (
          <CordelCard variant="default" useExtremeBorder={false} className="p-8 text-center bg-[var(--cordel-bg)]">
            <p className="text-xs font-bold opacity-75">{t('widgetTreasury.noMembers')}</p>
          </CordelCard>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2 border-b border-dashed border-cordel-master-dark/30 text-[9px] font-extrabold uppercase tracking-wider text-cordel-wood">
              <div className="col-span-3 text-left">{t('widgetTreasury.tableMemberName')}</div>
              <div className="col-span-1 text-center">{t('treasury.membershipFormula')}</div>
              <div className="col-span-2 text-left">{t('widgetTreasury.tableOptions')}</div>
              <div className="col-span-2 text-center">{t('treasury.amountDue')}</div>
              <div className="col-span-2 text-center">{t('treasury.thCautionInstrument')}</div>
              <div className="col-span-2 text-right">{t('treasury.paymentStatus')}</div>
            </div>

            {filteredMembers.map((member) => (
              <MemberTreasuryRow
                key={member.id}
                member={member}
                optionsCotisation={optionsCotisation}
                baseAdhesionAmount={parseFloat(baseAdhesionAmount) || 0}
                cautionData={cautionsByMember?.[member.id]}
                onUpdateCaution={handleUpdateCaution}
                associationSettings={associationSettings}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
