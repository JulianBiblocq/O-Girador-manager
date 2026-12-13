import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import EmptyState from './EmptyState';
import { XiloClose, XiloBox } from './XiloIcons';
import { useTranslation } from './LanguageContext';
import useConfirm from '../hooks/useConfirm';
import { useAgendaToast } from '../hooks/useAgendaToast';
import { useAssociationCurrency } from '../hooks/useAssociationCurrency';
import { useSuppliesData } from '../hooks/useSuppliesData';
import { useAssociationSettings } from '../hooks/useAssociationSettings';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import OrderPaymentControls from './orders/OrderPaymentControls';
import CampaignArticlesBuilder from './orders/CampaignArticlesBuilder';
import { canAccessLot6Logistics } from '../utils/lot6PoleAccessUtils';
import * as logisticsApi from '../services/logisticsLutherieService';

export default function OrdersManager({ user = null, groupId, onBack, role, isSystemAdmin, hasAccessLogistique, profileData, permissionsMatrice, tagsDisponibles, breakGlassActive = false }) {
  const { t, locale } = useTranslation();
  const dateLocale = locale === 'pt' ? 'pt-BR' : 'fr-FR';
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { currency, symbol: currencySymbol, formatAmount } = useAssociationCurrency(groupId);

  const getArticleLabel = (articleKey) => {
    if (!articleKey) return '';
    const dict = t('widgetCommandes.articles');
    if (dict && typeof dict === 'object' && typeof dict[articleKey] === 'string') {
      return dict[articleKey];
    }
    return articleKey;
  };
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingReq, setLoadingReq] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restockConfirmData, setRestockConfirmData] = useState(null);

  // Form state
  const [newCampaignTitle, setNewCampaignTitle] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Hook pour les fournitures et la matrice de permissions association
  const { supplies = [] } = useSuppliesData(groupId, 'lutherie');
  const { formData: assocSettings = {} } = useAssociationSettings(groupId, Boolean(groupId && !permissionsMatrice), onBack, t);

  const [editingArticleId, setEditingArticleId] = useState(null);
  const [articleName, setArticleName] = useState('');
  const [articleProvenance, setArticleProvenance] = useState('');
  const [articleTarif, setArticleTarif] = useState('');
  const [articleImageUrl, setArticleImageUrl] = useState('');
  const [uploadingArticleImage, setUploadingArticleImage] = useState(false);

  const handleArticleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingArticleImage(true);
    try {
      const storagePath = `documents/${groupId}/orders/${Date.now()}_${file.name}`;
      const fileRef = ref(storage, storagePath);
      const snapshot = await uploadBytes(fileRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      setArticleImageUrl(downloadURL);
      showToast(t('logistics.articleImageUploadedSuccess'), 'success');
    } catch (error) {
      console.error('OrdersManager - Erreur upload image article :', error);
      showToast(t('logistics.articleImageUploadError'), 'error');
    } finally {
      setUploadingArticleImage(false);
    }
  };

  const handleSaveArticles = async (updatedArticles) => {
    setSaving(true);
    try {
      await logisticsApi.updateOrderCampaign({ groupId, campaignId: selectedCampaign.id, updates: { articles: updatedArticles } });
      setSelectedCampaign((prev) => ({ ...prev, articles: updatedArticles }));
    } catch (err) {
      console.error('OrdersManager - Erreur maj articles :', err);
      showToast(t('logistics.errorSaveArticles'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddArticle = (e) => {
    e.preventDefault();
    if (!articleName.trim()) return;
    const newArt = {
      id: Date.now().toString(),
      nom: articleName.trim(),
      provenance: articleProvenance.trim(),
      prix: articleTarif ? parseFloat(articleTarif) : 0,
      imageUrl: articleImageUrl
    };
    const currentArticles = selectedCampaign.articles || [];
    const updated = [...currentArticles, newArt];
    handleSaveArticles(updated);
    setArticleName('');
    setArticleProvenance('');
    setArticleTarif('');
    setArticleImageUrl('');
  };

  const handleDeleteArticle = async (artId) => {
    const confirmDel = await confirm({
      title: t('ordersUi.deleteArticleTitle'),
      message: t('ordersUi.deleteArticleMessage'),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmDel) return;
    const currentArticles = selectedCampaign.articles || [];
    const updated = currentArticles.filter(a => a.id !== artId);
    handleSaveArticles(updated);
  };

  const startEditArticle = (art) => {
    setEditingArticleId(art.id);
    setArticleName(art.nom);
    setArticleProvenance(art.provenance || '');
    setArticleTarif(art.prix !== undefined && art.prix !== 0 ? art.prix.toString() : '');
    setArticleImageUrl(art.imageUrl || '');
  };

  const handleSaveEditArticle = (e) => {
    e.preventDefault();
    if (!articleName.trim()) return;
    const currentArticles = selectedCampaign.articles || [];
    const updated = currentArticles.map(a => {
      if (a.id === editingArticleId) {
        return {
          ...a,
          nom: articleName.trim(),
          provenance: articleProvenance.trim(),
          prix: articleTarif ? parseFloat(articleTarif) : 0,
          imageUrl: articleImageUrl
        };
      }
      return a;
    });
    handleSaveArticles(updated);
    cancelEditArticle();
  };

  const cancelEditArticle = () => {
    setEditingArticleId(null);
    setArticleName('');
    setArticleProvenance('');
    setArticleTarif('');
    setArticleImageUrl('');
  };

  const isAdmin = canAccessLot6Logistics({
    profileData: profileData || { role, isSystemAdmin, groupId, hasAccessLogistique },
    permissionsMatrice: permissionsMatrice || assocSettings?.permissionsMatrice || null,
    tagsDisponibles: tagsDisponibles || assocSettings?.tagsDisponibles || [],
    breakGlassActive,
    targetGroupId: groupId,
    tabId: 'orders',
    hasAccessLogistique
  });

  const canListen = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();

  // Real-time synchronization of campaigns
  useEffect(() => {
    if (!groupId || !canListen) {
      setCampaigns([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const campaignsRef = collection(db, 'campaigns');
    const q = query(campaignsRef, where('groupId', '==', groupId));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetched = querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      fetched.sort((a, b) => new Date(b.dateCreation) - new Date(a.dateCreation));
      setCampaigns(fetched);
      setLoading(false);
    }, (error) => {
      console.error("OrdersManager - Erreur onSnapshot campaigns :", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  // Synchroniser requests when a campaign is selected (filtrage strict groupId + campaignId)
  useEffect(() => {
    if (!selectedCampaign || !groupId || !canListen) {
      setRequests([]);
      return undefined;
    }

    setLoadingReq(true);
    const requestsRef = collection(db, 'campaignRequests');
    const q = query(requestsRef, where('groupId', '==', groupId), where('campaignId', '==', selectedCampaign.id));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      setRequests(querySnapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
      setLoadingReq(false);
    }, (error) => {
      console.error("OrdersManager - Erreur onSnapshot requests :", error);
      setLoadingReq(false);
    });

    return () => unsubscribe();
  }, [selectedCampaign, groupId, canListen]);

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!groupId || !newCampaignTitle.trim()) return;

    setSaving(true);
    try {
      const payload = {
        groupId,
        titre: newCampaignTitle.trim(),
        status: 'open',
        articles: [],
        dateCreation: new Date().toISOString()
      };

      await logisticsApi.createOrderCampaign({ groupId, campaignData: payload });
      setNewCampaignTitle('');
      setIsCreating(false);
    } catch (err) {
      console.error('OrdersManager - Erreur creation campagne :', err);
      showToast(t('common.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseCampaign = async (campaignId) => {
    const confirmClose = await confirm({
      title: t('ordersUi.closeCampaignTitle'),
      message: t('ordersManager.confirmClose'),
      confirmText: t('ordersUi.closeCampaignConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (!confirmClose) return;

    setSaving(true);
    try {
      await logisticsApi.closeOrderCampaign({ groupId, campaignId });
      if (selectedCampaign && selectedCampaign.id === campaignId) {
        setSelectedCampaign((prev) => ({ ...prev, status: 'closed' }));
      }
    } catch (err) {
      console.error('OrdersManager - Erreur de clôture :', err);
      showToast(t('common.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleValidateRequest = async (requestId, newStatus) => {
    setSaving(true);
    try {
      await logisticsApi.updateOrderRequest({ groupId, requestId, updates: { status: newStatus } });
    } catch (err) {
      console.error('OrdersManager - Erreur de validation de demande :', err);
      showToast(t('common.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAsReceived = (req) => {
    const articleLabel = getArticleLabel(req.article);
    const match = supplies.find((s) => s.nom.toLowerCase().trim() === articleLabel.toLowerCase().trim());

    // Si correspondance trouvée et que ce n'est pas un achat perso
    if (match && !req.isPersonalOrder) {
      setRestockConfirmData({ request: req, supply: match, amount: Number(req.quantite) || 1 });
    } else {
      handleValidateRequest(req.id, 'recu');
    }
  };

  const handleConfirmRestock = async () => {
    if (!restockConfirmData) return;
    setSaving(true);
    try {
      await logisticsApi.confirmOrderRestock({
        groupId,
        requestId: restockConfirmData.request.id,
        supplyId: restockConfirmData.supply.id,
        amount: restockConfirmData.amount
      });
      setRestockConfirmData(null);
    } catch (e) {
      console.error('OrdersManager - Erreur de réassort :', e);
      showToast(t('logistics.errorRestocking'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleValidateAll = async () => {
    const pending = requests.filter((r) => r.status !== 'validated');
    if (pending.length === 0) return;

    const confirmValidate = await confirm({
      title: t('ordersUi.validateAllTitle'),
      message: t('ordersManager.confirmValidateAll'),
      confirmText: t('ordersUi.validateAllConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (!confirmValidate) return;

    setSaving(true);
    try {
      await logisticsApi.batchValidateOrderRequests({ groupId, requestIds: pending.map((r) => r.id) });
    } catch (err) {
      console.error('OrdersManager - Erreur de validation globale :', err);
      showToast(t('common.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = async (requestId) => {
    const confirmDelete = await confirm({
      title: t('ordersUi.deleteRequestTitle'),
      message: t('ordersUi.deleteRequestMessage'),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;

    setSaving(true);
    try {
      await logisticsApi.deleteOrderRequest({ groupId, requestId });
    } catch (err) {
      console.error('OrdersManager - Erreur lors de la suppression de la demande:', err);
      showToast(t('logistics.errorDeleteRequest'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCampaign = async (campaignId) => {
    const confirmDelete = await confirm({
      title: t('ordersUi.deleteCampaignTitle'),
      message: t('ordersUi.deleteCampaignMessage'),
      confirmText: t('ordersUi.deleteCampaignConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;

    setSaving(true);
    try {
      await logisticsApi.deleteOrderCampaign({ groupId, campaignId });
      if (selectedCampaign && selectedCampaign.id === campaignId) {
        setSelectedCampaign(null);
      }
    } catch (err) {
      console.error('OrdersManager - Erreur lors de la suppression de la campagne:', err);
      showToast(t('logistics.errorDeleteCampaign'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Groupement des demandes validées par article pour la commande fournisseur
  const validatedRequests = requests.filter((req) => req.status === 'validated');

  const summary = validatedRequests.reduce((acc, req) => {
    const article = req.article || 'Autre';
    const qty = parseInt(req.quantite, 10) || 0;
    if (!acc[article]) {
      acc[article] = {
        totalQty: 0,
        demands: []
      };
    }
    acc[article].totalQty += qty;
    acc[article].demands.push({
      userName: req.userName || t('ordersManager.unknownMember'),
      qty,
      isPersonalOrder: req.isPersonalOrder
    });
    return acc;
  }, {});

  if (!isAdmin) {
    return (
      <>
        <div className="text-center py-12">
          <CordelCard variant="default" useExtremeBorder={true} className="p-8">
            <h2 className="text-xl font-bold text-cordel-wood">🚨 {t('layoutEditor.accessDenied')}</h2>
            <p className="text-xs opacity-75 mt-3 leading-relaxed">
              {t('ordersManager.accessDeniedDesc')}
            </p>
            <div className="mt-6 flex justify-center">
              <CordelButton variant="default" onClick={onBack} className="text-xs">
                ← {t('common.back')}
              </CordelButton>
            </div>
          </CordelCard>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-4 text-left select-none">
        
        {/* Header */}
        <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30">
          <button 
            type="button" 
            onClick={selectedCampaign ? () => setSelectedCampaign(null) : onBack} 
            disabled={saving}
            className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1"
          >
            {selectedCampaign ? `← ${t('ordersManager.campaignsList')}` : `← ${t('menu.dashboard')}`}
          </button>
          
          <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase flex items-center gap-1">
            <XiloBox size={14} /> {t('ordersManager.title')}
          </h2>
        </div>

        {/* Chargement de */}
        {loading && (
          <div className="flex justify-center items-center py-12">
            <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
          </div>
        )}

        {/* CAMPAIGN LIST VIEW */}
        {!loading && !selectedCampaign && (
          <div className="flex flex-col gap-3">
            {/* Créer Trigger */}
            {!isCreating ? (
              <CordelButton 
                variant="ocre" 
                useExtremeBorder={true}
                onClick={() => setIsCreating(true)}
                className="w-full py-2.5 font-bold uppercase tracking-widest text-xs"
              >
                + {t('ordersManager.createCampaignTitle')}
              </CordelButton>
            ) : (
              <CordelCard variant="default" useExtremeBorder={true} className="p-4 relative">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  disabled={saving}
                  className="absolute top-2 right-2 p-1 border border-encre-noire bg-cordel-bg hover:bg-neutral-200 text-encre-noire rounded shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer flex items-center justify-center"
                >
                  <XiloClose size={8} />
                </button>
                <form onSubmit={handleCreateCampaign} className="flex flex-col gap-3">
                  <h4 className="text-xs uppercase font-extrabold text-cordel-wood">{t('ordersManager.newCampaign')}</h4>
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('ordersManager.campaignTitleLabel')}</label>
                    <input 
                      type="text"
                      required
                      value={newCampaignTitle}
                      onChange={(e) => setNewCampaignTitle(e.target.value)}
                      disabled={saving}
                      placeholder={t('ordersManager.campaignTitlePlaceholder')}
                      className="theme-input text-xs py-1.5"
                    />
                  </div>
                  <CordelButton 
                    type="submit" 
                    variant="ocre" 
                    disabled={saving || !newCampaignTitle.trim()}
                    className="py-1.5 text-xs font-bold self-end px-4"
                  >
                    {t('ordersManager.createBtn')}
                  </CordelButton>
                </form>
              </CordelCard>
            )}

            {/* Campaign lists */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
              <h3 className="text-[10px] font-extrabold tracking-wider text-cordel-master-dark opacity-75 uppercase pl-1">
                {t('ordersManager.campaignsList')}
              </h3>
              {campaigns.length === 0 ? (
                <EmptyState
                  icon="📦"
                  title={t('logistics.noGroupOrderInProgress')}
                  description={t('logistics.emptyOrdersNoticeDesc')}
                  actionLabel={t('logistics.btnCreateOrderCampaign')}
                  onAction={() => setIsCreating(true)}
                  className="col-span-full"
                />
              ) : (
                campaigns.map((c) => (
                  <CordelCard 
                    key={c.id} 
                    variant={c.status === 'open' ? 'ocre' : 'default'}
                    useExtremeBorder={c.status === 'open'}
                    className="p-4 cursor-pointer hover:brightness-[1.02] active:scale-[0.99] transition-all flex justify-between items-center bg-cordel-bg border-l-4 border-l-cordel-wood"
                    onClick={() => setSelectedCampaign(c)}
                  >
                    <div className="text-left min-w-0">
                      <h4 className="font-extrabold text-sm text-encre-noire leading-tight truncate">
                        {c.titre}
                      </h4>
                      <span className="text-[8px] font-bold text-cordel-master-dark/70">
                        {t('ordersManager.createdOn')} {new Date(c.dateCreation).toLocaleDateString(dateLocale)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 select-none">
                      <span className={`theme-stamp-badge ${c.status === 'open' ? 'theme-stamp-badge-wood' : 'theme-stamp-badge-dark'} text-[8px]`}>
                        {c.status === 'open' ? t('ordersManager.statusOpen') : t('ordersManager.statusClosed')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCampaign(c.id);
                        }}
                        disabled={saving}
                        className="text-[9px] font-bold p-1 text-red-700 hover:bg-red-100 rounded border border-red-300 cursor-pointer"
                        title={t('logistics.deleteCampaignAndRequestsTitle')}
                      >
                        🗑️
                      </button>
                    </div>
                  </CordelCard>
                ))
              )}
            </div>
          </div>
        )}

        {/* DETAILED CAMPAIGN VIEW */}
        {!loading && selectedCampaign && (
          <div className="flex flex-col gap-4">
            
            {/* Summary card */}
            <CordelCard variant={selectedCampaign.status === 'open' ? 'ocre' : 'default'} useExtremeBorder={true} className="p-4 text-left relative">
              <h3 className="font-extrabold text-base text-encre-noire leading-tight">
                {selectedCampaign.titre}
              </h3>
              <p className="text-[9px] font-bold text-cordel-master-dark/75 mt-1 select-none">
                {t('ordersManager.campaignStatus')} {selectedCampaign.status === 'open' ? `🟢 ${t('ordersManager.statusOpenText')}` : `🔴 ${t('ordersManager.statusClosed')}`}
              </p>

              {selectedCampaign.status === 'open' && (
                <div className="mt-3.5 flex justify-start">
                  <CordelButton 
                    variant="default"
                    disabled={saving}
                    onClick={() => handleCloseCampaign(selectedCampaign.id)}
                    className="text-[9px] px-2.5 py-1 uppercase tracking-widest font-black text-red-600 dark:text-red-400 border-red-400/40"
                  >
                    🔒 {t('ordersManager.closeCampaignBtn')}
                  </CordelButton>
                </div>
              )}
            </CordelCard>

            {loadingReq ? (
              <div className="flex justify-center items-center py-6">
                <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
              </div>
            ) : (
              <>
                {/* Constructeur de Campagne (Gestion des Articles) */}
                <CampaignArticlesBuilder
                  campaign={selectedCampaign}
                  editingArticleId={editingArticleId}
                  articleName={articleName}
                  setArticleName={setArticleName}
                  articleProvenance={articleProvenance}
                  setArticleProvenance={setArticleProvenance}
                  articleTarif={articleTarif}
                  setArticleTarif={setArticleTarif}
                  articleImageUrl={articleImageUrl}
                  setArticleImageUrl={setArticleImageUrl}
                  uploadingArticleImage={uploadingArticleImage}
                  saving={saving}
                  currencySymbol={currencySymbol}
                  formatAmount={formatAmount}
                  onArticleImageUpload={handleArticleImageUpload}
                  onAddArticle={handleAddArticle}
                  onSaveEditArticle={handleSaveEditArticle}
                  onStartEditArticle={startEditArticle}
                  onCancelEditArticle={cancelEditArticle}
                  onDeleteArticle={handleDeleteArticle}
                  t={t}
                />

                {/* 1. Summed totals per article (Supplier Ready) */}
                <CordelCard variant="default" useExtremeBorder={false} className="py-4 px-5">
                  <h4 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 mb-2.5">
                    📊 {t('ordersManager.globalOrderTable')}
                  </h4>
                  {Object.keys(summary).length === 0 ? (
                    <p className="text-[10px] italic opacity-60">
                      {t('ordersManager.noValidatedRequests')}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {Object.entries(summary).map(([article, data]) => (
                        <li key={article} className="flex flex-col border-b border-dashed border-encre-noire/5 pb-2 last:border-0 last:pb-0">
                          <div className="flex justify-between items-center text-xs font-bold">
                            <span className="text-encre-noire">{getArticleLabel(article)}</span>
                            <span className="theme-stamp-badge theme-stamp-badge-wood px-2 py-0.5 text-[9px]">
                              {t('ordersManager.totalQty')} : {data.totalQty}
                            </span>
                          </div>
                          {/* List of requesters for this validated article */}
                          <div className="flex flex-wrap gap-1.5 mt-1.5 pl-2 border-l-2 border-cordel-wood/30">
                            {data.demands.map((demand, idx) => (
                              <span key={idx} className="text-[9px] font-semibold text-cordel-master-dark/80 bg-cordel-bg-light/40 px-1.5 py-0.5 rounded flex items-center gap-1">
                                {demand.userName} ({demand.qty}x)
                                {demand.isPersonalOrder ? (
                                  <span className="text-[7.5px] text-neutral-500 font-extrabold uppercase">({t('ordersManager.personalBadge')})</span>
                                ) : (
                                  <span className="text-[7.5px] text-cordel-wood font-extrabold uppercase">({t('ordersManager.suggestionBadge')})</span>
                                )}
                              </span>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CordelCard>

                {/* 2. Detailed user demands */}
                <CordelCard variant="default" useExtremeBorder={false} className="py-4 px-5">
                  <div className="flex justify-between items-center border-b border-dashed border-cordel-master-dark/15 pb-1 mb-2.5">
                    <h4 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood">
                      👤 {t('ordersManager.nominativeRequests')}
                    </h4>
                    {requests.some((r) => r.status !== 'validated') && (
                      <CordelButton
                        variant="ocre"
                        onClick={handleValidateAll}
                        disabled={saving}
                        className="text-[8px] px-2.5 py-1 uppercase tracking-wider font-extrabold"
                      >
                        ✓ {t('ordersManager.validateAllBtn')}
                      </CordelButton>
                    )}
                  </div>
                  {requests.length === 0 ? (
                    <p className="text-[10px] italic opacity-60">{t('ordersManager.noDemands')}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                      {requests.map((req) => (
                        <div key={req.id} className="text-xs p-2 rounded border border-dashed border-encre-noire/15 bg-cordel-bg-light/20 flex flex-col gap-0.5">
                          <div className="flex justify-between items-start font-bold">
                            <span className="text-cordel-wood flex items-center gap-1.5 flex-wrap">
                              {req.userName}
                              {req.isPersonalOrder ? (
                                <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.personalBadge')}
                                </span>
                              ) : (
                                <span className="theme-stamp-badge theme-stamp-badge-wood text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.suggestionBadge')}
                                </span>
                              )}
                              {req.status === 'validated' ? (
                                <span className="theme-stamp-badge border-green-600 text-green-600 dark:border-green-400 dark:text-green-400 text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.statusValidated')}
                                </span>
                              ) : (
                                <span className="theme-stamp-badge theme-stamp-badge-wood opacity-75 text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.statusPending')}
                                </span>
                              )}
                            </span>
                            <span className="text-encre-noire">{req.quantite}x {getArticleLabel(req.article)}</span>
                          </div>
                          {req.notes && (
                            <p className="text-[10px] italic text-encre-noire/70 mt-0.5 bg-[#fdfaf2] dark:bg-[#1a1816] px-1.5 py-0.5 rounded">
                              ✍️ {t('ordersManager.noteLabel')} : {req.notes}
                            </p>
                          )}
                          {req.suggestion && (
                            <p className="text-[10px] font-bold text-cordel-wood mt-0.5 bg-[#fdfaf2] dark:bg-[#1a1816] border border-dashed border-cordel-wood/25 px-1.5 py-0.5 rounded">
                              {t('logistics.suggestionLabel')} {req.suggestion}
                            </p>
                          )}

                          {/* Contrôles financiers & Rapprochement bancaire */}
                          <OrderPaymentControls request={req} groupId={groupId} currency={currency} />

                          <div className="flex justify-between items-center mt-1.5 pt-1.5 border-t border-dashed border-encre-noire/5">
                            <span className="text-[8px] font-bold text-cordel-master-dark/50">
                              {req.status === 'recu'
                                ? t('ordersUi.statusReceived')
                                : req.status === 'validated'
                                  ? t('ordersUi.statusValidatedShort')
                                  : t('ordersUi.statusPendingShort')}
                            </span>
                            <div className="flex gap-1.5 items-center">
                              {req.status === 'validated' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAsReceived(req)}
                                    disabled={saving}
                                    className="text-[8.5px] font-bold text-blue-800 hover:text-blue-900 bg-blue-500/10 px-1.5 py-0.5 rounded border border-dashed border-blue-400 cursor-pointer"
                                  >
                                    {t('logistics.btnReceive')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleValidateRequest(req.id, 'pending')}
                                    disabled={saving}
                                    className="text-[8.5px] font-bold text-amber-800 hover:text-amber-900 bg-amber-500/10 px-1.5 py-0.5 rounded border border-dashed border-amber-400 cursor-pointer"
                                  >
                                    {t('ordersManager.unvalidateBtn')}
                                  </button>
                                </>
                              ) : req.status === 'recu' ? (
                                <button
                                  type="button"
                                  onClick={() => handleValidateRequest(req.id, 'validated')}
                                  disabled={saving}
                                  className="text-[8.5px] font-bold text-amber-800 hover:text-amber-900 bg-amber-500/10 px-1.5 py-0.5 rounded border border-dashed border-amber-400 cursor-pointer"
                                >
                                  {t('logistics.btnCancelReceipt')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleValidateRequest(req.id, 'validated')}
                                  disabled={saving}
                                  className="text-[8.5px] font-bold text-green-600 hover:text-green-800 bg-green-500/10 px-2 py-0.5 rounded border border-dashed border-green-300 cursor-pointer"
                                >
                                  {t('ordersManager.validateBtn')}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteRequest(req.id)}
                                disabled={saving}
                                className="text-[8.5px] font-bold text-red-600 hover:text-red-800 bg-red-500/10 px-1.5 py-0.5 rounded border border-dashed border-red-300 cursor-pointer"
                                title={t('logistics.deleteThisRequestTitle')}
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CordelCard>
              </>
            )}

            {/* Modale de réapprovisionnement */}
            {restockConfirmData && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-left">
                <div className="w-full max-w-sm">
                  <CordelCard variant="default" className="p-5 flex flex-col gap-4">
                    <h3 className="text-sm font-black text-cordel-wood uppercase">
                      {t('logistics.restockStockTitle')}
                    </h3>
                    <p className="text-[11px] text-stone-700 leading-relaxed">
                      {t('logistics.articleMatchesSupplyPrefix')} <strong className="text-encre-noire">{getArticleLabel(restockConfirmData.request.article)}</strong> {t('logistics.articleMatchesSupplyMiddle')} <strong className="text-cordel-ocre">{restockConfirmData.supply.nom}</strong>.
                    </p>
                    <div className="p-3 bg-cordel-ocre/10 border border-cordel-ocre rounded text-center">
                      <span className="text-[10px] font-bold uppercase text-cordel-wood">
                        {t('logistics.addToStockQuestionPrefix')} <strong className="text-lg">+{restockConfirmData.amount}</strong> {restockConfirmData.supply.unite} {t('logistics.addToStockQuestionSuffix')}
                      </span>
                    </div>
                    <div className="flex justify-end gap-2 mt-2 pt-3 border-t border-dashed border-cordel-master-dark/20">
                      <CordelButton variant="secondary" onClick={() => {
                        handleValidateRequest(restockConfirmData.request.id, 'recu');
                        setRestockConfirmData(null);
                      }} disabled={saving}>
                        {t('logistics.btnNoIgnore')}
                      </CordelButton>
                      <CordelButton variant="vert" onClick={handleConfirmRestock} disabled={saving}>
                        {t('logistics.btnYesRestock')}
                      </CordelButton>
                    </div>
                  </CordelCard>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </>
  );
}
