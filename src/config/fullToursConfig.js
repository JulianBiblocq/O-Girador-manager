import { canAccessTabPermission } from '../utils/permissionUtils.js';
import { resolveEffectiveUserTags } from '../utils/tagUtils.js';

/**
 * Configuration des 4 parcours guidés complets multi-onglets bilingues (FR / PT-BR)
 * filtrés selon les droits effectifs (Double Vue stricte).
 */
export const FULL_TOURS_DEFINITIONS = [
  {
    id: 'member-first-steps',
    icon: '🥁',
    alwaysAvailable: true,
    title: { fr: 'Premiers pas dans l’espace membre', pt: 'Primeiros passos no espaço do integrante' },
    description: {
      fr: 'Découvre l’Accueil, ton Profil, l’Agenda, le Répertoire, le Varal et le Porte-Voix.',
      pt: 'Conheça o Início, seu Perfil, a Programação, o Repertório, o Varal e o Porta-Voz.'
    },
    steps: [
      { pole: 'accueil', tab: 'dashboard', target: 'tour-accueil-dashboard',
        fr: 'Voici ton Accueil : retrouve en un clin d’œil les annonces, tes prochains rendez-vous et ton profil.',
        pt: 'Este é o seu Início: veja rapidamente os avisos, seus próximos compromissos e seu perfil.' },
      { pole: 'mon-espace', tab: 'profil', target: 'tour-profil-section',
        fr: 'Dans Mon Profil, mets à jour tes coordonnées, tes pupitres souhaités et tes mensurations.',
        pt: 'Em Meu Perfil, atualize seus contatos, naipes desejados e medidas corporais.' },
      { pole: 'mon-espace', tab: 'agenda', target: 'tour-agenda-list',
        fr: 'Sur l’Agenda, confirme ta présence en 1 clic et organise ton covoiturage.',
        pt: 'Na Programação, confirme sua presença em 1 clique e combine sua carona.' },
      { pole: 'mon-espace', tab: 'repertoire', target: 'tour-repertoire-list',
        fr: 'Dans le Répertoire, écoute les morceaux, ouvre Sequenciador ou Cantador et note ton niveau d’aisance.',
        pt: 'No Repertório, ouça as músicas, abra o Sequenciador ou Cantador e registre seu nível de conforto.' },
      { pole: 'mon-espace', tab: 'varal', target: 'tour-varal-ropes',
        fr: 'Sur le Varal, explore les paroles, livrets culturels et documents partagés.',
        pt: 'No Varal, explore letras de cantos, livretos culturais e documentos compartilhados.' },
      { pole: 'mon-espace', tab: 'forum', target: 'tour-forum-hub',
        fr: 'Enfin, échange sur Le Zap, les salons du Porte-Voix et tes messages privés.',
        pt: 'Por fim, converse no O Zap, nas salas do Porta-Voz e nas mensagens privadas.' }
    ]
  },
  {
    id: 'admin-setup-association',
    icon: '⚙️',
    title: { fr: 'Configurer l’association & déléguer au Bureau', pt: 'Configurar a associação e delegar à Diretoria' },
    description: {
      fr: 'Paramètre l’identité légale, les pupitres, les badges, les droits d’accès et les modules.',
      pt: 'Configure identidade legal, naipes, insígnias, permissões e módulos do grupo.'
    },
    steps: [
      { pole: 'config', tab: 'config-identity', target: 'config-identity-legal',
        fr: 'Renseigne l’identité légale, la devise (EUR/BRL) et la langue par défaut de l’association.',
        pt: 'Preencha a identidade legal, a moeda (EUR/BRL) e o idioma padrão da associação.' },
      { pole: 'config', tab: 'config-profile', target: 'config-profile-pupitres',
        fr: 'Adapte les pupitres, l’univers musical et l’interrupteur Section Danse dans le profil d’inscription.',
        pt: 'Ajuste os naipes, o universo musical e a opção Ala de Dança na ficha de inscrição.' },
      { pole: 'config', tab: 'config-badges', target: 'config-badges-create',
        fr: 'Crée tes badges avec libellés masculin/féminin et définis leurs héritages hiérarchiques.',
        pt: 'Crie suas insígnias com rótulos masculino/feminino e defina as heranças hierárquicas.' },
      { pole: 'config', tab: 'config-security', target: 'config-security-matrix',
        fr: 'Délègue finement chaque pôle et sous-onglet aux badges du Bureau dans les droits d’accès.',
        pt: 'Delegue cada polo e sub-aba às insígnias da Diretoria na matriz de permissões.' },
      { pole: 'config', tab: 'config-modules', target: 'config-modules-admin-poles',
        fr: 'Active uniquement les pôles utiles et les applications O Girador souhaitées.',
        pt: 'Ative apenas os polos úteis e os aplicativos O Girador desejados.' }
    ]
  },
  {
    id: 'manager-event-lifecycle',
    icon: '📅',
    title: { fr: 'Créer et piloter un événement', pt: 'Criar e conduzir um evento' },
    description: {
      fr: 'Planifie la date, suis les confirmations et prépare le plan de scène ou la logistique.',
      pt: 'Agende a data, acompanhe confirmações e prepare o mapa de palco ou a logística.'
    },
    steps: [
      { pole: 'secretariat', tab: 'studio-events', target: 'tour-studio-events-registry',
        fr: 'Planifie la répétition, la sortie ou le sondage de dates depuis le Registre des dates.',
        pt: 'Agende o ensaio, apresentação ou enquete de datas no Registro de datas.' },
      { pole: 'mon-espace', tab: 'agenda', target: 'tour-agenda-list', optionalMemberBridge: true,
        fr: 'Vérifie la fiche événement telle que les membres la voient : présences, programme et covoiturage.',
        pt: 'Confira a ficha do evento como os integrantes veem: presenças, programa e caronas.' },
      { pole: 'mestre', tab: 'mestre-stage-layout', target: 'mestre-stage-grid',
        fr: 'Dispose les musiciens et danseurs confirmés sur le plan de scène du spectacle.',
        pt: 'Posicione músicos e dançarinos confirmados no mapa de palco da apresentação.' },
      { pole: 'logistique', tab: 'inventory', target: 'inventory-filter-bar',
        fr: 'Contrôle la disponibilité du parc matériel et prépare les instruments pour le déplacement.',
        pt: 'Confira a disponibilidade do acervo de instrumentos e prepare a logística da saída.' }
    ]
  },
  {
    id: 'treasurer-season-flow',
    icon: '💶',
    title: { fr: 'Piloter les cotisations et la trésorerie', pt: 'Conduzir as mensalidades e a tesouraria' },
    description: {
      fr: 'Suis la synthèse des comptes, pointe les cotisations, rembourse les frais et exporte les bilans.',
      pt: 'Acompanhe o resumo das contas, registre mensalidades, reembolse despesas e exporte balanços.'
    },
    steps: [
      { pole: 'tresorerie', tab: 'dashboard-finance', target: 'tour-treasury-dashboard',
        fr: 'Consulte les soldes consolidés, l’évolution de la saison et les indicateurs clés de trésorerie.',
        pt: 'Consulte os saldos consolidados, a evolução da temporada e os indicadores financeiros.' },
      { pole: 'tresorerie', tab: 'cotisations', target: 'tour-treasury-cotisations',
        fr: 'Pointe les adhésions encaissées, exonérations et cautions matériel par adhérent.',
        pt: 'Registre adesões recebidas, isenções e cauções de equipamentos por integrante.' },
      { pole: 'tresorerie', tab: 'frais-km', target: 'tour-treasury-expenses',
        fr: 'Valide et rembourse les notes de frais kilométriques et achats avancés par les membres.',
        pt: 'Valide e reembolse pedidos de reembolso quilométrico e despesas dos integrantes.' },
      { pole: 'tresorerie', tab: 'reports-exports', target: 'tour-treasury-exports',
        fr: 'Génère les exports comptables CSV/PDF et le bilan financier pour l’Assemblée Générale.',
        pt: 'Gere exportações contábeis CSV/PDF e o balanço financeiro para a Assembleia Geral.' }
    ]
  }
];

/**
 * Filtre les 4 parcours complets selon les droits effectifs de l'utilisateur
 * (Double Vue stricte : un adhérent simple ne voit que `member-first-steps`).
 */
export function getAvailableFullTours({
  profileData,
  permissionsMatrice,
  userTags = [],
  tagsDisponibles = [],
  isMasterKeyActive = false,
  checkTabAccess = null
} = {}) {
  const isSimulated = Boolean(profileData?.isSimulated);
  const effectiveBreakGlass = isSimulated ? false : Boolean(isMasterKeyActive);
  const effectiveTags = resolveEffectiveUserTags(
    userTags?.length ? userTags : (profileData?.tags || []),
    tagsDisponibles
  );

  const canTab = (tabId, poleId) => {
    if (typeof checkTabAccess === 'function') return Boolean(checkTabAccess(tabId, poleId));
    return canAccessTabPermission(tabId, poleId, profileData, permissionsMatrice, effectiveTags, effectiveBreakGlass, tagsDisponibles);
  };

  return FULL_TOURS_DEFINITIONS.map((tour) => {
    if (tour.alwaysAvailable) return tour;
    if (tour.id === 'manager-event-lifecycle') {
      const hasManagerRole = canTab('studio-events', 'secretariat') || canTab('mestre-stage-layout', 'mestre') || canTab('inventory', 'logistique');
      if (!hasManagerRole) return null;
      const steps = tour.steps.filter((s) => s.optionalMemberBridge || canTab(s.tab, s.pole));
      return steps.length >= 2 ? { ...tour, steps } : null;
    }
    const steps = tour.steps.filter((s) => canTab(s.tab, s.pole));
    return steps.length > 0 ? { ...tour, steps } : null;
  }).filter(Boolean);
}
