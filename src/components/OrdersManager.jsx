import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, deleteDoc, getDocs } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import EmptyState from './EmptyState';
import { XiloClose, XiloBox } from './XiloIcons';
import { useTranslation } from './LanguageContext';
import { fr } from '../locales/fr';
import useConfirm from '../hooks/useConfirm';
import { useSuppliesData } from '../hooks/useSuppliesData';
import OrderPaymentControls from './orders/OrderPaymentControls';

export default function OrdersManager({ groupId, onBack, role, isSystemAdmin, hasAccessLogistique }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();

  const getArticleLabel = (articleKey) => {
    const trans = t(`widgetCommandes.articles.${articleKey}`);
    if (trans && trans !== `widgetCommandes.articles.${articleKey}`) {
      return trans;
    }
    // Try to find by matching value in french dict
    const frArticles = fr.widgetCommandes?.articles || {};
    const matchingKey = Object.keys(frArticles).find(k => frArticles[k] === articleKey);
    if (matchingKey) {
      return t(`widgetCommandes.articles.${matchingKey}`);
    }
    return articleKey; // fallback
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

  // Hook pour les fournitures
  const { supplies = [], adjustSupplyStock } = useSuppliesData(groupId, 'lutherie');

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
      alert(t('logistics.articleImageUploadedSuccess'));
    } catch (error) {
      console.error("OrdersManager - Erreur upload image article :", error);
      alert(t('logistics.articleImageUploadError'));
    } finally {
      setUploadingArticleImage(false);
    }
  };

  const handleSaveArticles = async (updatedArticles) => {
    setSaving(true);
    try {
      const campaignRef = doc(db, 'campaigns', selectedCampaign.id);
      await updateDoc(campaignRef, { articles: updatedArticles });
      setSelectedCampaign(prev => ({ ...prev, articles: updatedArticles }));
    } catch (err) {
      console.error("OrdersManager - Erreur maj articles :", err);
      alert(t('logistics.errorSaveArticles'));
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
      title: "Supprimer l'article",
      message: "Voulez-vous vraiment supprimer cet article de la campagne ?",
      confirmText: "Oui, supprimer",
      cancelText: "Annuler",
      variant: "danger"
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

  const isAdmin = role === 'mestre' || role === 'super-admin' || isSystemAdmin === true || hasAccessLogistique === true;

  // Real-time synchronization of campaigns
  useEffect(() => {
    if (!groupId) {
      setCampaigns([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const campaignsRef = collection(db, 'campaigns');
    const q = query(campaignsRef, where('groupId', '==', groupId));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetched = [];
      querySnapshot.forEach((doc) => {
        fetched.push({
          id: doc.id,
          ...doc.data()
        });
      });
      // Trier by dateCreation desc
      fetched.sort((a, b) => new Date(b.dateCreation) - new Date(a.dateCreation));
      setCampaigns(fetched);
      setLoading(false);
    }, (error) => {
      console.error("OrdersManager - Erreur onSnapshot campaigns :", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId]);

  // Synchroniser requests when a campaign is selected (filtrage strict groupId + campaignId)
  useEffect(() => {
    if (!selectedCampaign || !groupId) {
      setRequests([]);
      return;
    }

    setLoadingReq(true);
    const requestsRef = collection(db, 'campaignRequests');
    const q = query(requestsRef, where('groupId', '==', groupId), where('campaignId', '==', selectedCampaign.id));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetched = [];
      querySnapshot.forEach((doc) => {
        fetched.push({
          id: doc.id,
          ...doc.data()
        });
      });
      setRequests(fetched);
      setLoadingReq(false);
    }, (error) => {
      console.error("OrdersManager - Erreur onSnapshot requests :", error);
      setLoadingReq(false);
    });

    return () => unsubscribe();
  }, [selectedCampaign, groupId]);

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

      await addDoc(collection(db, 'campaigns'), payload);
      setNewCampaignTitle('');
      setIsCreating(false);
    } catch (err) {
      console.error("OrdersManager - Erreur creation campagne :", err);
      alert(t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleCloseCampaign = async (campaignId) => {
    const confirmClose = await confirm({
      title: "Clôturer la campagne",
      message: t('ordersManager.confirmClose') || "Voulez-vous vraiment clôturer cette campagne de commandes ?",
      confirmText: "Oui, clôturer",
      cancelText: "Annuler",
      variant: "warning"
    });
    if (!confirmClose) return;

    setSaving(true);
    try {
      const campaignRef = doc(db, 'campaigns', campaignId);
      await updateDoc(campaignRef, { status: 'closed' });
      // Mettre à jour selected campaign reference if open
      if (selectedCampaign && selectedCampaign.id === campaignId) {
        setSelectedCampaign(prev => ({ ...prev, status: 'closed' }));
      }
    } catch (err) {
      console.error("OrdersManager - Erreur de clôture :", err);
      alert(t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleValidateRequest = async (requestId, newStatus) => {
    setSaving(true);
    try {
      const requestRef = doc(db, 'campaignRequests', requestId);
      await updateDoc(requestRef, { status: newStatus });
    } catch (err) {
      console.error("OrdersManager - Erreur de validation de demande :", err);
      alert(t('common.saveError') || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAsReceived = (req) => {
    const articleLabel = getArticleLabel(req.article);
    const match = supplies.find(s => s.nom.toLowerCase().trim() === articleLabel.toLowerCase().trim());
    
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
      await adjustSupplyStock(restockConfirmData.supply.id, restockConfirmData.amount);
      const requestRef = doc(db, 'campaignRequests', restockConfirmData.request.id);
      await updateDoc(requestRef, { status: 'recu' });
      setRestockConfirmData(null);
    } catch (e) {
      console.error("OrdersManager - Erreur de réassort :", e);
      alert(t('logistics.errorRestocking'));
    } finally {
      setSaving(false);
    }
  };

  const handleValidateAll = async () => {
    const pending = requests.filter(r => r.status !== 'validated');
    if (pending.length === 0) return;

    const confirmValidate = await confirm({
      title: "Valider toutes les demandes",
      message: t('ordersManager.confirmValidateAll') || "Voulez-vous vraiment valider toutes les demandes en attente ?",
      confirmText: "Oui, tout valider",
      cancelText: "Annuler",
      variant: "warning"
    });
    if (!confirmValidate) return;

    setSaving(true);
    try {
      await Promise.all(
        pending.map(r => {
          const requestRef = doc(db, 'campaignRequests', r.id);
          return updateDoc(requestRef, { status: 'validated' });
        })
      );
    } catch (err) {
      console.error("OrdersManager - Erreur de validation globale :", err);
      alert(t('common.saveError') || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = async (requestId) => {
    const confirmDelete = await confirm({
      title: "Supprimer la demande",
      message: "Voulez-vous vraiment supprimer cette demande de commande ?",
      confirmText: "Oui, supprimer",
      cancelText: "Annuler",
      variant: "danger"
    });
    if (!confirmDelete) return;

    setSaving(true);
    try {
      await deleteDoc(doc(db, 'campaignRequests', requestId));
    } catch (err) {
      console.error("OrdersManager - Erreur lors de la suppression de la demande:", err);
      alert(t('logistics.errorDeleteRequest'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCampaign = async (campaignId) => {
    const confirmDelete = await confirm({
      title: "Supprimer la campagne",
      message: "Voulez-vous vraiment supprimer l'intégralité de cette campagne de commandes et toutes les demandes associées ?",
      confirmText: "Oui, tout supprimer",
      cancelText: "Annuler",
      variant: "danger"
    });
    if (!confirmDelete) return;

    setSaving(true);
    try {
      const reqsRef = collection(db, 'campaignRequests');
      const qReqs = query(reqsRef, where('groupId', '==', groupId), where('campaignId', '==', campaignId));
      const reqsSnap = await getDocs(qReqs);
      const deletePromises = [];
      reqsSnap.forEach(d => deletePromises.push(deleteDoc(doc(db, 'campaignRequests', d.id))));
      await Promise.all(deletePromises);

      await deleteDoc(doc(db, 'campaigns', campaignId));
      if (selectedCampaign && selectedCampaign.id === campaignId) {
        setSelectedCampaign(null);
      }
    } catch (err) {
      console.error("OrdersManager - Erreur lors de la suppression de la campagne:", err);
      alert(t('logistics.errorDeleteCampaign'));
    } finally {
      setSaving(false);
    }
  };

  // Group and sum requests by article for supplier order (only validated requests)
  const validatedRequests = requests.filter(req => req.status === 'validated');

  const summary = validatedRequests.reduce((acc, req) => {
    const article = req.article || "Autre";
    const qty = parseInt(req.quantite, 10) || 0;
    if (!acc[article]) {
      acc[article] = {
        totalQty: 0,
        demands: []
      };
    }
    acc[article].totalQty += qty;
    acc[article].demands.push({
      userName: req.userName || t('ordersManager.unknownMember') || "Membre",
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
            {selectedCampaign ? `← ${t('ordersManager.campaignsList') || "Liste"}` : `← ${t('menu.dashboard') || "Tableau de bord"}`}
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
                  <h4 className="text-xs uppercase font-extrabold text-cordel-wood">{t('ordersManager.newCampaign') || "Nouvelle campagne"}</h4>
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
                        {t('ordersManager.createdOn') || "Créé le"} {new Date(c.dateCreation).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 select-none">
                      <span className={`theme-stamp-badge ${c.status === 'open' ? 'theme-stamp-badge-wood' : 'theme-stamp-badge-dark'} text-[8px]`}>
                        {c.status === 'open' ? (t('ordersManager.statusOpen') || "Ouverte") : (t('ordersManager.statusClosed') || "Clôturée")}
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
                {t('ordersManager.campaignStatus') || "Statut :"} {selectedCampaign.status === 'open' ? `🟢 ${t('ordersManager.statusOpenText') || "Commandes ouvertes"}` : `🔴 ${t('ordersManager.statusClosed')}`}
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
                <CordelCard variant="default" useExtremeBorder={false} className="py-4 px-5">
                  <h4 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 mb-2.5">
                    {t('logistics.campaignBuilderTitle')}
                  </h4>
                  
                  {/* Article List */}
                  {!(selectedCampaign.articles && selectedCampaign.articles.length > 0) ? (
                    <p className="text-[10px] italic opacity-60 mb-3">
                      {t('logistics.noArticleConfiguredInCampaign')}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2 mb-4">
                      {selectedCampaign.articles.map((art) => (
                        <div key={art.id} className="text-xs p-2 rounded border border-dashed border-encre-noire/15 bg-cordel-bg-light/10 flex justify-between items-center gap-3">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {art.imageUrl && (
                              <div className="w-10 h-10 rounded border border-encre-noire/15 overflow-hidden bg-white shrink-0 shadow-[1px_1px_0px_0px_rgba(26,26,26,0.1)] flex items-center justify-center">
                                <img src={art.imageUrl} alt={art.nom} className="w-full h-full object-cover" />
                              </div>
                            )}
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="font-bold text-encre-noire truncate">{art.nom}</span>
                              <span className="text-[9px] text-cordel-master-dark/70 font-medium truncate">
                                {t('logistics.sourceLabel')} {art.provenance || 'Non spécifiée'} {t('logistics.priceDotLabel')} {art.prix !== undefined && art.prix !== 0 ? `${art.prix}€` : 'Libre/Optionnel'}
                              </span>
                            </div>
                          </div>
                          
                          {selectedCampaign.status === 'open' && (
                            <div className="flex gap-2 select-none">
                              <button
                                type="button"
                                onClick={() => startEditArticle(art)}
                                className="text-[8.5px] font-bold text-cordel-wood hover:underline cursor-pointer"
                              >
                                {t('logistics.btnEdit')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteArticle(art.id)}
                                className="text-[8.5px] font-bold text-red-700 hover:underline cursor-pointer"
                              >
                                {t('logistics.btnDelete')}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Ajouter/Edit Form */}
                  {selectedCampaign.status === 'open' && (
                    <form onSubmit={editingArticleId ? handleSaveEditArticle : handleAddArticle} className="border-t border-dashed border-cordel-master-dark/15 pt-3 flex flex-col gap-2.5">
                      <h5 className="text-[9px] uppercase font-black tracking-widest text-cordel-wood">
                        {editingArticleId ? "✏️ Modifier l'article" : "＋ Ajouter un article à la campagne"}
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="flex flex-col gap-1">
                          <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.articleName')}</label>
                          <input
                            type="text"
                            required
                            value={articleName}
                            onChange={(e) => setArticleName(e.target.value)}
                            placeholder={t('logistics.articleNamePlaceholder')}
                            className="theme-input text-xs py-1 px-2"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.supplierUrlField')}</label>
                          <input
                            type="text"
                            value={articleProvenance}
                            onChange={(e) => setArticleProvenance(e.target.value)}
                            placeholder={t('logistics.supplierUrlPlaceholder')}
                            className="theme-input text-xs py-1 px-2"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.priceOptionalField')}</label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={articleTarif}
                            onChange={(e) => setArticleTarif(e.target.value)}
                            placeholder={t('logistics.pricePlaceholder')}
                            className="theme-input text-xs py-1 px-2"
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                        <div className="flex flex-col gap-1">
                          <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.imageUrlField')}</label>
                          <input
                            type="url"
                            value={articleImageUrl}
                            onChange={(e) => setArticleImageUrl(e.target.value)}
                            placeholder={t('logistics.imageUrlPlaceholder')}
                            className="theme-input text-xs py-1 px-2"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.orUploadPhotoField')}</label>
                          <div className="flex items-center gap-2">
                            <label className="text-[9px] font-black uppercase tracking-widest bg-white border border-encre-noire px-3 py-1.5 rounded shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:bg-neutral-100 cursor-pointer select-none">
                              {uploadingArticleImage ? "⏳ Téléversement..." : "Parcourir..."}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleArticleImageUpload}
                                disabled={uploadingArticleImage}
                                className="hidden"
                              />
                            </label>
                            {articleImageUrl && (
                              <span className="text-[8.5px] font-bold text-green-700 truncate max-w-xs">
                                {t('logistics.photoReadyBadge')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 mt-1 select-none">
                        {editingArticleId && (
                          <button
                            type="button"
                            onClick={cancelEditArticle}
                            className="text-[9px] font-black uppercase tracking-widest bg-white border border-encre-noire px-3 py-1.5 rounded-[4px] shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer"
                          >
                            {t('logistics.btnCancel')}
                          </button>
                        )}
                        <CordelButton
                          type="submit"
                          variant="ocre"
                          disabled={saving || !articleName.trim()}
                          className="py-1.5 text-[9px] font-bold px-4"
                        >
                          {editingArticleId ? "Enregistrer" : "Ajouter"}
                        </CordelButton>
                      </div>
                    </form>
                  )}
                </CordelCard>

                {/* 1. Summed totals per article (Supplier Ready) */}
                <CordelCard variant="default" useExtremeBorder={false} className="py-4 px-5">
                  <h4 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 mb-2.5">
                    📊 {t('ordersManager.globalOrderTable') || "Tableau de Commande Globale (Articles Validés)"}
                  </h4>
                  {Object.keys(summary).length === 0 ? (
                    <p className="text-[10px] italic opacity-60">
                      {t('ordersManager.noValidatedRequests') || "Aucun article validé pour le moment. Valisez les demandes nominatives pour construire le tableau."}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {Object.entries(summary).map(([article, data]) => (
                        <li key={article} className="flex flex-col border-b border-dashed border-encre-noire/5 pb-2 last:border-0 last:pb-0">
                          <div className="flex justify-between items-center text-xs font-bold">
                            <span className="text-encre-noire">{getArticleLabel(article)}</span>
                            <span className="theme-stamp-badge theme-stamp-badge-wood px-2 py-0.5 text-[9px]">
                              {t('ordersManager.totalQty') || "Total"} : {data.totalQty}
                            </span>
                          </div>
                          {/* List of requesters for this validated article */}
                          <div className="flex flex-wrap gap-1.5 mt-1.5 pl-2 border-l-2 border-cordel-wood/30">
                            {data.demands.map((demand, idx) => (
                              <span key={idx} className="text-[9px] font-semibold text-cordel-master-dark/80 bg-cordel-bg-light/40 px-1.5 py-0.5 rounded flex items-center gap-1">
                                {demand.userName} ({demand.qty}x)
                                {demand.isPersonalOrder ? (
                                  <span className="text-[7.5px] text-neutral-500 font-extrabold uppercase">({t('ordersManager.personalBadge') || "Perso"})</span>
                                ) : (
                                  <span className="text-[7.5px] text-cordel-wood font-extrabold uppercase">({t('ordersManager.suggestionBadge') || "Suggestion"})</span>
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
                    {requests.some(r => r.status !== 'validated') && (
                      <CordelButton
                        variant="ocre"
                        onClick={handleValidateAll}
                        disabled={saving}
                        className="text-[8px] px-2.5 py-1 uppercase tracking-wider font-extrabold"
                      >
                        ✓ {t('ordersManager.validateAllBtn') || "Valider tout"}
                      </CordelButton>
                    )}
                  </div>
                  {requests.length === 0 ? (
                    <p className="text-[10px] italic opacity-60">{t('ordersManager.noDemands') || "Aucun membre n'a encore enregistré de besoin."}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                      {requests.map((req) => (
                        <div key={req.id} className="text-xs p-2 rounded border border-dashed border-encre-noire/15 bg-cordel-bg-light/20 flex flex-col gap-0.5">
                          <div className="flex justify-between items-start font-bold">
                            <span className="text-cordel-wood flex items-center gap-1.5 flex-wrap">
                              {req.userName}
                              {req.isPersonalOrder ? (
                                <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.personalBadge') || "Achat Perso"}
                                </span>
                              ) : (
                                <span className="theme-stamp-badge theme-stamp-badge-wood text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.suggestionBadge') || "Suggestion"}
                                </span>
                              )}
                              {req.status === 'validated' ? (
                                <span className="theme-stamp-badge border-green-600 text-green-600 dark:border-green-400 dark:text-green-400 text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.statusValidated') || "Validé"}
                                </span>
                              ) : (
                                <span className="theme-stamp-badge theme-stamp-badge-wood opacity-75 text-[7px] px-1 py-0.5 border-dashed">
                                  {t('ordersManager.statusPending') || "En attente"}
                                </span>
                              )}
                            </span>
                            <span className="text-encre-noire">{req.quantite}x {getArticleLabel(req.article)}</span>
                          </div>
                          {req.notes && (
                            <p className="text-[10px] italic text-encre-noire/70 mt-0.5 bg-[#fdfaf2] dark:bg-[#1a1816] px-1.5 py-0.5 rounded">
                              ✍️ {t('ordersManager.noteLabel') || "Note"} : {req.notes}
                            </p>
                          )}
                          {req.suggestion && (
                            <p className="text-[10px] font-bold text-cordel-wood mt-0.5 bg-[#fdfaf2] dark:bg-[#1a1816] border border-dashed border-cordel-wood/25 px-1.5 py-0.5 rounded">
                              {t('logistics.suggestionLabel')} {req.suggestion}
                            </p>
                          )}

                          {/* Contrôles financiers & Rapprochement bancaire */}
                          <OrderPaymentControls request={req} groupId={groupId} />

                          <div className="flex justify-between items-center mt-1.5 pt-1.5 border-t border-dashed border-encre-noire/5">
                            <span className="text-[8px] font-bold text-cordel-master-dark/50">
                              {req.status === 'recu' ? "📦 Reçu" : req.status === 'validated' ? "✓ Validé" : "⏳ En attente"}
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
                                    {t('ordersManager.unvalidateBtn') || "Invalider"}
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
                                  {t('ordersManager.validateBtn') || "Valider"}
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
    </>
  );
}
