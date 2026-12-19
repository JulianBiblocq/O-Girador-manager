/**
 * Contenu bilingue (FR / PT-BR) du sous-onglet 4 du Guide de mise en route :
 * « 4. Photos, Vidéos & E-mails ».
 */

import { setupGuideTab4Accordions } from './setupGuideTab4Accordions.js';

export const setupGuideTab4MediasMails = {
  id: 'medias',
  stepNumber: 4,
  icon: '☁️',
  shortTitle: {
    fr: 'Médias & E-mails',
    pt: 'Mídias e E-mails'
  },
  title: {
    fr: '4. Photos, Vidéos & E-mails',
    pt: '4. Fotos, Vídeos e E-mails'
  },
  intro: {
    fr: "Organizador fonctionne immédiatement en autonomie et vous permet aussi de raccorder gratuitement vos comptes externes. Votre association reste ainsi 100 % propriétaire de ses dossiers photos, de ses vidéos et de sa liste d'abonnés, sans alourdir le coût de l'outil.",
    pt: 'O Organizador funciona de imediato por conta própria e também permite conectar gratuitamente suas contas externas. Assim, sua associação continua 100% dona das pastas de fotos, dos vídeos e da lista de inscritos, sem encarecer a ferramenta.'
  },
  cards: [],
  accordionGroups: setupGuideTab4Accordions,
  checklist: [
    {
      id: 'media-cloud-drive',
      label: {
        fr: 'Relier un dossier photos/vidéos (Drive, Framaspace ou playlists YouTube)',
        pt: 'Conectar uma pasta de fotos/vídeos (Drive, Framaspace ou playlists YouTube)'
      }
    },
    {
      id: 'media-emails-brevo',
      label: {
        fr: "Régler l'adresse de réponse des e-mails (et raccorder Brevo si souhaité)",
        pt: 'Definir o e-mail de resposta (e conectar o Brevo se desejar)'
      }
    }
  ],
  actions: [
    {
      id: 'go-config-comms',
      icon: '✉️',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-comms',
      label: {
        fr: 'Configurer E-mails & Relances',
        pt: 'Configurar E-mails e Lembretes'
      }
    },
    {
      id: 'go-config-modules-video',
      icon: '🎬',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-modules',
      label: {
        fr: 'Dépôt Vidéo & Playlists',
        pt: 'Envio de Vídeos e Playlists'
      }
    },
    {
      id: 'go-studio-comms',
      icon: '☁️',
      type: 'navigate-tab',
      poleId: 'studio',
      tabId: 'studio-communication',
      requiredPole: 'studio',
      label: {
        fr: 'Framaspace, Brevo & Export CSV',
        pt: 'Framaspace, Brevo e Exportar CSV'
      }
    },
    {
      id: 'go-studio-photos',
      icon: '📸',
      type: 'navigate-tab',
      poleId: 'studio',
      tabId: 'varal-photos',
      requiredPole: 'studio',
      label: {
        fr: 'Régie Photos & QR Codes',
        pt: 'Gestão de Fotos e QR Codes'
      }
    },
    {
      id: 'go-diffusion-contacts',
      icon: '📬',
      type: 'navigate-tab',
      poleId: 'diffusion',
      tabId: 'diffusion-contacts',
      requiredPole: 'diffusion',
      label: {
        fr: 'Carnet CRM & Archives (.mbox)',
        pt: 'Caderno CRM e Arquivos (.mbox)'
      }
    }
  ]
};
