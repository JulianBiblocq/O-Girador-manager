import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { XiloCar } from './XiloIcons';
import { HorizontalRibbonContainer } from './navigation/HorizontalTabRibbon';
import KilometricConfigPanel from './treasury/KilometricConfigPanel';
import TreasuryFeedbackBanner from './treasury/TreasuryFeedbackBanner';
import { useFeedbackBanner } from '../hooks/useFeedbackBanner';
import {
  collectEventKilometricDrivers,
  toIsoDateString,
  toCents,
  fromCents,
  formatCurrencyAmount,
  getCurrencySymbol
} from '../utils/treasuryLedgerEngine';
import { reimburseKilometricTripTransaction } from '../utils/treasuryAtomicWrites';
import { buildKilometricCsvContent } from '../utils/treasuryCsvBuilders';

export default function KilometricReimbursementManager({ groupId, onBack, role, isSystemAdmin, hasAccessTresorerie, isEmbedded }) {
  const { t, locale } = useTranslation();
  const [events, setEvents] = useState([]);
  const [associationSettings, setAssociationSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('summary');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRow, setExpandedRow] = useState(null);
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [formEnableCarpool, setFormEnableCarpool] = useState(true);
  const [formIndemnite, setFormIndemnite] = useState(0);
  const [formPointRassemblement, setFormPointRassemblement] = useState('');
  const [formReimbursementRule, setFormReimbursementRule] = useState('full_cars_only');
  const [savingSettings, setSavingSettings] = useState(false);
  const [processingTripKey, setProcessingTripKey] = useState(null);
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(4000);

  const currencySymbol = getCurrencySymbol(associationSettings);
  const fmtMoney = (val) => formatCurrencyAmount(val, { currency: associationSettings, locale });

  // Remboursement kilométrique persisté via runTransaction (events/{id}.kmReimbursements + /transactions)
  const handleValidateTripRefund = async ({ eventId, driverId, driverName, eventTitle, distanceKm, amountEur }) => {
    const tripKey = `${eventId}__${driverId}`;
    if (!groupId || processingTripKey === tripKey) return;
    setProcessingTripKey(tripKey);
    try {
      const result = await reimburseKilometricTripTransaction(db, {
        groupId,
        eventId,
        driverId,
        driverName,
        eventTitle,
        distanceKm,
        amountEur
      });
      if (result.alreadyPaid) {
        showFeedback('info', t('treasury.kmAlreadyPaidToast'));
      } else {
        showFeedback('success', t('treasury.refundValidatedToast'));
      }
    } catch (err) {
      console.error('KilometricReimbursementManager - Erreur remboursement transactionnel :', err);
      showFeedback('error', t('treasury.kmRefundError', { error: err.message || err }));
    } finally {
      setProcessingTripKey(null);
    }
  };

  const isAuthorized = role === 'mestre' || role === 'super-admin' || role === 'admin' || role === 'bureau' || isSystemAdmin === true || hasAccessTresorerie === true;

  // 1. Charger les paramètres de l'association
  useEffect(() => {
    if (!groupId) return undefined;
    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(assocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setAssociationSettings(data);
        setFormEnableCarpool(data.enableCarpoolReimbursement !== false);
        setFormIndemnite(data.indemniteKilometrique || 0);
        setFormPointRassemblement(data.pointRassemblementDefaut || data.adresseLocal || '');
        setFormReimbursementRule(data.reimbursementRule || 'full_cars_only');
      }
    }, (err) => {
      console.error('KilometricReimbursementManager - Error fetching association settings:', err);
    });
    return () => unsubscribe();
  }, [groupId]);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const assocRef = doc(db, 'associations', groupId);
      await updateDoc(assocRef, {
        enableCarpoolReimbursement: formEnableCarpool,
        indemniteKilometrique: formIndemnite,
        pointRassemblementDefaut: formPointRassemblement,
        adresseLocal: formPointRassemblement,
        reimbursementRule: formReimbursementRule
      });
      showFeedback('success', t('treasury.kmConfigSavedSuccess'));
      setShowConfigPanel(false);
    } catch (err) {
      console.error('Error updating association settings:', err);
      showFeedback('error', t('treasury.kmConfigSaveError'));
    } finally {
      setSavingSettings(false);
    }
  };

  // 2. Charger tous les événements de l'association
  useEffect(() => {
    if (!groupId || !isAuthorized) {
      setLoading(false);
      return undefined;
    }
    const q = query(collection(db, 'events'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snap) => {
      const fetched = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      fetched.sort((a, b) => toIsoDateString(b.date || b.dateDebut).localeCompare(toIsoDateString(a.date || a.dateDebut)));
      setEvents(fetched);
      setLoading(false);
    }, (err) => {
      console.error('KilometricReimbursementManager - Error fetching events:', err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [groupId, isAuthorized]);

  if (!isAuthorized) {
    return (
      <div className="text-center py-12 select-none">
        <CordelCard variant="default" useExtremeBorder={true} className="p-8">
          <h2 className="text-xl font-bold text-cordel-wood">🚨 {t('widgetTreasury.accessDenied')}</h2>
          <p className="text-xs opacity-75 mt-3 leading-relaxed">{t('treasury.kmAccessDeniedDesc')}</p>
          <div className="mt-6 flex justify-center">
            <CordelButton variant="default" onClick={onBack} className="text-xs">
              ⬅️ {t('common.back')}
            </CordelButton>
          </div>
        </CordelCard>
      </div>
    );
  }

  const indemniteKilometrique = associationSettings?.indemniteKilometrique || 0;
  const enableCarpoolReimbursement = associationSettings?.enableCarpoolReimbursement !== false;
  const reimbursementRule = associationSettings?.reimbursementRule || 'full_cars_only';

  // 3. Compilation unifiée des remboursements kilométriques
  const compileReimbursements = () => {
    const memberMap = new Map();
    const eventList = [];

    events.forEach((event) => {
      const allEventDrivers = collectEventKilometricDrivers(event, associationSettings);
      if (allEventDrivers.length === 0) return;

      const eventDateIso = toIsoDateString(event.date || event.dateDebut || event.createdAt);
      const eventTitle = event.titre || event.title || t('treasury.tagEvents');
      let eventKm = 0;
      let eventRefundCents = 0;

      allEventDrivers.forEach((driver) => {
        const kmAmount = driver.isEligible ? driver.distance : 0;
        eventKm += kmAmount;
        eventRefundCents += driver.refundCents;

        if (!memberMap.has(driver.id)) {
          memberMap.set(driver.id, {
            id: driver.id,
            nom: driver.nom,
            trips: [],
            totalKm: 0,
            totalRefundCents: 0,
            totalRefund: 0
          });
        }

        const mData = memberMap.get(driver.id);
        mData.trips.push({
          eventId: event.id,
          title: eventTitle,
          date: eventDateIso,
          type: driver.type,
          distance: driver.distance,
          isEligible: driver.isEligible,
          refundAmount: driver.refundAmount,
          isPaid: driver.isPaid
        });
        mData.totalKm += kmAmount;
        mData.totalRefundCents += driver.refundCents;
        mData.totalRefund = fromCents(mData.totalRefundCents);
      });

      eventList.push({
        id: event.id,
        title: eventTitle,
        date: eventDateIso,
        distance: allEventDrivers[0]?.distance || 0,
        totalKm: eventKm,
        totalRefund: fromCents(eventRefundCents),
        drivers: allEventDrivers
      });
    });

    const memberList = Array.from(memberMap.values()).sort((a, b) => b.totalRefund - a.totalRefund);
    return { memberList, eventList };
  };

  const { memberList, eventList } = compileReimbursements();
  const formatSafeDate = (isoDate, opts) => {
    const clean = toIsoDateString(isoDate);
    if (!clean) return '-';
    const d = new Date(`${clean}T12:00:00Z`);
    return Number.isNaN(d.getTime()) ? clean : d.toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR', opts);
  };

  const filteredMemberList = memberList.filter((m) =>
    m.nom.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalRefundedKm = memberList.reduce((sum, m) => sum + m.totalKm, 0);
  const totalRefundedAmount = fromCents(memberList.reduce((sum, m) => sum + toCents(m.totalRefund), 0));
  const totalTripsCount = memberList.reduce((sum, m) => sum + m.trips.filter((tr) => tr.isEligible).length, 0);

  const handleExportCSV = () => {
    const csvContent = buildKilometricCsvContent({ memberList, associationSettings, t });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `remboursements_km_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const tabItems = [
    { id: 'summary', icon: '📊', label: t('treasury.tabOverview') },
    { id: 'members', icon: '👥', label: t('treasury.tabByMember', { count: memberList.length }) },
    { id: 'events', icon: '📅', label: t('treasury.tabByEvent', { count: eventList.length }) }
  ];

  return (
    <div className={`flex flex-col text-left select-none w-full max-w-none ${isEmbedded ? 'gap-4' : 'gap-6'}`}>
      {!isEmbedded && (
        <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30">
          <button
            type="button"
            onClick={onBack}
            className="text-[10px] font-black uppercase tracking-widest bg-[var(--cordel-bg)] border border-[var(--theme-border)] px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer flex items-center justify-center"
          >
            ⬅️ {t('common.back')}
          </button>

          <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase flex items-center gap-2">
            <XiloCar size={16} /> {t('treasury.mileageTitle')}
          </h2>
        </div>
      )}

      {/* Encart explicatif & configuration active */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="col-span-1 md:col-span-2 text-xs text-[var(--theme-text)] opacity-85 border border-dashed border-cordel-master-dark/30 p-3 rounded-[6px_4px_8px_5px] bg-[var(--cordel-card-bg)] leading-relaxed flex flex-col justify-center">
          <div>🚗 {t('treasury.mileageNoticeDesc')}</div>
        </div>

        <div className="border border-encre-noire/30 p-3 rounded-[4px_6px_3px_5px] bg-[var(--cordel-bg-light)] text-[10px] flex flex-col gap-1.5 justify-center shadow-[1.5px_1.5px_0px_0px_var(--theme-border)]">
          <span className="font-bold text-cordel-wood uppercase tracking-wide">{t('treasury.activeConfigTitle')}</span>
          <div>💵 <span className="font-black">{t('treasury.fiscalRatePerKm', { rate: `${indemniteKilometrique.toFixed(2)} ${currencySymbol}` })}</span></div>
          <div>🔌 {t('treasury.carpoolStatusActive', { status: enableCarpoolReimbursement ? t('common.yes') : t('common.no') })}</div>
          <div>⚙️ {t('treasury.refundRuleLabel', { rule: reimbursementRule === 'full_cars_only' ? t('treasury.ruleFullVehiclesOnly') : t('treasury.ruleAllVehicles') })}</div>
          {isAuthorized && (
            <button
              type="button"
              onClick={() => setShowConfigPanel(!showConfigPanel)}
              className="mt-2 text-[9px] font-black uppercase tracking-wider text-cordel-wood hover:underline text-left cursor-pointer flex items-center gap-1 select-none"
            >
              ⚙️ {showConfigPanel ? t('treasury.kmHideConfigBtn') : t('treasury.btnModifySettings')}
            </button>
          )}
        </div>
      </div>

      {isAuthorized && showConfigPanel && (
        <KilometricConfigPanel
          formEnableCarpool={formEnableCarpool}
          setFormEnableCarpool={setFormEnableCarpool}
          formIndemnite={formIndemnite}
          setFormIndemnite={setFormIndemnite}
          formPointRassemblement={formPointRassemblement}
          setFormPointRassemblement={setFormPointRassemblement}
          formReimbursementRule={formReimbursementRule}
          setFormReimbursementRule={setFormReimbursementRule}
          savingSettings={savingSettings}
          onSave={handleSaveSettings}
          currencySymbol={currencySymbol}
          t={t}
        />
      )}

      {/* Ruban d'onglets */}
      <div className="border-b-2 border-dashed border-cordel-master-dark/20 pb-2 mb-2 select-none">
        <HorizontalRibbonContainer activeTabId={activeTab}>
          {tabItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-tab-id={tab.id}
              data-tab-active={activeTab === tab.id ? 'true' : 'false'}
              onClick={() => {
                setActiveTab(tab.id);
                setExpandedRow(null);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[40px] lg:min-h-0 px-3.5 py-1.5 lg:px-2.5 lg:py-1 text-sm lg:text-xs font-black uppercase tracking-wider lg:tracking-wide rounded-[4px_6px_3px_5px] cursor-pointer transition-all flex items-center justify-center gap-1.5 select-none ${
                activeTab === tab.id
                  ? 'bg-cordel-wood text-cordel-bg-light border-2 border-[var(--theme-border)] shadow-[2px_2px_0px_0px_var(--theme-border)] translate-x-[0.5px] translate-y-[0.5px]'
                  : 'bg-[var(--cordel-bg)] text-[var(--theme-text)] border-2 border-[var(--theme-border)]/30 hover:border-[var(--theme-border)] shadow-[1.5px_1.5px_0px_0px_var(--theme-border)]'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </HorizontalRibbonContainer>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs font-bold uppercase tracking-widest text-cordel-master-dark opacity-65 animate-pulse">
            {t('treasury.kmLoadingCalcs')}
          </span>
        </div>
      ) : (
        <>
          {activeTab === 'summary' && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <CordelCard className="p-4 flex flex-col gap-1 items-center bg-white/50">
                  <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">{t('treasury.kpiEligibleTrips')}</span>
                  <span className="text-xl font-black text-cordel-wood">{totalTripsCount}</span>
                </CordelCard>
                <CordelCard className="p-4 flex flex-col gap-1 items-center bg-white/50">
                  <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">{t('treasury.kpiKilometersTraveled')}</span>
                  <span className="text-xl font-black text-cordel-wood">{totalRefundedKm.toFixed(0)} km</span>
                </CordelCard>
                <CordelCard className="p-4 flex flex-col gap-1 items-center bg-white/50">
                  <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">{t('treasury.totalMileageDue')}</span>
                  <span className="text-xl font-black text-[var(--finance-positive-text)]">{fmtMoney(totalRefundedAmount)}</span>
                </CordelCard>
              </div>

              <CordelCard variant="default" className="p-5 flex flex-col gap-3">
                <div className="flex justify-between items-center border-b border-dashed border-cordel-master-dark/20 pb-2 mb-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood">
                    {t('treasury.totalMileageDue')}
                  </h3>
                  {memberList.length > 0 && (
                    <CordelButton variant="default" onClick={handleExportCSV} className="text-[9px] py-1 px-2.5">
                      📥 {t('treasury.kmExportCsvBtn')}
                    </CordelButton>
                  )}
                </div>

                {memberList.length === 0 ? (
                  <p className="text-xs italic opacity-60 text-center py-4">{t('treasury.noMileageClaimsPeriod')}</p>
                ) : (
                  <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                    {memberList.slice(0, 5).map((m) => (
                      <div key={m.id} className="flex justify-between items-center text-xs border-b border-dashed border-encre-noire/10 pb-1 mb-1 last:border-none last:pb-0 last:mb-0">
                        <span className="font-semibold text-encre-noire">{m.nom}</span>
                        <div className="flex items-center gap-4">
                          <span className="text-[10px] opacity-75 font-medium">{m.totalKm.toFixed(0)} km</span>
                          <span className="font-black text-[var(--finance-positive-text)]">{fmtMoney(m.totalRefund)}</span>
                        </div>
                      </div>
                    ))}
                    {memberList.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('members')}
                        className="text-[10px] font-bold text-center text-cordel-wood hover:underline mt-2 self-center"
                      >
                        {t('treasury.kmViewAllMembers', { count: memberList.length })}
                      </button>
                    )}
                  </div>
                )}
              </CordelCard>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="flex flex-col gap-4">
              <div className="w-full">
                <input
                  type="text"
                  placeholder={t('treasury.kmSearchDriverPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full p-2 text-xs border border-encre-noire/30 rounded focus:border-cordel-wood focus:outline-none bg-white/80"
                />
              </div>

              <CordelCard className="p-0 overflow-hidden">
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-cordel-master-dark text-cordel-bg-light uppercase tracking-wider text-[9px] font-black border-b border-encre-noire">
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3">{t('treasury.kmThDriver')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-center">{t('treasury.kmThTrips')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-center">{t('treasury.kmThTotalDistance')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-right">{t('treasury.kmThReimbursement')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMemberList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center italic opacity-60">{t('treasury.kmNoDriverFound')}</td>
                        </tr>
                      ) : (
                        filteredMemberList.map((m) => {
                          const isExpanded = expandedRow === m.id;
                          return (
                            <React.Fragment key={m.id}>
                              <tr
                                onClick={() => setExpandedRow(isExpanded ? null : m.id)}
                                className={`border-b border-dashed border-encre-noire/15 hover:bg-cordel-hover cursor-pointer transition-colors ${isExpanded ? 'bg-cordel-hover/50' : ''}`}
                              >
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 font-bold text-encre-noire">{m.nom}</td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-center font-semibold">
                                  {m.trips.filter((tr) => tr.isEligible).length}
                                </td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-center font-semibold">{m.totalKm.toFixed(0)} km</td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-right font-black text-[var(--finance-positive-text)]">
                                  {fmtMoney(m.totalRefund)}
                                </td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-center text-[10px] text-cordel-wood font-black">
                                  {isExpanded ? t('treasury.kmDetailsCollapse') : t('treasury.kmDetailsExpand')}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-white/30">
                                  <td colSpan={5} className="py-2 px-3 md:py-3 md:px-6 border-b border-dashed border-encre-noire/25">
                                    <div className="flex flex-col gap-2">
                                      <h4 className="text-[10px] font-black uppercase text-cordel-wood tracking-wide">
                                        {t('treasury.kmMemberTripsTitle', { name: m.nom })}
                                      </h4>
                                      <div className="flex flex-col gap-1.5 border border-dashed border-encre-noire/10 p-2.5 rounded bg-white/40">
                                        {m.trips.map((trip, idx) => (
                                          <div key={idx} className="flex justify-between items-center text-[11px] border-b border-dashed border-encre-noire/5 pb-1 mb-1 last:border-none last:pb-0 last:mb-0">
                                            <div className="flex flex-col">
                                              <span className="font-bold text-encre-noire">{trip.title}</span>
                                              <span className="text-[9px] opacity-60">
                                                {formatSafeDate(trip.date, { day: 'numeric', month: 'short', year: 'numeric' })} • {t('treasury.kmModeLabel')} {trip.type === 'convoi' ? `🚗 ${t('treasury.kmModeConvoi')}` : `🚶 ${t('treasury.kmModeOwnMeans')}`}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <span className="opacity-70 font-semibold">{trip.distance} km</span>
                                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                                                trip.isEligible
                                                  ? 'bg-[var(--finance-positive-bg)] border-[var(--finance-positive-border)] text-[var(--finance-positive-text)]'
                                                  : 'bg-neutral-50 border-neutral-300 text-neutral-600'
                                              }`}>
                                                {trip.isEligible ? fmtMoney(trip.refundAmount) : t('treasury.kmNotEligible')}
                                              </span>
                                              {trip.isEligible && (
                                                <button
                                                  type="button"
                                                  disabled={trip.isPaid || processingTripKey === `${trip.eventId}__${m.id}`}
                                                  onClick={() => handleValidateTripRefund({
                                                    eventId: trip.eventId,
                                                    driverId: m.id,
                                                    driverName: m.nom,
                                                    eventTitle: trip.title,
                                                    distanceKm: trip.distance,
                                                    amountEur: trip.refundAmount
                                                  })}
                                                  className={`text-[8px] font-black uppercase px-2 py-0.5 rounded transition-all cursor-pointer ${
                                                    trip.isPaid
                                                      ? 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)]'
                                                      : 'bg-cordel-wood text-white hover:brightness-110 shadow-[1px_1px_0px_0px_var(--theme-border)]'
                                                  }`}
                                                >
                                                  {trip.isPaid ? t('treasury.kmPaidShort') : (processingTripKey === `${trip.eventId}__${m.id}` ? '...' : t('treasury.btnValidateRefund'))}
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </CordelCard>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="flex flex-col gap-4">
              <CordelCard className="p-0 overflow-hidden">
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-cordel-master-dark text-cordel-bg-light uppercase tracking-wider text-[9px] font-black border-b border-encre-noire">
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3">{t('treasury.thDate')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3">{t('treasury.kmThEventTitle')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-center">{t('treasury.kmThDriversCount')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-right">{t('treasury.kmThTotalRefund')}</th>
                        <th className="py-2 px-1.5 md:py-2.5 md:px-3"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {eventList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center italic opacity-60">{t('treasury.kmNoEventTrips')}</td>
                        </tr>
                      ) : (
                        eventList.map((e) => {
                          const isExpanded = expandedRow === e.id;
                          return (
                            <React.Fragment key={e.id}>
                              <tr
                                onClick={() => setExpandedRow(isExpanded ? null : e.id)}
                                className={`border-b border-dashed border-encre-noire/15 hover:bg-cordel-hover cursor-pointer transition-colors ${isExpanded ? 'bg-cordel-hover/50' : ''}`}
                              >
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 font-semibold">
                                  {formatSafeDate(e.date, { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                </td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 font-bold text-encre-noire">{e.title}</td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-center font-semibold">
                                  {e.drivers.filter((d) => d.isEligible).length} / {e.drivers.length}
                                </td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-right font-black text-[var(--finance-positive-text)]">
                                  {fmtMoney(e.totalRefund)}
                                </td>
                                <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-center text-[10px] text-cordel-wood font-black">
                                  {isExpanded ? t('treasury.kmDetailsCollapse') : t('treasury.kmDetailsExpand')}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-white/30">
                                  <td colSpan={5} className="py-2 px-3 md:py-3 md:px-6 border-b border-dashed border-encre-noire/25">
                                    <div className="flex flex-col gap-2">
                                      <h4 className="text-[10px] font-black uppercase text-cordel-wood tracking-wide">
                                        {t('treasury.kmEventTripsTitle')}
                                      </h4>
                                      <div className="flex flex-col gap-1.5 border border-dashed border-encre-noire/10 p-2.5 rounded bg-white/40">
                                        {e.drivers.map((driver, idx) => (
                                          <div key={idx} className="flex justify-between items-center text-[11px] border-b border-dashed border-encre-noire/5 pb-1 mb-1 last:border-none last:pb-0 last:mb-0">
                                            <div className="flex flex-col">
                                              <span className="font-bold text-encre-noire">{driver.nom}</span>
                                              <span className="text-[9px] opacity-60">
                                                {t('treasury.kmModeLabel')} {driver.type === 'convoi' ? `🚗 ${t('treasury.kmModeConvoi')}` : `🚶 ${t('treasury.kmModeOwnMeans')}`}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                                                driver.isEligible
                                                  ? 'bg-[var(--finance-positive-bg)] border-[var(--finance-positive-border)] text-[var(--finance-positive-text)]'
                                                  : 'bg-neutral-50 border-neutral-300 text-neutral-600'
                                              }`}>
                                                {driver.isEligible ? fmtMoney(driver.refundAmount) : t('treasury.kmNotEligible')}
                                              </span>
                                              {driver.isEligible && (
                                                <button
                                                  type="button"
                                                  disabled={driver.isPaid || processingTripKey === `${e.id}__${driver.id}`}
                                                  onClick={() => handleValidateTripRefund({
                                                    eventId: e.id,
                                                    driverId: driver.id,
                                                    driverName: driver.nom,
                                                    eventTitle: e.title,
                                                    distanceKm: e.distance,
                                                    amountEur: driver.refundAmount
                                                  })}
                                                  className={`text-[8px] font-black uppercase px-2 py-0.5 rounded transition-all cursor-pointer ${
                                                    driver.isPaid
                                                      ? 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)]'
                                                      : 'bg-cordel-wood text-white hover:brightness-110 shadow-[1px_1px_0px_0px_var(--theme-border)]'
                                                  }`}
                                                >
                                                  {driver.isPaid ? t('treasury.kmPaidShort') : (processingTripKey === `${e.id}__${driver.id}` ? '...' : t('treasury.btnValidateRefund'))}
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </CordelCard>
            </div>
          )}
        </>
      )}

      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} floating={true} />
    </div>
  );
}
