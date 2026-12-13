import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import EmptyState from './EmptyState';
import { XiloBox } from './XiloIcons';
import { useTerminologie } from '../hooks/useTerminologie';
import { useTranslation } from './LanguageContext';
import { useAssociationCurrency } from '../hooks/useAssociationCurrency';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import MemberOrdersPaymentAlert from './orders/MemberOrdersPaymentAlert';
import WidgetUserOrderRequestsList from './orders/WidgetUserOrderRequestsList';
import CampaignOrderForm from './orders/CampaignOrderForm';
import WidgetGroupOrders from './WidgetGroupOrders';
import { isBlockedByOnboardingSas } from '../utils/lot6PoleAccessUtils';
import {
  FREE_REQUEST_VALUE,
  resolveOrderArticleLabel,
  buildOrderRequestPayload
} from './orders/orderRequestUtils';

/**
 * Widget « Commande Groupée » du tableau de bord adhérent.
 */
export default function WidgetCommandes({ groupId, user, profileData }) {
  const { t } = useTranslation();
  const { tRole } = useTerminologie();
  const { currency } = useAssociationCurrency(groupId);
  const { toast, showToast, clearToast } = useAgendaToast();

  const getArticleLabel = useCallback((articleKey) => resolveOrderArticleLabel(articleKey, t), [t]);
  const canListen = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();
  const isSasBlocked = isBlockedByOnboardingSas(profileData);

  const [openCampaign, setOpenCampaign] = useState(null);
  const [userRequests, setUserRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const catalog = useMemo(() => openCampaign?.articles || [], [openCampaign?.articles]);
  const [suggestion, setSuggestion] = useState('');
  const [article, setArticle] = useState('');
  const [selectedTaille, setSelectedTaille] = useState('');
  const [quantite, setQuantite] = useState(1);
  const [notes, setNotes] = useState('');
  const [isPersonalOrder, setIsPersonalOrder] = useState(false);

  // Initialiser l'article sélectionné au chargement du catalogue
  useEffect(() => {
    if (article === FREE_REQUEST_VALUE) return;
    if (catalog.length > 0 && !catalog.some((c) => c.nom === article)) {
      setArticle(catalog[0].nom);
    } else if (catalog.length === 0 && !article) {
      setArticle(FREE_REQUEST_VALUE);
    }
  }, [catalog, article]);

  // Réinitialiser la taille sélectionnée au changement d'article
  useEffect(() => {
    const artObj = catalog.find((item) => item.nom === article);
    setSelectedTaille(artObj?.tailles?.length > 0 ? artObj.tailles[0] : '');
  }, [article, catalog]);

  // Synchronisation des campagnes ouvertes
  useEffect(() => {
    if (!groupId || !canListen) {
      setOpenCampaign(null);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const q = query(collection(db, 'campaigns'), where('groupId', '==', groupId), where('status', '==', 'open'));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      if (!querySnapshot.empty) {
        const list = querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        list.sort((a, b) => new Date(b.dateCreation) - new Date(a.dateCreation));
        setOpenCampaign(list[0]);
      } else {
        setOpenCampaign(null);
      }
      setLoading(false);
    }, (error) => {
      console.error('WidgetCommandes - Erreur onSnapshot campaigns :', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  // Synchronisation des commandes de l'utilisateur pour la campagne ouverte
  useEffect(() => {
    if (!openCampaign || !user?.uid || !canListen) {
      setUserRequests([]);
      return undefined;
    }

    const q = query(
      collection(db, 'campaignRequests'),
      where('campaignId', '==', openCampaign.id),
      where('userId', '==', user.uid)
    );
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      setUserRequests(querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    }, (error) => {
      console.error('WidgetCommandes - Erreur onSnapshot requests :', error);
    });

    return () => unsubscribe();
  }, [openCampaign, user?.uid, canListen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!openCampaign || !user?.uid || !article || isSasBlocked) return;

    setSaving(true);
    try {
      const payload = buildOrderRequestPayload({
        openCampaign,
        groupId,
        user,
        profileData,
        catalog,
        article,
        selectedTaille,
        quantite,
        notes,
        suggestion,
        isPersonalOrder,
        t,
        tRole
      });
      await addDoc(collection(db, 'campaignRequests'), payload);
      setQuantite(1);
      setNotes('');
      setSuggestion('');
      setIsPersonalOrder(false);
    } catch (err) {
      console.error("WidgetCommandes - Erreur d'ajout :", err);
      showToast(t('ordersUi.errorSaveRequest'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = async (requestId) => {
    if (isSasBlocked) return;
    try {
      await deleteDoc(doc(db, 'campaignRequests', requestId));
    } catch (err) {
      console.error('WidgetCommandes - Erreur de suppression :', err);
      showToast(t('ordersUi.errorDeleteRequest'), 'error');
    }
  };

  const isAdmin = profileData?.role === 'mestre' || profileData?.role === 'super-admin' || profileData?.isSystemAdmin === true;

  if (!loading && !isAdmin && !openCampaign) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 text-left select-none">
      <AgendaToastBanner toast={toast} onClose={clearToast} />

      {!openCampaign && (
        <h3 className="text-xs font-extrabold tracking-wider text-cordel-master-dark opacity-75 uppercase pl-1 flex items-center gap-1">
          <XiloBox size={14} /> {t('widgetCommandes.title')}
        </h3>
      )}

      {loading && (
        <div className="flex justify-center items-center py-6">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
        </div>
      )}

      {!loading && !openCampaign && (
        <EmptyState
          icon="🛍️"
          title={t('ordersUi.noActiveCampaignTitle')}
          description={t('ordersUi.noActiveCampaignDesc')}
        />
      )}

      {!loading && openCampaign && (
        <WidgetGroupOrders
          campaign={openCampaign}
          footer={
            <>
              <MemberOrdersPaymentAlert
                groupId={groupId}
                currentUser={user}
                profileData={profileData}
                currency={currency}
              />
              <WidgetUserOrderRequestsList
                userRequests={userRequests}
                catalog={catalog}
                getArticleLabel={getArticleLabel}
                onDeleteRequest={handleDeleteRequest}
              />
            </>
          }
        >
          <CampaignOrderForm
            groupId={groupId}
            currency={currency}
            catalog={catalog}
            article={article}
            setArticle={setArticle}
            selectedTaille={selectedTaille}
            setSelectedTaille={setSelectedTaille}
            quantite={quantite}
            setQuantite={setQuantite}
            notes={notes}
            setNotes={setNotes}
            suggestion={suggestion}
            setSuggestion={setSuggestion}
            isPersonalOrder={isPersonalOrder}
            setIsPersonalOrder={setIsPersonalOrder}
            saving={saving}
            handleSubmit={handleSubmit}
            getArticleLabel={getArticleLabel}
            profileData={profileData}
            t={t}
          />
        </WidgetGroupOrders>
      )}
    </div>
  );
}
