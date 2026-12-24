/**
 * Dictionnaire bilingue FR / PT-BR des techniques percussives, équipements Alfaia
 * et légende de mains Timbal pour la Légende (Bula) dynamique et MusicXML 4.0.
 */

export const ALFAIA_EQUIPMENT_LABELS = {
  macaneta: {
    fr: 'Maçaneta (2 baguettes épaisses)',
    pt: 'Maçaneta (2 baquetas grossas)',
  },
  fina: {
    fr: 'Baguette fine (Abafado)',
    pt: 'Baqueta fina (Abafado)',
  },
  bacalhau: {
    fr: 'Bacalhau (Baguette fine / fouet)',
    pt: 'Bacalhau',
  },
};

export const TECHNIQUE_BULA_LABELS = {
  alfaia_dominant: { fr: 'Main dominante (frappe ouverte)', pt: 'Mão dominante (batida aberta)' },
  alfaia_dominant_ghost: { fr: 'Main dominante (coup faible)', pt: 'Mão dominante (toque fraco)' },
  alfaia_macaneta: { fr: 'Main faible (baguette de réponse)', pt: 'Mão fraca (baqueta de resposta)' },
  alfaia_macaneta_ghost: { fr: 'Main faible (coup faible)', pt: 'Mão fraca (toque fraco)' },
  alfaia_abafado: { fr: 'Abafado (baguette fine)', pt: 'Abafado (baqueta fina)' },
  alfaia_bacalhau: { fr: 'Bacalhau (fouet / rim)', pt: 'Bacalhau' },
  aro: { fr: 'Aro (cerclage)', pt: 'Aro' },
  clic: { fr: 'Clic (baguettes)', pt: 'Clique (baquetas)' },
  caixa_right: { fr: 'Main droite', pt: 'Mão direita' },
  caixa_ghost_right: { fr: 'Coup faible droite', pt: 'Toque fraco direita' },
  caixa_left: { fr: 'Main gauche', pt: 'Mão esquerda' },
  caixa_ghost_left: { fr: 'Coup faible gauche', pt: 'Toque fraco esquerda' },
  caixa_rimshot: { fr: 'Rimshot (D au-dessus / E en dessous)', pt: 'Rimshot (D acima / E abaixo)' },
  caixa_fla: { fr: 'Fla / Flam (D au-dessus / E en dessous)', pt: 'Fla / Flam (D acima / E abaixo)' },
  caixa_rufada: { fr: 'Rufada / Roulement (D / E)', pt: 'Rufada (D / E)' },
  gongue_grave: { fr: 'Zone grave — bord', pt: 'Zona grave — borda' },
  gongue_grave_ghost: { fr: 'Zone grave (coup faible)', pt: 'Zona grave (toque fraco)' },
  gongue_aigu: { fr: 'Zone aiguë — corps', pt: 'Zona aguda — campânula' },
  gongue_aigu_ghost: { fr: 'Zone aiguë (coup faible)', pt: 'Zona aguda (toque fraco)' },
  gongue_mute: { fr: 'Étouffé (Abafado)', pt: 'Abafado' },
  agbe_basse: { fr: 'Paume gauche (basse)', pt: 'Palma esquerda (grave)' },
  agbe_basse_soft: { fr: 'Paume gauche (léger)', pt: 'Palma esquerda (leve)' },
  agbe_retour: { fr: 'Retour droite (filet)', pt: 'Retorno direita (rede)' },
  agbe_retour_soft: { fr: 'Retour droite (léger)', pt: 'Retorno direita (leve)' },
  agbe_salto: { fr: 'Salto (lancer haut)', pt: 'Salto (lançamento alto)' },
  agbe_volta: { fr: 'Volta (réception bas)', pt: 'Volta (recepção baixa)' },
  mineiro_pousser: { fr: 'Pousser (↑)', pt: 'Empurrar (↑)' },
  mineiro_pousser_soft: { fr: 'Pousser léger (↑)', pt: 'Empurrar leve (↑)' },
  mineiro_lateral: { fr: 'Latéral', pt: 'Lateral' },
  mineiro_tirer: { fr: 'Tirer (↓)', pt: 'Puxar (↓)' },
  mineiro_tirer_soft: { fr: 'Tirer léger (↓)', pt: 'Puxar leve (↓)' },
  timbal_basse: { fr: 'Basse (centre)', pt: 'Grave (centro)' },
  timbal_doigts: { fr: 'Doigts (coup faible)', pt: 'Dedos (toque fraco)' },
  timbal_preso: { fr: 'Preso (tonique fermée)', pt: 'Preso (tônica fechada)' },
  timbal_aberto: { fr: 'Aberto (tonique ouverte)', pt: 'Aberto (tônica aberta)' },
  timbal_fla_aberto: { fr: 'Fla Aberto', pt: 'Fla Aberto' },
  timbal_slap_ferme: { fr: 'Slap fermé', pt: 'Slap fechado' },
  timbal_slap_ouvert: { fr: 'Slap ouvert', pt: 'Slap aberto' },
  timbal_fla_slap: { fr: 'Fla claqué', pt: 'Fla estalado' },
  timbal_clap: { fr: 'Clap / Palma', pt: 'Palma / Clap' },
  palmas_clap: { fr: 'Palma (claquement de mains)', pt: 'Palma' },
  apito_short: { fr: 'Sifflet court', pt: 'Apito curto' },
  apito_long: { fr: 'Sifflet tenu', pt: 'Apito longo' },
  apito_stop: { fr: 'Arrêt sec sifflet', pt: 'Corte seco do apito' },
  barulho: { fr: 'Barulho (roulement tenu)', pt: 'Barulho (rufo sustentado)' },
  barulho_stop: { fr: 'Arrêt sec (Barulho)', pt: 'Corte seco (Barulho)' },
};

/**
 * Résout le libellé FR ou PT-BR d'un équipement Alfaia (`macaneta`, `fina`, `bacalhau`).
 */
export function getAlfaiaEquipmentLabel(equipment, lang = 'fr') {
  const normLang = lang === 'pt' || lang === 'br' ? 'pt' : 'fr';
  const entry = ALFAIA_EQUIPMENT_LABELS[equipment] || ALFAIA_EQUIPMENT_LABELS.macaneta;
  return entry[normLang];
}

/**
 * Résout le libellé FR ou PT-BR d'une technique percussive.
 */
export function getTechniqueBulaLabel(techniqueId, lang = 'fr') {
  const normLang = lang === 'pt' || lang === 'br' ? 'pt' : 'fr';
  const entry = TECHNIQUE_BULA_LABELS[techniqueId];
  return entry ? entry[normLang] : String(techniqueId || '');
}

/**
 * Retourne la légende bilingue des symboles de mains Timbal (`□` droite / `•` gauche).
 */
export function getTimbalHandLegend(lang = 'fr') {
  const normLang = lang === 'pt' || lang === 'br' ? 'pt' : 'fr';
  return normLang === 'pt'
    ? '□ = Mão direita  •  • = Mão esquerda'
    : '□ = Main droite  •  • = Main gauche';
}
