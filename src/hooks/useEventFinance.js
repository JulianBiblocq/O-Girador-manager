import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  isInvoiceBillable,
  collectEventKilometricDrivers,
  computeEventExpensesCents,
  toCents,
  fromCents
} from '../utils/treasuryLedgerEngine';
import { resolveCurrencyCode } from '../utils/treasuryMathUtils';
import { useTranslation } from '../components/LanguageContext';

/**
 * Hook réactif gérant les données financières d'un événement.
 * - Récupère les devis et factures liés dans la collection `invoices`.
 * - Récupère les paramètres d'association pour les indemnités kilométriques.
 * - Calcule les frais automatiques de covoiturage (Partie Automatique).
 * - Calcule les frais annexes manuels (Partie Manuelle).
 * - Détermine le total des rentrées, le total des sorties et la marge nette estimée.
 *
 * @param {Object} event - Document événement Firestore
 * @param {string} groupId - Identifiant de l'association / du groupe
 */
export function useEventFinance(event, groupId) {
  const { t } = useTranslation();
  const [invoices, setInvoices] = useState([]);
  const [associationSettings, setAssociationSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  // 1. Écoute des devis et factures rattachés à cet événement (garde auth/démo)
  useEffect(() => {
    if (!groupId || !event?.id || (!auth?.currentUser?.uid && !isDemoMode())) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const invoicesRef = collection(db, 'invoices');
    const q = query(invoicesRef, where('groupId', '==', groupId));

    const unsubscribeInvoices = onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          // Vérification du rattachement par eventId ou gigId (avec support rétrocompatible createdFromGigId)
          const targetGigId = event.gigId || event.createdFromGigId;
          if (
            data.eventId === event.id ||
            (targetGigId && data.gigId === targetGigId) ||
            (event.devisId && docSnap.id === event.devisId) ||
            (event.factureId && docSnap.id === event.factureId) ||
            (event.invoiceId && docSnap.id === event.invoiceId)
          ) {
            list.push({ id: docSnap.id, ...data });
          }
        });
        setInvoices(list);
        setLoading(false);
      },
      (err) => {
        console.error('useEventFinance - Erreur chargement factures :', err);
        setLoading(false);
      }
    );

    // 2. Écoute des paramètres d'indemnités kilométriques de l'association
    const assocRef = doc(db, 'associations', groupId);
    const unsubscribeAssoc = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        setAssociationSettings(docSnap.data());
      }
    }, (err) => {
      console.warn('useEventFinance - Erreur chargement paramètres association :', err);
    });

    return () => {
      unsubscribeInvoices();
      unsubscribeAssoc();
    };
  }, [groupId, event?.id, event?.gigId, event?.createdFromGigId, event?.devisId, event?.factureId, event?.invoiceId]);

  // 3. Détermination du document lié comptabilisable (exclusion stricte des brouillons, priorité Facture > Devis)
  const linkedInvoice = useMemo(() => {
    const billable = invoices.filter((i) => isInvoiceBillable(i));
    if (billable.length === 0) return null;

    const factures = billable.filter((i) => i.type === 'facture');
    return factures.length > 0 ? factures[0] : billable[0];
  }, [invoices]);

  // 4. Calcul du Total des Rentrées (Devis/Facture ou Legacy Archive)
  const { totalRecettes, isLegacyRevenue, documentStatusLabel } = useMemo(() => {
    if (linkedInvoice) {
      const amount =
        parseFloat(linkedInvoice.montantTTC) ||
        parseFloat(linkedInvoice.totalTTC) ||
        parseFloat(linkedInvoice.montantHT) ||
        parseFloat(linkedInvoice.montant) ||
        0;

      const typeLabel = linkedInvoice.type === 'facture'
        ? t('eventAgendaExtraUi.financeTypeInvoice')
        : t('eventAgendaExtraUi.financeTypeQuote');
      const refStr = linkedInvoice.numero ? `#${linkedInvoice.numero}` : '';
      const statusStr = linkedInvoice.statut ? ` - ${linkedInvoice.statut}` : '';

      return {
        totalRecettes: amount,
        isLegacyRevenue: false,
        documentStatusLabel: `${typeLabel} ${refStr}${statusStr}`
      };
    }

    // Rétrocompatibilité (Legacy) si aucun document lié mais ancien montantRecette > 0
    const legacyRecette = parseFloat(event?.montantRecette) || 0;
    if (legacyRecette > 0) {
      return {
        totalRecettes: legacyRecette,
        isLegacyRevenue: true,
        documentStatusLabel: t('eventAgendaExtraUi.financeLegacyArchivedRevenue')
      };
    }

    return {
      totalRecettes: 0,
      isLegacyRevenue: false,
      documentStatusLabel: t('eventAgendaExtraUi.financeNoDocumentLinked')
    };
  }, [linkedInvoice, event?.montantRecette, t]);

  // 5. Calcul unifié : Frais kilométriques de covoiturage (moteur partagé en centimes entiers)
  const covoiturageAmount = useMemo(() => {
    const drivers = collectEventKilometricDrivers(event, associationSettings);
    const totalCents = drivers.reduce((sum, d) => sum + (d.isEligible ? d.refundCents : 0), 0);
    return fromCents(totalCents);
  }, [event, associationSettings]);

  // 6. Calcul unifié : Frais annexes (budgetDepenses prioritaire, repli montantDepense)
  const manualDepensesAmount = useMemo(() => fromCents(computeEventExpensesCents(event)), [event]);

  // 7. Total des sorties & Marge nette en centimes entiers
  const totalDepenses = fromCents(toCents(covoiturageAmount) + toCents(manualDepensesAmount));
  const soldeNet = fromCents(toCents(totalRecettes) - toCents(totalDepenses));

  return {
    linkedInvoice,
    hasLinkedInvoice: !!linkedInvoice,
    totalRecettes,
    isLegacyRevenue,
    documentStatusLabel,
    covoiturageAmount,
    manualDepensesAmount,
    totalDepenses,
    soldeNet,
    currency: resolveCurrencyCode(associationSettings),
    loading
  };
}
