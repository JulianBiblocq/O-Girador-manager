import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import { importInstrumentModelBundle } from '../../services/logisticsLutherieService';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import {
  translateLutherieUnit,
  getDefaultModelInstrumentType
} from './lutherieDisplayUtils';
import { parseModelBundleFile } from './importBundleParser';

/**
 * Assistant d'importation en 3 étapes pour un modèle d'instrument (Master Bundle ZIP ou JSON).
 * Vérifie les fournitures et l'outillage associés et préserve le typage multi-univers.
 */
export default function ImportModelWizardModal({
  groupId,
  file,
  suppliesList = [],
  toolsList = [],
  associationData = {},
  universeId,
  onClose,
  onSuccess
}) {
  const { t } = useTranslation();
  const { formatAmount } = useAssociationCurrency(groupId);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [manifest, setManifest] = useState(null);
  const [extractedImages, setExtractedImages] = useState(new Map());
  const [suppliesToCreate, setSuppliesToCreate] = useState(new Set());
  const [toolsToCreate, setToolsToCreate] = useState(new Set());
  const [uploadProgress, setUploadProgress] = useState('');

  // Lecture initiale de l'archive sélectionnée
  useEffect(() => {
    let active = true;
    const readFile = async () => {
      try {
        const parsed = await parseModelBundleFile(file, t);
        if (!active) return;
        setManifest(parsed.manifest);
        setExtractedImages(parsed.extractedImages);
      } catch (err) {
        console.error("Erreur lors de la lecture de l'archive :", err);
        if (active) setError(err.message || t('lutherieUi.importErrorReadFile'));
      } finally {
        if (active) setLoading(false);
      }
    };
    readFile();
    return () => { active = false; };
  }, [file, t]);

  const toggleSupply = (supplyKey) => {
    const nextSet = new Set(suppliesToCreate);
    if (nextSet.has(supplyKey)) nextSet.delete(supplyKey);
    else nextSet.add(supplyKey);
    setSuppliesToCreate(nextSet);
  };

  const toggleTool = (toolKey) => {
    const nextSet = new Set(toolsToCreate);
    if (nextSet.has(toolKey)) nextSet.delete(toolKey);
    else nextSet.add(toolKey);
    setToolsToCreate(nextSet);
  };

  // Finalisation de l'import : upload médias + enregistrement via callable Lutherie
  const handleFinalizeImport = async () => {
    if (!manifest || !manifest.model) return;
    setLoading(true);
    setUploadProgress(t('lutherieUi.importProgressInit'));

    try {
      const storage = getStorage();
      const model = JSON.parse(JSON.stringify(manifest.model));
      if (!model.type) {
        model.type = getDefaultModelInstrumentType({ association: associationData, universeId });
      }
      const safeModelName = (model.nom || 'modele').replace(/\s+/g, '_').toLowerCase();

      if (model.parts && Array.isArray(model.parts)) {
        for (const part of model.parts) {
          if (part.chapitres && Array.isArray(part.chapitres)) {
            for (const chap of part.chapitres) {
              if (chap.photoUrl && chap.photoUrl.startsWith('medias/')) {
                const blob = extractedImages.get(chap.photoUrl);
                if (blob) {
                  const fileName = chap.photoUrl.split('/').pop();
                  setUploadProgress(t('lutherieUi.importProgressUploadingImage', { file: fileName }));
                  const storagePath = `documents/${groupId}/models/${safeModelName}/${fileName}`;
                  const storageRef = ref(storage, storagePath);
                  await uploadBytes(storageRef, blob);
                  chap.photoUrl = await getDownloadURL(storageRef);
                }
              }
            }
          }
        }
      }

      setUploadProgress(t('lutherieUi.importProgressSavingDb'));
      const suppliesPayload = Array.from(suppliesToCreate)
        .map((supplyKey) => manifest.suppliesManifest[supplyKey])
        .filter(Boolean)
        .map((supData) => ({
          nom: supData.nom,
          domaine: 'lutherie',
          unite: supData.unite || 'unité',
          quantiteStock: 0,
          seuilCritique: supData.seuilCritique || 5,
          conditionnementAchat: supData.conditionnementAchat || ''
        }));

      const toolsPayload = Array.from(toolsToCreate)
        .map((toolKey) => manifest.toolsManifest[toolKey])
        .filter(Boolean)
        .map((toolData) => ({
          nom: toolData.nom,
          domaine: 'lutherie',
          isResident: typeof toolData.isResident !== 'undefined' ? toolData.isResident : true
        }));

      await importInstrumentModelBundle({
        groupId,
        modelData: model,
        supplies: suppliesPayload,
        tools: toolsPayload
      });

      onSuccess(model.nom);
    } catch (err) {
      console.error("Erreur lors de l'import final :", err);
      setError(t('lutherieUi.importErrorFinalSave'));
    } finally {
      setLoading(false);
      setUploadProgress('');
    }
  };

  const renderStep1 = () => (
    <div className="flex flex-col gap-3 text-left">
      <div className="p-3 bg-cordel-master-dark/5 border border-cordel-wood/20 rounded">
        <h4 className="text-sm font-black text-cordel-wood">📜 {manifest.model?.nom}</h4>
        <p className="text-[10px] text-stone-600 font-bold uppercase tracking-wider">{manifest.model?.type}</p>
        <ul className="mt-3 space-y-1.5 text-[11px] text-encre-noire font-medium">
          <li>• <strong className="text-cordel-ocre">{manifest.model?.parts?.length || 0}</strong> {t('lutherie.partsListedSuffix')}</li>
          <li>• <strong className="text-cordel-vert">{extractedImages.size}</strong> {t('lutherie.embeddedImagesInArchive')}</li>
          <li>
            {t('lutherie.detectedFormatPrefix')}{' '}
            <span className="uppercase text-stone-500">
              {manifest.version === 'legacy' ? t('lutherieUi.formatSimpleJson') : t('lutherieUi.formatMasterBundleZip')}
            </span>
          </li>
          {Number(manifest.model?.budgetEstime) > 0 && (
            <li>• {t('lutherieUi.estimatedBudgetInline', { amount: formatAmount(manifest.model.budgetEstime) })}</li>
          )}
        </ul>
      </div>
      <div className="flex justify-end mt-2">
        <CordelButton variant="vert" onClick={() => setStep(2)}>{t('lutherie.btnNext')}</CordelButton>
      </div>
    </div>
  );

  const renderStep2 = () => {
    const suppliesEntries = Object.entries(manifest.suppliesManifest || {});
    return (
      <div className="flex flex-col gap-3 text-left">
        <p className="text-[10px] text-stone-600 italic">{t('lutherie.suppliesRequirementDesc')}</p>
        <div className="max-h-48 overflow-y-auto border border-dashed border-cordel-wood/30 rounded p-2 flex flex-col gap-2">
          {suppliesEntries.length === 0 ? (
            <span className="text-[10px] italic opacity-50">{t('lutherie.noSuppliesDeclaredOrLegacy')}</span>
          ) : (
            suppliesEntries.map(([key, data]) => {
              const alreadyExists = suppliesList.some((s) => s.nom.trim().toLowerCase() === key);
              return (
                <div key={key} className="flex items-center justify-between bg-white p-2 rounded shadow-sm text-[11px]">
                  <div className="flex flex-col">
                    <strong className="text-encre-noire">{data.nom}</strong>
                    <span className="text-[9px] text-stone-500">
                      {translateLutherieUnit(data.unite, t)}
                      {Number(data.prixUnitaire) > 0 ? ` • ${formatAmount(data.prixUnitaire)}` : ''}
                    </span>
                  </div>
                  {alreadyExists ? (
                    <span className="text-green-600 font-bold text-[9px] flex items-center gap-1">{t('lutherie.inStockBadge')}</span>
                  ) : (
                    <label className="flex items-center gap-1.5 cursor-pointer text-cordel-wood font-bold text-[9px]">
                      <input type="checkbox" checked={suppliesToCreate.has(key)} onChange={() => toggleSupply(key)} className="text-cordel-ocre focus:ring-cordel-ocre" />
                      {t('lutherie.createSupplySheetLabel')}
                    </label>
                  )}
                </div>
              );
            })
          )}
        </div>
        <div className="flex justify-between mt-2">
          <CordelButton variant="default" onClick={() => setStep(1)}>{t('lutherie.btnBack')}</CordelButton>
          <CordelButton variant="vert" onClick={() => setStep(3)}>{t('lutherie.btnNext')}</CordelButton>
        </div>
      </div>
    );
  };

  const renderStep3 = () => {
    const toolsEntries = Object.entries(manifest.toolsManifest || {});
    return (
      <div className="flex flex-col gap-3 text-left">
        <p className="text-[10px] text-stone-600 italic">{t('lutherie.toolsRequirementDesc')}</p>
        <div className="max-h-48 overflow-y-auto border border-dashed border-cordel-wood/30 rounded p-2 flex flex-col gap-2">
          {toolsEntries.length === 0 ? (
            <span className="text-[10px] italic opacity-50">{t('lutherie.noToolsDeclaredOrLegacy')}</span>
          ) : (
            toolsEntries.map(([key, data]) => {
              const alreadyExists = toolsList.some((toolItem) => toolItem.nom.trim().toLowerCase() === key);
              return (
                <div key={key} className="flex items-center justify-between bg-white p-2 rounded shadow-sm text-[11px]">
                  <div className="flex flex-col">
                    <strong className="text-encre-noire">{data.nom}</strong>
                    <span className="text-[9px] text-stone-500">
                      {data.isResident ? t('lutherieUi.toolResidentLabel') : t('lutherieUi.toolMobileBadge')}
                    </span>
                  </div>
                  {alreadyExists ? (
                    <span className="text-green-600 font-bold text-[9px] flex items-center gap-1">{t('lutherie.availableBadge')}</span>
                  ) : (
                    <label className="flex items-center gap-1.5 cursor-pointer text-cordel-wood font-bold text-[9px]">
                      <input type="checkbox" checked={toolsToCreate.has(key)} onChange={() => toggleTool(key)} className="text-cordel-ocre focus:ring-cordel-ocre" />
                      {t('lutherie.createToolLabel')}
                    </label>
                  )}
                </div>
              );
            })
          )}
        </div>
        <div className="flex justify-between mt-2 pt-2 border-t border-dashed border-cordel-master-dark/20">
          <CordelButton variant="default" onClick={() => setStep(2)}>{t('lutherie.btnBack')}</CordelButton>
          <CordelButton variant="vert" useExtremeBorder={true} onClick={handleFinalizeImport} disabled={loading}>
            {t('lutherie.btnImportModelAction')}
          </CordelButton>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md">
        <CordelCard variant="default" className="p-5 flex flex-col gap-4 relative mt-2 sm:mt-0">
          <button
            type="button"
            onClick={onClose}
            disabled={loading && uploadProgress !== ''}
            className="absolute top-2 right-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer select-none touch-manipulation disabled:opacity-30 z-10"
            title={t('common.close')}
            aria-label={t('common.close')}
          >
            <XiloClose size={18} />
          </button>

          <h3 className="text-sm font-black text-cordel-wood uppercase border-b-2 border-dashed border-cordel-wood/20 pb-2 pr-12 break-words">
            {t('lutherie.importWizardTitle')}
          </h3>

          {manifest && !error && (
            <div className="flex justify-center items-center gap-2 text-[10px] font-bold text-stone-400 mb-2">
              <span className={step >= 1 ? 'text-cordel-wood' : ''}>{t('lutherie.stepInspection')}</span>
              <span>-</span>
              <span className={step >= 2 ? 'text-cordel-wood' : ''}>{t('lutherie.stepSupplies')}</span>
              <span>-</span>
              <span className={step >= 3 ? 'text-cordel-wood' : ''}>{t('lutherie.stepTools')}</span>
            </div>
          )}

          {loading && !manifest && !error && (
            <div className="text-center py-6 text-xs text-stone-500 font-bold uppercase tracking-wider animate-pulse">
              {t('lutherie.readingArchiveNotice')}
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded text-center font-bold">
              {error}
            </div>
          )}

          {manifest && !error && step === 1 && renderStep1()}
          {manifest && !error && step === 2 && renderStep2()}
          {manifest && !error && step === 3 && renderStep3()}

          {loading && uploadProgress && (
            <div className="mt-2 text-center text-[10px] text-cordel-vert font-bold animate-pulse">
              {uploadProgress}
            </div>
          )}
        </CordelCard>
      </div>
    </div>
  );
}
