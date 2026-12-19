/**
 * Tiroirs accordéons bilingues (FR / PT-BR) du sous-onglet 4 :
 * Volet A (Photos & Vidéos — 3 solutions) et Volet B (E-mails & Brevo — 2 options).
 */

import { setupGuideTab4ArchiveAccordionItem } from './setupGuideTab4ArchiveAccordion.js';

export const setupGuideTab4Accordions = [
  {
    id: 'medias-stockage-volet',
    title: {
      fr: 'Volet A — Stocker les Photos & Vidéos',
      pt: 'Parte A — Armazenar Fotos e Vídeos'
    },
    items: [
      {
        id: 'drive-generique',
        badge: { fr: 'Universel', pt: 'Universal' },
        icon: '📁',
        title: {
          fr: 'Tous les Drives compatibles (Google Drive, Dropbox, OneDrive, kDrive…)',
          pt: 'Todos os Drives compatíveis (Google Drive, Dropbox, OneDrive, kDrive…)'
        },
        steps: [
          {
            fr: "1. Créez un dossier sur le Drive de l'association et activez le partage par lien (avec droit d'ajout pour récolter les vidéos d'atelier ou photos QR Code, ou en lecture seule pour diffuser un album trié).",
            pt: '1. Crie uma pasta no Drive da associação e ative o compartilhamento por link (com permissão de envio para coletar vídeos e fotos por QR Code, ou somente leitura para compartilhar um álbum selecionado).'
          },
          {
            fr: "2. Collez ce lien dans Configuration > Modules, Apparence & Médias (dépôt vidéo par défaut) ou dans Studio > Médiathèque Photos (dossier racine et albums par événement).",
            pt: '2. Cole esse link em Configuração > Módulos, Aparência e Mídias (pasta padrão de vídeos) ou em Estúdio > Midiateca de Fotos (pasta principal e álbuns por evento).'
          }
        ]
      },
      {
        id: 'drive-framaspace',
        badge: { fr: 'Coup de cœur associatif', pt: 'Recomendado' },
        icon: '💜',
        title: {
          fr: 'Framaspace / Nextcloud (Recommandé pour les associations)',
          pt: 'Framaspace / Nextcloud (Recomendado para associações)'
        },
        steps: [
          {
            fr: "Dépôt photo et vidéo par QR Code sans aucun compte et à l'aveugle grâce à l'option « Dépôt de fichiers uniquement (File drop) ».",
            pt: 'Envio de fotos e vídeos por QR Code sem criar conta e sem expor os arquivos já enviados, usando a opção « Somente envio de arquivos (File drop) ».'
          },
          {
            fr: "Lecture des albums photo dans une vraie galerie intégrée, directement dans Organizador.",
            pt: 'Visualização dos álbuns em uma galeria integrada real, sem sair do Organizador.'
          },
          {
            fr: "Création automatique des dossiers de concerts : renseignez l'adresse Framaspace, votre identifiant et un Mot de passe d'application (créé sur Framaspace dans Paramètres > Sécurité) dans Studio > Médiathèque Photos ou Studio > Communication & Brevo.",
            pt: 'Criação automática das pastas de apresentações: informe o endereço do Framaspace, o usuário e uma Senha de aplicativo (criada no Framaspace em Configurações > Segurança) em Estúdio > Midiateca de Fotos ou Estúdio > Comunicação e Brevo.'
          }
        ]
      },
      {
        id: 'youtube-unlisted',
        badge: { fr: 'Pédagogie', pt: 'Pedagogia' },
        icon: '🎬',
        title: {
          fr: 'YouTube en mode « Non répertorié »',
          pt: 'YouTube no modo « Não listado »'
        },
        steps: [
          {
            fr: "Idéal pour diffuser gratuitement et en privé les vidéos pédagogiques validées par la direction artistique, sans alourdir votre espace de stockage.",
            pt: 'Ideal para compartilhar gratuitamente e em modo privado os vídeos pedagógicos aprovados pela direção artística, sem ocupar espaço de arquivos.'
          },
          {
            fr: "Rangez vos vidéos en playlists par pupitre puis reliez-les dans Configuration > Modules, Apparence & Médias ou Studio > Communication & Brevo.",
            pt: 'Organize os vídeos em playlists por naipe e vincule-as em Configuração > Módulos, Aparência e Mídias ou Estúdio > Comunicação e Brevo.'
          }
        ]
      }
    ]
  },
  {
    id: 'medias-emails-volet',
    title: {
      fr: 'Volet B — E-mails officiels & Newsletters',
      pt: 'Parte B — E-mails oficiais e Newsletters'
    },
    items: [
      {
        id: 'email-option-a',
        badge: { fr: 'Par défaut', pt: 'Padrão' },
        icon: '✉️',
        title: {
          fr: "Option A : Garder l'envoi intégré de l'application (zéro compte à créer)",
          pt: 'Opção A: Manter o envio integrado do aplicativo (sem criar conta)'
        },
        steps: [
          {
            fr: "Saisissez simplement le Nom d'expéditeur et l'Adresse e-mail de réponse dans Configuration > Communication, E-mails & Automatisations.",
            pt: 'Informe apenas o Nome do remetente e o E-mail de resposta em Configuração > Comunicação, E-mails e Automações.'
          },
          {
            fr: "L'application expédie vos invitations, devis et contrats, et toutes les réponses arrivent directement dans la boîte de l'association. Les inscrits de la Vitrine restent récupérables à tout moment via « Exporter les abonnés (CSV) » dans Studio > Communication & Brevo (ou Vitrine > Réseaux & Newsletter).",
            pt: 'O aplicativo envia convites, orçamentos e contratos e todas as respostas chegam direto na caixa da associação. Os inscritos da Vitrine podem ser baixados a qualquer hora em « Exportar assinantes (CSV) » no Estúdio > Comunicação e Brevo (ou Vitrine > Redes e Newsletter).'
          }
        ]
      },
      {
        id: 'email-option-b-brevo',
        badge: { fr: '300 e-mails/jour gratuits', pt: '300 e-mails/dia grátis' },
        icon: '📨',
        title: {
          fr: 'Option B : Raccorder un compte gratuit Brevo (RGPD, Studio & Diffusion)',
          pt: 'Opção B: Conectar uma conta gratuita Brevo (LGPD/RGPD, Estúdio e Difusão)'
        },
        steps: [
          {
            fr: "1. Créez un compte gratuit sur Brevo et faites valider l'adresse officielle de l'association dans Paramètres > Expéditeurs, Domaines & IP > Expéditeurs (statut Vérifiée).",
            pt: '1. Crie uma conta gratuita no Brevo e valide o endereço oficial da associação em Configurações > Remetentes, Domínios e IP > Remetentes (status Verificado).'
          },
          {
            fr: "2. Créez ou repérez votre liste d'abonnés dans Contacts > Listes et notez uniquement son numéro (par exemple saisir 3 si Brevo affiche #3).",
            pt: '2. Crie ou localize sua lista de assinantes em Contatos > Listas e anote apenas o número (por exemplo, digite 3 se o Brevo mostrar #3).'
          },
          {
            fr: "3. Générez une Clé API v3 dans Paramètres > SMTP & API > Clés API et collez-la avec le numéro de liste dans Configuration > Communication, E-mails & Automatisations (ou Studio > Communication & Brevo) : chaque inscrit sur la Vitrine rejoint alors automatiquement Brevo et l'outil Lettres d'info du Studio prépare directement vos brouillons.",
            pt: '3. Gere uma Chave API v3 em Configurações > SMTP e API > Chaves API e cole-a junto com o número da lista em Configuração > Comunicação, E-mails e Automações (ou Estúdio > Comunicação e Brevo): cada inscrito na Vitrine entra automaticamente no Brevo e o Estúdio prepara seus rascunhos de campanha.'
          },
          {
            fr: "4. (Optionnel — Nom de domaine personnalisé chez OVH, o2switch, Gandi…) Activez l'envoi sur domaine personnalisé et copiez chez votre hébergeur les lignes DNS (SPF / DKIM) affichées pour certifier le domaine.",
            pt: '4. (Opcional — Domínio próprio na Registro.br, OVH, Locaweb…) Ative o envio com domínio próprio e copie no painel do provedor os registros DNS (SPF / DKIM) exibidos para certificar o domínio.'
          },
          {
            fr: "5. (Pôle Diffusion) Une fois la Clé API v3 de l'association enregistrée dans Configuration > Communication, E-mails & Automatisations et vos modèles enregistrés en statut Actif dans Brevo (avec adresse de réponse de l'association et lien de désinscription), l'équipe peut planifier ses vagues de prospection par tranches, suivre les retours techniques (ouvertures, rebonds, désinscriptions) et préparer ses relances directement depuis le Pôle Diffusion.",
            pt: '5. (Polo Difusão) Assim que a Chave API v3 da associação for registrada em Configuração > Comunicação, E-mails & Automações e os modelos estiverem salvos com status Ativo no Brevo (com e-mail de resposta da associação e link de descadastro), a equipe pode agendar ondas de prospecção em lotes, acompanhar os retornos técnicos (aberturas, rejeições, descadastros) e preparar seus retornos diretamente pelo Polo Difusão.'
          }
        ]
      },
      setupGuideTab4ArchiveAccordionItem
    ]
  }
];
