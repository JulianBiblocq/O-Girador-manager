/**
 * Construit le payload de fiche technique Varal pour un chantier d'atelier de fabrication
 * à partir des modèles d'instruments et des pièces ciblées.
 */
export function buildWorkshopTutorialPayload({ piece, models = [], materiauxRequis = [], outilsRequis = [] }) {
  const foundModel = models.find(
    (m) => m.nom === piece.modelNom || m.type === piece.modelType || m.parts?.some((p) => p.id === piece.partId)
  );
  const foundPart = foundModel?.parts?.find(
    (p) => p.id === piece.partId || p.nom.toLowerCase() === piece.nomPiece.toLowerCase()
  );

  const etapesRaw = foundPart?.chapitres || [];
  const etapesFabrication = etapesRaw.length > 0
    ? etapesRaw.map((chap, idx) => ({
        id: chap.id || idx,
        sousTitre: chap.titre || `Étape ${idx + 1}`,
        description: chap.texte || '',
        imageUrl: chap.photoUrl || '',
        materiaux: Array.isArray(chap.materiaux) ? chap.materiaux : [],
        outils: Array.isArray(chap.outils) ? chap.outils : []
      }))
    : [
        {
          id: piece.etapeCibleIndex || 0,
          sousTitre: piece.titreEtape || "Étape d'usinage",
          description: piece.consigneEtape || 'Suivez les consignes de travail transmises par le Mestre pour cette étape.',
          imageUrl: '',
          materiaux: piece.stepMateriaux || [],
          outils: piece.stepOutils || []
        }
      ];

  return {
    id: piece.partId || piece.projetId || 'workshop_part',
    titre: `${piece.modelNom || 'Instrument'} — ${piece.nomPiece}`,
    instrumentConcerne: piece.modelType || piece.modelNom || "Instrument d'atelier",
    materielRequis: materiauxRequis.length > 0 ? materiauxRequis : (foundPart?.materiels || []),
    outilsNecessaires: outilsRequis.length > 0 ? outilsRequis : (foundPart?.outils || []),
    contenuFabrication: foundPart?.description || `Fiche technique pour la confection et l'assemblage de : ${piece.nomPiece}. Travail ciblé sur l'étape : ${piece.titreEtape}.`,
    visuelAnimeUrl: foundPart?.visuelAnimeUrl || '',
    etapesFabrication,
    notesLexique: foundPart?.notesLexique || []
  };
}
