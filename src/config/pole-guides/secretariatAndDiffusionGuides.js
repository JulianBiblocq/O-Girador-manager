import { makeGuide } from './guideHelpers.js';
import { diffusionGuides } from './diffusionGuides.js';

/** Guides bilingues (FR / PT-BR) des onglets du Secrétariat et ré-export du Pôle Diffusion. */
export const secretariatAndDiffusionGuides = {
  'export-annu': makeGuide({
    fr: {
      title: '📄 Annuaire Adhérents, Validation 1 Clic & Exports',
      description: 'Registre central des membres actifs, en attente et archivés avec validation d’inscription en 1 clic, filtres multicritères, édition rapide et exports.',
      steps: ['Validez en 1 clic les nouvelles inscriptions en attente et filtrez les membres par statut, pupitre, niveau ou badge.', 'Ouvrez une fiche pour compléter ses coordonnées, son pupitre ou ses justificatifs.', 'Exportez la sélection en CSV ou Excel pour vos démarches d’assurance et de préfecture.']
    },
    pt: {
      title: '📄 Cadastro de Integrantes, Aprovação 1 Clique & Exportações',
      description: 'Registro central de membros ativos, pendentes e arquivados com aprovação em 1 clique, filtros combinados, edição rápida e exportação em planilha.',
      steps: ['Aprove em 1 clique novas inscrições pendentes e filtre integrantes por status, naipe, nível ou insígnia.', 'Abra uma ficha para atualizar contatos, naipe atribuído ou comprovantes.', 'Exporte a seleção em CSV ou Excel para seguros e formalidades administrativas.']
    }
  }),
  'studio-events': makeGuide({
    fr: {
      title: '📅 Registre des Dates & Convocations',
      description: 'Vue tabulaire et chronologique de toutes les dates de la saison pour piloter les convocations, sondages d’ateliers et feuilles de route.',
      steps: ['Programmez une répétition, une prestation, un sondage d’atelier ou une réunion.', 'Contrôlez d’un coup d’œil le taux de réponse et l’équilibre des pupitres inscrits.', 'Ouvrez une date pour relancer les retardataires ou ajuster sa feuille de route.']
    },
    pt: {
      title: '📅 Registro de Datas & Convocações',
      description: 'Visão cronológica de todos os eventos da temporada para coordenar convocações, enquetes de oficinas e roteiros.',
      steps: ['Agende um ensaio, apresentação, enquete de oficina ou reunião.', 'Acompanhe rapidamente a taxa de confirmação e o equilíbrio dos naipes inscritos.', 'Abra qualquer data para enviar lembretes ou ajustar o roteiro completo.']
    }
  }),
  'varal-secretariat': makeGuide({
    fr: {
      title: '🗂️ Documents Officiels & Procès-Verbaux',
      description: 'Classement structuré des actes administratifs permanents de l’association et des comptes-rendus officiels de réunions.',
      steps: ['Consultez et mettez à jour la table des actes permanents (statuts, assurances, récépissés).', 'Archivez et partagez les procès-verbaux de réunions et d’Assemblées Générales selon les badges.']
    },
    pt: {
      title: '🗂️ Documentos Oficiais & Atas',
      description: 'Arquivamento estruturado dos documentos institucionais permanentes da associação e das atas oficiais de reuniões.',
      steps: ['Consulte e atualize a tabela de documentos permanentes (estatuto, apólices, certidões).', 'Arquive e compartilhe atas de reuniões e Assembleias Gerais conforme as insígnias de acesso.']
    },
    targets: ['sec-docs-permanent-table', 'sec-docs-reunions-table']
  }),
  'secretariat-documents': makeGuide({
    fr: {
      title: '📁 Chartes, Santé & Liens Cloud Partagés',
      description: 'Paramétrage des documents d’adhésion obligatoires (droit à l’image, aptitude médicale) et des espaces Cloud externes de collecte photo.',
      steps: ['Basculez entre l’onglet des Chartes & Santé et celui des Liens de stockage partagés.', 'Téléversez vos formulaires officiels RGPD/santé ou renseignez vos liens Dropbox, Framaspace ou Drive.', 'Enregistrez vos modifications pour mettre immédiatement à jour l’inscription et les QR codes d’événements.']
    },
    pt: {
      title: '📁 Termos, Saúde & Links Cloud Compartilhados',
      description: 'Configuração dos documentos de inscrição (direito de imagem, aptidão médica) e dos espaços externos de envio de fotos.',
      steps: ['Alterne entre a aba de Termos & Saúde e a aba de Links de armazenamento compartilhado.', 'Envie os modelos oficiais de imagem/saúde ou informe seus links Dropbox, Framaspace ou Drive.', 'Salve as alterações para atualizar imediatamente o formulário de adesão e os QR codes dos eventos.']
    },
    targets: ['sec-resources-tabs', 'sec-resources-content', 'sec-resources-save']
  }),
  ...diffusionGuides
};
