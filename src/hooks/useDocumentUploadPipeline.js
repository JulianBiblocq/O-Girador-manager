import { useState } from 'react';
import { db, storage } from '../firebase';
import { useTranslation } from '../components/LanguageContext';
import { executeSmartBatchImport, parseTagsList } from '../utils/toadaBatchUpsertService';
import { syncSixToadasPresetsToDocs } from '../utils/toadaSixPresetsSync';
import { getNonFabricationTemplate } from '../utils/documentCulturePayloadHelper';
import { submitSingleDocument, compressImageIfNeeded } from '../utils/documentSingleSubmitService';
import { useToadaSequencerLock } from './useToadaSequencerLock';
import { useAgendaToast } from './useAgendaToast';

export { compressImageIfNeeded };

/**
 * Hook personnalisé gérant le pipeline de soumission, d'upload Firebase Storage (avec compression d'image),
 * la prise en charge du type 'projet_presentation', la fusion JSON et la synchro des 6 Toadas (< 150 lignes).
 */
export function useDocumentUploadPipeline({ groupId, varalCategories = [], documentToEdit = null, onClose, onNotify = null }) {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast, showToast, clearToast } = useAgendaToast(4500);
  const notify = (msg, tone = 'info') => {
    if (typeof onNotify === 'function') onNotify(msg, tone);
    else showToast(msg, tone);
  };
  const isToadaEdit = Boolean(
    documentToEdit?.id &&
      (documentToEdit.type === 'song' || documentToEdit.categoryId === 'Toadas' || documentToEdit.categorie === 'Toadas')
  );
  const sequencerLock = useToadaSequencerLock({
    docId: documentToEdit?.id || null,
    lienSequenceurId: documentToEdit?.lienSequenceurId || '',
    groupId,
    toadaDoc: documentToEdit,
    enabled: isToadaEdit
  });

  const downloadTemplate = (category) => {
    let templateObj;
    const isFabrication = category === 'TutosFabrication' || category === 'fabrication';
    const filename = isFabrication ? 'modele_import_fabrication.json' : `modele_import_${category}.json`;

    if (category === 'Culture') {
      templateObj = getNonFabricationTemplate('Culture');
    } else if (isFabrication) {
      templateObj = [
        {
          titre: "Fabrication d'un carnet Cordel / Instrument",
          thematiqueFabrication: "lutherie",
          instrumentConcerne: "Alfaia 16 pouces",
          materielRequis: ["Contreplaqué 4mm", "Colle à bois", "Corde 8mm"],
          outilsNecessaires: ["Scie sauteuse", "Serre-joints", "Réglet"],
          visuelAnimeUrl: "https://...",
          contenuFabrication: "<p>Présentation générale, consignes de sécurité et mise en garde...</p>",
          anecdote: "Astuce d'atelier pour le séchage...",
          etapesFabrication: [
            {
              id: 1,
              sousTitre: "Découpe des cartons et pré-pliage immédiat",
              description: "Mesurer et découper les cartons selon le gabarit fourni...",
              imageUrl: "https://...",
              materiaux: ["Contreplaqué 4mm"],
              outils: ["Scie sauteuse", "Réglet"]
            },
            {
              id: 2,
              sousTitre: "Gravure des tampons en linoléum",
              description: "Dessiner les visuels et lettrages en miroir sur le linoléum...",
              imageUrl: "https://...",
              materiaux: ["Colle à bois"],
              outils: ["Serre-joints"]
            }
          ],
          questionsQcm: []
        }
      ];
    } else {
      templateObj = getNonFabricationTemplate(category);
    }
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(templateObj, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute('download', filename);
    dlAnchorElem.click();
  };

  const executeBatchImport = async (batchFile, category, computedType) => {
    if (!batchFile) { notify(t('studioVaralUi.batchSelectJsonFile'), 'info'); return; }
    setIsSubmitting(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const rawData = JSON.parse(event.target.result);
        if (!Array.isArray(rawData)) {
          notify(t('studioVaralUi.batchJsonArrayRequired'), 'error');
          setIsSubmitting(false);
          return;
        }
        const normalizedItems = rawData.map((item) => ({
          ...item,
          thematiqueFabrication: item.thematiqueFabrication || 'lutherie',
          etapesFabrication: Array.isArray(item.etapesFabrication)
            ? item.etapesFabrication.map((step, idx) => ({
                ...step,
                id: step.id || Date.now() + idx + Math.random(),
                materiaux: parseTagsList(step.materiaux),
                outils: parseTagsList(step.outils)
              }))
            : []
        }));
        const categoryObj = varalCategories.find((c) => c.id === category);
        const categoryName = categoryObj ? categoryObj.nom : category;
        const { totalCount, createdCount, updatedCount } = await executeSmartBatchImport({
          db, data: normalizedItems, groupId, category, categoryName, computedType
        });
        notify(t('studioVaralUi.batchImportSuccess', { total: totalCount, created: createdCount, updated: updatedCount }), 'success');
        if (onClose) onClose();
      } catch (err) {
        console.error('Erreur import JSON :', err);
        notify(t('studioVaralUi.batchJsonReadError'), 'error');
      } finally {
        setIsSubmitting(false);
      }
    };
    reader.readAsText(batchFile);
  };

  const syncSixToadasPresets = async (forceOverwrite = false) => {
    if (!groupId) return { updatedCount: 0 };
    setIsSubmitting(true);
    try {
      return await syncSixToadasPresetsToDocs({ db, groupId, forceOverwrite });
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitDocument = async (formData) => {
    if (!groupId) return;
    setIsSubmitting(true);
    try {
      const normalizedFormData = formData?.computedType === 'projet_presentation'
        ? {
            ...formData,
            projectData: {
              ...formData.projectData,
              isPinnedFirst: formData.projectData?.isPinnedFirst !== false
            }
          }
        : formData;
      await submitSingleDocument({
        db, storage, groupId, varalCategories, documentToEdit, formData: normalizedFormData, sequencerLock, t, onClose, onNotify: notify
      });
    } catch (error) {
      console.error("DocumentUploadForm - Erreur d'enregistrement :", error);
      notify(t('common.saveError'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, submitDocument, executeBatchImport, downloadTemplate, syncSixToadasPresets, compressImageIfNeeded, toast, clearToast };
}
