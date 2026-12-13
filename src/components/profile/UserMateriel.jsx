import React, { useState, useEffect } from 'react';
import { useUserProfile } from '../../hooks/useUserProfile';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import useHardwareBack from '../../hooks/useHardwareBack';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { notifyMembersByTag } from '../../utils/inAppNotificationService';
import UserMaterielAccordionCards from './UserMaterielAccordionCards';
import UserMaterielMovementModal from './UserMaterielMovementModal';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { isBlockedByOnboardingSas } from '../../utils/lot6PoleAccessUtils';
import { declareMemberInstrumentMovement, reportMemberMaterialDamage } from '../../services/logisticsLutherieService';

/**
 * Composant UserMateriel : affiche les instruments personnels, empruntés
 * et assignés au local de l'adhérent, avec déclarations de mouvement et d'avarie.
 */
export default function UserMateriel({ user, profileData }) {
  const { t } = useTranslation();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { myInstruments, loadingInst } = useUserProfile(user, profileData, t);

  const personal = myInstruments.filter(inst => inst.proprietaire === user?.uid);
  const borrowed = myInstruments.filter(inst => 
    (inst.status === 'Emprunté' && inst.borrowedBy === user?.uid) ||
    (inst.proprietaire === 'Association' && inst.localisationPhysique === user?.uid)
  );
  const localAssigned = myInstruments.filter(inst => 
    inst.localisationPhysique === 'Local' && 
    Array.isArray(inst.assignations) && 
    inst.assignations.includes(user?.uid)
  );

  const [movementModalInst, setMovementModalInst] = useState(null);
  const [movementType, setMovementType] = useState('return_to_local');
  const [movementToUser, setMovementToUser] = useState('');
  const [movementNote, setMovementNote] = useState('');
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [submittingMovement, setSubmittingMovement] = useState(false);

  // Nouvel état pour le détail des pièces et le signalement
  const [allInventoryParts, setAllInventoryParts] = useState([]);
  const [instrumentModels, setInstrumentModels] = useState([]);
  const [reportInstrumentModal, setReportInstrumentModal] = useState(null);
  const [reportTargetPartId, setReportTargetPartId] = useState('ALL');
  const [reportDescription, setReportDescription] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useHardwareBack(!!movementModalInst, () => setMovementModalInst(null));
  useHardwareBack(!!reportInstrumentModal, () => setReportInstrumentModal(null));

  const effectiveGroupId = String(profileData?.groupId || '').trim();
  const isSasBlocked = isBlockedByOnboardingSas(profileData);
  const canListen = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();

  // Fetch all inventory parts once (collection canonique `inventory_parts`)
  useEffect(() => {
    if (effectiveGroupId && canListen) {
      const fetchParts = async () => {
        try {
          const [snapParts, snapModels] = await Promise.all([
            getDocs(query(collection(db, 'inventory_parts'), where('groupId', '==', effectiveGroupId))),
            getDocs(query(collection(db, 'instrument_models'), where('groupId', '==', effectiveGroupId)))
          ]);
          setAllInventoryParts(snapParts.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
          setInstrumentModels(snapModels.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        } catch (err) {
          console.error("UserMateriel - Erreur fetch parts :", err);
        }
      };
      fetchParts();
    }
  }, [effectiveGroupId, canListen]);

  useEffect(() => {
    if (movementModalInst && usersList.length === 0 && effectiveGroupId && canListen) {
      const fetchUsers = async () => {
        setLoadingUsers(true);
        try {
          const q = query(collection(db, 'users'), where('groupId', '==', effectiveGroupId));
          const snapshot = await getDocs(q);
          const users = [];
          snapshot.forEach(docSnap => {
            const data = docSnap.data();
            if (docSnap.id !== user.uid) { // exclude self
              users.push({ id: docSnap.id, nom: data.nom, prenom: data.prenom });
            }
          });
          users.sort((a, b) => (a.prenom || '').localeCompare(b.prenom || ''));
          setUsersList(users);
        } catch (err) {
          console.error("UserMateriel - Erreur fetch users :", err);
        } finally {
          setLoadingUsers(false);
        }
      };
      fetchUsers();
    }
  }, [movementModalInst, effectiveGroupId, usersList.length, user?.uid, canListen]);

  const handleSubmitMovement = async (e) => {
    e.preventDefault();
    if (!movementModalInst || !effectiveGroupId || isSasBlocked) return;
    if (movementType === 'transfer' && !movementToUser) {
      showToast(t('logistics.pleaseSelectMemberForTransfer'), 'error');
      return;
    }

    setSubmittingMovement(true);
    try {
      await declareMemberInstrumentMovement({
        groupId: effectiveGroupId,
        instrumentId: movementModalInst.id,
        movementType,
        toUserId: movementType === 'transfer' ? movementToUser : null,
        note: movementNote.trim()
      });

      // Notification interne pour le pôle Logistique & Matériel
      try {
        const userName = `${profileData?.prenom || user?.prenom || ''} ${profileData?.nom || user?.nom || ''}`.trim() || t('materielUi.aMember');
        const nomInstrument = movementModalInst?.nom || t('materielUi.anInstrument');
        notifyMembersByTag({
          groupId: effectiveGroupId,
          tags: ['Logistique', 'logistique', 'Matériel', 'materiel'],
          title: t('materielUi.notifMovementTitle'),
          message: t('materielUi.notifMovementBody', { member: userName, instrument: nomInstrument }),
          targetUrl: '/app/logistics?tab=inventaire',
          icon: '📦'
        }).catch((err) => console.warn('UserMateriel - Notification mouvement ignorée :', err));
      } catch (notifErr) {
        console.warn('UserMateriel - Erreur notification mouvement :', notifErr);
      }

      setMovementModalInst(null);
      setMovementType('return_to_local');
      setMovementToUser('');
      setMovementNote('');
      showToast(t('materielUi.toastMovementSent'), 'success');
    } catch (err) {
      console.error('UserMateriel - Erreur lors de la déclaration :', err);
      showToast(t('logistics.errorSendingDeclaration'), 'error');
    } finally {
      setSubmittingMovement(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportInstrumentModal || !effectiveGroupId || isSasBlocked) return;
    
    setSubmittingReport(true);
    try {
      const inst = reportInstrumentModal;
      let partName = t('materielUi.wholeInstrument');
      let matchedPartId = null;

      if (reportTargetPartId !== 'ALL') {
        const isInventoryPart = allInventoryParts.find((p) => p.id === reportTargetPartId);
        if (isInventoryPart) {
          partName = t('materielUi.partQuoted', { name: isInventoryPart.nom });
          matchedPartId = isInventoryPart.id;
        } else {
          const model = instrumentModels.find((m) => m.id === inst.modelId);
          const modelPart = model?.parts?.find((p) => p.id === reportTargetPartId);
          if (modelPart) partName = t('materielUi.modelPartQuoted', { name: modelPart.nom });
        }
      }

      await reportMemberMaterialDamage({
        groupId: effectiveGroupId,
        targetType: matchedPartId ? 'part' : 'instrument',
        instrumentId: inst.id,
        partId: matchedPartId,
        partLabel: partName,
        description: reportDescription,
        enqueueNotification: true
      });

      // Notification interne pour le pôle Logistique, Matériel et Lutherie
      try {
        const userName = `${profileData?.prenom || user?.prenom || ''} ${profileData?.nom || user?.nom || ''}`.trim() || t('materielUi.aMember');
        const nomInstrument = inst?.nom || t('materielUi.anInstrument');
        notifyMembersByTag({
          groupId: effectiveGroupId,
          tags: ['Logistique', 'logistique', 'Matériel', 'materiel', 'Lutherie'],
          title: t('materielUi.notifBreakageTitle'),
          message: t('materielUi.notifBreakageBody', { member: userName, instrument: nomInstrument }),
          targetUrl: '/app/logistics?tab=inventaire',
          icon: '⚠️'
        }).catch((err) => console.warn('UserMateriel - Notification casse ignorée :', err));
      } catch (notifErr) {
        console.warn('UserMateriel - Erreur notification casse :', notifErr);
      }

      setReportInstrumentModal(null);
      setReportDescription('');
      setReportTargetPartId('ALL');
      showToast(t('materielUi.toastBreakageSent'), 'success');
    } catch (err) {
      console.error('Erreur lors du signalement :', err);
      showToast(t('logistics.errorReportingBreakage'), 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 text-left w-full max-w-none select-none">
      {/* Notice d'introduction (sans bouton Retour redondant) */}
      <p className="text-xs text-cordel-master-dark opacity-75 text-left leading-relaxed">
        {t('logistics.myInstrumentsNotice')}
      </p>

      {/* Contenu en 3 accordéons pliables (repliés par défaut si compteur à 0) */}
      {loadingInst ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">{t('logistics.loadingYourMaterial')}</span>
        </div>
      ) : (
        <UserMaterielAccordionCards
          personal={personal}
          borrowed={borrowed}
          localAssigned={localAssigned}
          allInventoryParts={allInventoryParts}
          onOpenReportModal={(inst) => {
            setReportInstrumentModal(inst);
            setReportTargetPartId('ALL');
            setReportDescription('');
          }}
          onOpenMovementModal={(inst) => setMovementModalInst(inst)}
          t={t}
        />
      )}

      {/* Modale de déclaration de mouvement */}
      <UserMaterielMovementModal
        instrument={movementModalInst}
        movementType={movementType}
        setMovementType={setMovementType}
        movementToUser={movementToUser}
        setMovementToUser={setMovementToUser}
        movementNote={movementNote}
        setMovementNote={setMovementNote}
        usersList={usersList}
        loadingUsers={loadingUsers}
        submitting={submittingMovement}
        onSubmit={handleSubmitMovement}
        onClose={() => setMovementModalInst(null)}
        t={t}
      />

      {/* Modale de signalement d'avarie */}
      {reportInstrumentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <CordelCard variant="default" className="w-full max-w-sm p-5 flex flex-col gap-4 relative bg-cordel-bg shadow-2xl">
            <button 
              type="button" 
              aria-label={t('common.close')}
              onClick={() => {
                setReportInstrumentModal(null);
                setReportTargetPartId('ALL');
                setReportDescription('');
              }}
              className="absolute top-3 right-3 p-1.5 border border-encre-noire bg-cordel-bg hover:bg-neutral-200 text-encre-noire rounded-md shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center justify-center"
            >
              <XiloClose size={10} />
            </button>
            
            <h3 className="text-sm font-extrabold text-cordel-wood uppercase tracking-wider pr-8 leading-tight">
              {t('logistics.reportBreakageTitle')}
            </h3>
            
            <p className="text-xs text-cordel-master-dark opacity-90">
              {t('logistics.onInstrumentNotice')} <strong>{reportInstrumentModal.nom}</strong>.
            </p>

            <form onSubmit={handleSubmitReport} className="flex flex-col gap-4 mt-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-encre-noire">{t('logistics.whatDoYouWantToReport')}</label>
                <select 
                  value={reportTargetPartId}
                  onChange={(e) => setReportTargetPartId(e.target.value)}
                  className="theme-input text-xs font-bold py-1.5"
                  disabled={submittingReport}
                >
                  <option value="ALL">{t('logistics.wholeInstrumentOrUnsure')}</option>
                  {/* Optionnel: Pièces réelles si l'instrument a une nomenclature */}
                  {(reportInstrumentModal.nomenclature || []).map(partId => {
                    const p = allInventoryParts.find(x => x.id === partId);
                    return p ? <option key={p.id} value={p.id}>{p.nom} {t('logistics.inStockParentheses')}</option> : null;
                  })}
                  {/* Optionnel: Pièces théoriques si modèle mais pas de nomenclature physique */}
                  {(!reportInstrumentModal.nomenclature || reportInstrumentModal.nomenclature.length === 0) && reportInstrumentModal.modelId && (() => {
                    const model = instrumentModels.find(m => m.id === reportInstrumentModal.modelId);
                    return (model?.parts || []).map(p => (
                      <option key={p.id} value={p.id}>{p.nom} {t('logistics.modelParentheses')}</option>
                    ));
                  })()}
                </select>
              </div>

              {(() => {
                if (reportTargetPartId !== 'ALL') {
                  const isInvPart = allInventoryParts.find(p => p.id === reportTargetPartId);
                  const typePiece = isInvPart ? isInvPart.typePiece : (() => {
                    const model = instrumentModels.find(m => m.id === reportInstrumentModal.modelId);
                    const mp = model?.parts?.find(p => p.id === reportTargetPartId);
                    return mp?.typePiece;
                  })();
                  
                  if (typePiece) {
                    const compatibleParts = allInventoryParts.filter(p => p.status === 'En stock' && p.typePiece === typePiece);
                    if (compatibleParts.length > 0) {
                      return (
                        <div className="bg-[var(--color-cordel-vert)]/10 border border-[#2d6a4f]/30 p-2 rounded text-[10px] text-[var(--color-cordel-vert)]">
                          <span className="font-black">{t('logistics.goodNewsBadge')}</span> {t('logistics.workshopHasPartsPrefix')} {compatibleParts.length} {t('logistics.partsOfTypeMiddle')}{typePiece}{t('logistics.partsInStockForReplacementSuffix')}
                        </div>
                      );
                    } else {
                      return (
                        <div className="bg-[var(--theme-primary)]/10 border border-[var(--theme-primary)]/30 p-2 rounded text-[10px] text-[var(--theme-primary)]">
                          <span className="font-black">{t('logistics.informationBadge')}</span> {t('logistics.workshopHasNoPartsPrefix')}{typePiece}{t('logistics.logisticsOfficerWillBeNotifiedSuffix')}
                        </div>
                      );
                    }
                  }
                }
                return null;
              })()}

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-encre-noire">{t('logistics.problemDescriptionField')}</label>
                <textarea
                  value={reportDescription}
                  onChange={e => setReportDescription(e.target.value)}
                  className="theme-input text-xs py-2 min-h-[80px]"
                  placeholder={t('logistics.explainProblemPlaceholder')}
                  required
                />
              </div>

              <CordelButton 
                type="submit" 
                variant="vert" 
                useExtremeBorder={true}
                disabled={submittingReport || !reportDescription.trim()}
                className="w-full text-xs font-bold"
              >
                {submittingReport ? t('materielUi.sending') : t('materielUi.btnSendReport')}
              </CordelButton>
            </form>
          </CordelCard>
        </div>
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
