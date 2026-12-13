import JSZip from 'jszip';

/**
 * Parse un fichier archive d'importation de modèle d'instrument (`.zip` Master Bundle ou `.json`).
 * Retourne le manifeste normalisé ainsi que la carte des médias extraits.
 *
 * @param {File} file Fichier sélectionné par l'utilisateur
 * @param {Function} t Fonction de traduction active
 * @returns {Promise<{ manifest: Object, extractedImages: Map<string, Blob> }>}
 */
export async function parseModelBundleFile(file, t) {
  if (file.name.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) {
      throw new Error(t('lutherieUi.importErrorMissingManifest'));
    }

    const manifestContent = await manifestFile.async('text');
    const parsedManifest = JSON.parse(manifestContent);
    const imagesMap = new Map();
    const mediasFolder = zip.folder('medias');
    if (mediasFolder) {
      mediasFolder.forEach((relativePath, fileNode) => {
        if (!fileNode.dir) {
          imagesMap.set(`medias/${relativePath}`, fileNode);
        }
      });
    }

    const blobsMap = new Map();
    for (const [imgPath, node] of imagesMap.entries()) {
      const blob = await node.async('blob');
      blobsMap.set(imgPath, blob);
    }

    return { manifest: parsedManifest, extractedImages: blobsMap };
  }

  if (file.name.endsWith('.json')) {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(t('lutherieUi.importErrorInvalidJson'));
    }

    if (parsed.version && parsed.model) {
      return { manifest: parsed, extractedImages: new Map() };
    }
    return {
      manifest: {
        version: 'legacy',
        model: parsed,
        suppliesManifest: {},
        toolsManifest: {}
      },
      extractedImages: new Map()
    };
  }

  throw new Error(t('lutherieUi.importErrorUnsupportedFormat'));
}
