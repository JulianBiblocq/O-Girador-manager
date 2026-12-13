import React, { useState } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import useManageEventLogistics from '../../hooks/useManageEventLogistics';

/**
 * Composant Modulaire : EventWardrobeSummaryCard
 * Tableau de bord et cockpit post-événement pour le pilotage et la réconciliation du vestiaire.
 * Affiche le bilan des déclarations de tenues (bac asso, lavage domicile, retouches),
 * permet la relance push individuelle avec mémoire anti-spam,
 * et l'action groupée de bascule des pièces du bac en « Au sale » dans l'inventaire réel.
 *
 * @param {Object} props.event - Document de l'événement
 * @param {Object} props.user - Utilisateur connecté
 * @param {Object} props.profileData - Profil de l'utilisateur connecté
 * @param {boolean} props.isAuthorized - Habilitation gestion/mestre/costumerie (référent Costumerie ou Logistique inclus)
 */
export default function EventWardrobeSummaryCard({
  event,
  user: _user,
  profileData,
  isAuthorized
}) {
  const { t, locale } = useTranslation();
  const [sendingReminderUserId, setSendingReminderUserId] = useState(null);
  const [remindedUserIds, setRemindedUserIds] = useState([]);
  const [feedbackMessage, setFeedbackMessage] = useState(null);
  const { pendingAction, runLogisticsAction } = useManageEventLogistics({
    eventId: event?.id, groupId: event?.groupId || profileData?.groupId
  });
  const batchUpdating = pendingAction === 'process_wardrobe_return';

  if (!event || !isAuthorized) return null;

  const inscriptions = Array.isArray(event.inscriptions) ? event.inscriptions : [];
  const presentInscriptions = inscriptions.filter((ins) => ins.status === 'present');

  // Si aucun participant présent, on ne bloque pas mais on l'indique
  const totalPresents = presentInscriptions.length;

  // Calcul des compteurs par statut de tenue
  const renduInscriptions = presentInscriptions.filter((ins) => ins.costumeStatus === 'rendu');
  const lavageInscriptions = presentInscriptions.filter((ins) => ins.costumeStatus === 'lavage');
  const retoucheInscriptions = presentInscriptions.filter((ins) => ins.costumeStatus === 'retouche');
  const pendingInscriptions = presentInscriptions.filter(
    (ins) => !ins.costumeStatus && !ins.costumeDeclaration
  );

  const totalDeclared = totalPresents - pendingInscriptions.length;
  const declarationRate = totalPresents > 0 ? Math.round((totalDeclared / totalPresents) * 100) : 0;

  // Date du jour pour le verrouillage anti-spam (fuseau Europe/Paris ou local)
  const todayDateStr = new Date().toISOString().split('T')[0];

  /**
   * Vérifie si un membre a déjà été relancé aujourd'hui ou il y a moins de 24h
   */
  const isMemberRemindedToday = (ins) => {
    if (!ins) return false;
    if (ins.userId && remindedUserIds.includes(ins.userId)) return true;
    if (!ins.lastCostumeReminderSentAt) return false;
    if (ins.lastCostumeReminderSentAt.startsWith(todayDateStr)) return true;
    const diffHours = (Date.now() - new Date(ins.lastCostumeReminderSentAt).getTime()) / (1000 * 3600);
    return diffHours < 24;
  };

  /**
   * Envoi d'une relance Push individuelle vers un membre n'ayant pas encore déclaré.
   * Le dépôt dans la file push et l'horodatage anti-spam de l'inscription sont écrits côté serveur
   * par la callable `manageEventLogistics` (l'inscription n'est pas modifiable par un référent non admin).
   */
  const handleSendSingleReminder = async (targetIns) => {
    if (!targetIns.userId || sendingReminderUserId) return;
    setSendingReminderUserId(targetIns.userId);
    setFeedbackMessage(null);
    const result = await runLogisticsAction('send_wardrobe_reminder', { targetUserId: targetIns.userId });
    if (result.ok) {
      setRemindedUserIds((prev) => [...prev, targetIns.userId]);
      setFeedbackMessage({
        type: 'success',
        text: t('eventDetailsUi.wardrobeReminderSuccess', { name: targetIns.userName || t('eventDetailsUi.thisMemberFallback') })
      });
    } else {
      setFeedbackMessage({
        type: 'error',
        text: result.message || t('eventDetailsUi.wardrobeReminderError')
      });
    }
    setSendingReminderUserId(null);
  };

  /**
   * Action groupée : bascule les tenues du bac asso en « Au sale / À laver ».
   * L'écriture atomique (événement + pièces du stock du même groupe) est réalisée côté serveur
   * par la callable `manageEventLogistics`, qui refuse tout double traitement.
   */
  const handleBatchMarkAsLaundry = async () => {
    if (!isAuthorized || batchUpdating || renduInscriptions.length === 0) return;
    setFeedbackMessage(null);
    const result = await runLogisticsAction('process_wardrobe_return');
    if (result.ok) {
      setFeedbackMessage({
        type: 'success',
        text: t('eventDetailsUi.wardrobeBatchLaundrySuccess', { count: renduInscriptions.length })
      });
      return;
    }
    setFeedbackMessage({
      type: 'error',
      text: result.message || t('eventDetailsUi.wardrobeBatchLaundryError')
    });
  };

  const isBacAlreadyProcessed = Boolean(event.costumesBacTraites);

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5 select-none">
      {/* En-tête Bilan Vestiaire */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-dashed border-cordel-master-dark/25 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🎭</span>
            <h4 className="text-xs font-heading font-black tracking-wider text-cordel-wood uppercase">
              {t('costumerie.bilanDuVestiairePostPrestation')}
            </h4>
          </div>
          <p className="text-[10px] text-cordel-master-dark font-medium mt-0.5">
            {t('costumerie.reconciliationDesTenuesDeScene')}
          </p>
        </div>

        {/* Jauge globale de conformité */}
        <div className="flex items-center gap-2 shrink-0 bg-cordel-bg-light/90 px-3 py-1.5 rounded border border-cordel-master-dark/20">
          <span className="text-[10px] font-black uppercase text-cordel-master-dark">
            {t('costumerie.declarations')}
          </span>
          <span className="text-xs font-black text-cordel-wood">
            {totalDeclared} / {totalPresents}
          </span>
          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
            declarationRate === 100 
              ? 'bg-emerald-100 text-emerald-900 border border-emerald-400' 
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}>
            {declarationRate}%
          </span>
        </div>
      </div>

      {/* Message de notification / feedback */}
      {feedbackMessage && (
        <div className={`mt-3 p-2 rounded text-[11px] font-bold border ${
          feedbackMessage.type === 'success'
            ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
            : 'bg-red-50 text-red-900 border-red-400'
        }`}>
          {feedbackMessage.type === 'success' ? '✅' : '⚠️'} {feedbackMessage.text}
        </div>
      )}

      {/* Grille des 3 statuts de retour */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 my-3.5">
        {/* Statut 1 : Au bac asso */}
        <div className="p-3 rounded-[6px_10px_8px_12px] bg-emerald-50/80 border-2 border-[#2d6a4f] flex flex-col shadow-[1.5px_1.5px_0px_0px_#2d6a4f]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[var(--color-cordel-vert)] flex items-center gap-1.5 uppercase">
              <span>📦</span> {t('costumerie.auBacAsso')}
            </span>
            <span className="text-base font-black text-[var(--color-cordel-vert)]">
              {renduInscriptions.length}
            </span>
          </div>
          <p className="text-[9.5px] text-cordel-master-dark/80 font-semibold mt-1">
            {t('costumerie.deposeesAuLocalDansLa')}
          </p>
        </div>

        {/* Statut 2 : En lavage maison */}
        <div className="p-3 rounded-[6px_10px_8px_12px] bg-amber-50/80 border-2 border-[#c05621] flex flex-col shadow-[1.5px_1.5px_0px_0px_#c05621]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[var(--color-cordel-ocre)] flex items-center gap-1.5 uppercase">
              <span>🧺</span> {t('costumerie.lavageMaison')}
            </span>
            <span className="text-base font-black text-[var(--color-cordel-ocre)]">
              {lavageInscriptions.length}
            </span>
          </div>
          <p className="text-[9.5px] text-cordel-master-dark/80 font-semibold mt-1">
            {t('costumerie.emporteesParLesMembresPour')}
          </p>
        </div>

        {/* Statut 3 : Retouche nécessaire */}
        <div className="p-3 rounded-[6px_10px_8px_12px] bg-red-50/80 border-2 border-[var(--theme-primary)] flex flex-col shadow-[1.5px_1.5px_0px_0px_#8b2a1a]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[var(--theme-primary)] flex items-center gap-1.5 uppercase">
              <span>🧵</span> {t('costumerie.aRetoucher')}
            </span>
            <span className="text-base font-black text-[var(--theme-primary)]">
              {retoucheInscriptions.length}
            </span>
          </div>
          <p className="text-[9.5px] text-cordel-master-dark/80 font-semibold mt-1">
            {t('costumerie.signaleesAvecUneReparationOu')}
          </p>
        </div>
      </div>

      {/* Signalements particuliers (Retouches & Détériorations) */}
      {retoucheInscriptions.length > 0 && (
        <div className="mb-4 p-3 bg-red-50/90 border border-dashed border-[var(--theme-primary)]/40 rounded-[6px_10px_8px_12px]">
          <h5 className="text-[10px] font-black uppercase text-[var(--theme-primary)] flex items-center gap-1.5 tracking-wider mb-2">
            <span>⚠️</span> {t('costumerie.signalementsPourLAtelierCouture')}{retoucheInscriptions.length}) :
          </h5>
          <div className="space-y-1.5">
            {retoucheInscriptions.map((ins, idx) => (
              <div 
                key={ins.userId || idx} 
                className="text-xs font-medium text-encre-noire bg-white/80 p-2 rounded border border-red-200"
              >
                <strong className="text-cordel-wood font-black">
                  {ins.userName || t('eventDetailsUi.memberFallback')} :
                </strong>{' '}
                <span className="italic font-semibold text-neutral-800">
                  "{ins.costumeRetoucheNote || t('eventDetailsUi.wardrobeRetouchNoDetail')}"
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Membres n'ayant pas encore déclaré */}
      <div className="mb-4 border-t border-dashed border-cordel-master-dark/20 pt-3">
        <div className="flex items-center justify-between mb-2">
          <h5 className="text-[10.5px] font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>⏳</span> {t('costumerie.membresEnAttenteDeDeclaration')}{pendingInscriptions.length}) :
          </h5>
          {pendingInscriptions.length === 0 && (
            <span className="text-[9.5px] font-black uppercase text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
              {t('costumerie.toutesLesDeclarationsOntEte')}
            </span>
          )}
        </div>

        {pendingInscriptions.length > 0 && (
          <div className="flex flex-col divide-y divide-cordel-master-dark/15 border border-dashed border-cordel-master-dark/25 rounded-[6px_10px_8px_12px] bg-white/60 overflow-hidden">
            {pendingInscriptions.map((ins) => {
              const isSending = sendingReminderUserId === ins.userId;
              const alreadySentToday = isMemberRemindedToday(ins);

              return (
                <div 
                  key={ins.userId} 
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-2.5 px-3 gap-2 hover:bg-amber-50/40 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">👤</span>
                    <span className="text-xs font-bold text-encre-noire">
                      {ins.userName || t('eventDetailsUi.wardrobeParticipantFallback')}
                    </span>
                    {(ins.instrumentChoisi || ins.instrument) && (
                      <span className="text-[9px] font-extrabold uppercase bg-cordel-bg-light text-cordel-master-dark px-1.5 py-0.2 rounded border border-cordel-master-dark/20">
                        {ins.instrumentChoisi || ins.instrument}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {alreadySentToday ? (
                      <span className="text-[9.5px] font-black text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-2.5 py-1 rounded">
                        {t('costumerie.dejaRelanceAujourdHui')}
                      </span>
                    ) : (
                      <CordelButton
                        type="button"
                        variant="ocre"
                        disabled={isSending || batchUpdating}
                        onClick={() => handleSendSingleReminder(ins)}
                        className="text-[9.5px] py-1 px-2.5 font-black uppercase tracking-wider flex items-center gap-1 shadow-xs"
                      >
                        {isSending ? t('agendaUi.lateRegSending') : `🔔 ${t('eventDetailsUi.wardrobePushReminderBtn')}`}
                      </CordelButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Action groupée sur les tenues du bac */}
      {renduInscriptions.length > 0 && (
        <div className="pt-3 border-t-2 border-dashed border-cordel-master-dark/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-cordel-bg-light/50 p-3 rounded-[6px_10px_8px_12px]">
          <div>
            <span className="text-xs font-black text-encre-noire flex items-center gap-1.5">
              <span>🧺</span> {t('costumerie.actionGroupeeDeGestionDu')}
            </span>
            <p className="text-[10px] text-cordel-master-dark font-medium mt-0.5">
              {t('costumerie.basculeSimultanementLes')} {renduInscriptions.length} {t('costumerie.tenuesDeposeesAuBacEn')}
            </p>
          </div>

          <div className="shrink-0">
            {isBacAlreadyProcessed ? (
              <span className="text-[10.5px] font-black uppercase text-emerald-900 bg-emerald-100 border border-emerald-400 px-3 py-1.5 rounded flex items-center gap-1.5">
                {t('costumerie.bacTraite')}{event.costumesBacDate ? new Date(event.costumesBacDate).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR') : t('eventDetailsUi.wardrobeDirtyStatus')})
              </span>
            ) : (
              <CordelButton
                type="button"
                variant="vert"
                useExtremeBorder={true}
                disabled={batchUpdating}
                onClick={handleBatchMarkAsLaundry}
                className="text-xs py-2 px-3.5 font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm"
              >
                {batchUpdating ? t('eventDetailsUi.wardrobeProcessingBtn') : `🧺 ${t('eventDetailsUi.wardrobeMarkLaundryBtn', { count: renduInscriptions.length })}`}
              </CordelButton>
            )}
          </div>
        </div>
      )}
    </CordelCard>
  );
}
