/**
 * Pôle 1 du Manuel Interactif de Mostrador (`mo-01` à `mo-03`) :
 * Portail public marque blanche, SEO SSR & identité visuelle pure de troupe.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const MOSTRADOR_POLE_1 = Object.freeze({
  id: 'pole-1',
  num: '01',
  title: Object.freeze({
    fr: 'Identité, Thème & SEO SSR',
    pt: 'Identidade, Tema & SEO SSR'
  }),
  subtitle: Object.freeze({
    fr: 'Navigation visiteur, domaine dédié, métadonnées OpenGraph et sobriété marque blanche.',
    pt: 'Navegação do visitante, domínio próprio, metadados OpenGraph e sobriedade marca branca.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'mo-01',
      code: 'MO-01',
      poleId: 'pole-1',
      level: 'visitor',
      title: Object.freeze({
        fr: 'Portail public marque blanche & navigation visiteur',
        pt: 'Portal público marca branca & navegação do visitante'
      }),
      goal: Object.freeze({
        fr: 'Offrir une première impression claire et rapide sur ordinateur comme sur mobile.',
        pt: 'Oferecer uma primeira impressão clara e rápida no computador e no celular.'
      }),
      context: Object.freeze({
        fr: 'Chaque troupe dispose de son URL dédiée (/nom-du-groupe ou domaine personnalisé) servie en marque blanche sans surcharge interne.',
        pt: 'Cada grupo tem URL dedicada (/nome-do-grupo ou domínio próprio) em marca branca sem elementos internos.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Accédez à la vitrine publique depuis votre URL de groupe ou le lien « Voir la vitrine ».',
          'Parcourez les sections ancrées : Présentation, Agenda, Espace Pro, Galerie, Recrutement et Contact.',
          'Activez ou masquez librement chaque section depuis le pôle Mostrador d’Organizador.'
        ]),
        pt: Object.freeze([
          'Acesse a vitrine pública pela URL do grupo ou pelo botão « Ver vitrine ».',
          'Navegue pelas seções: Apresentação, Agenda, Espaço Pro, Galeria, Recrutamento e Contato.',
          'Exiba ou oculte cada seção livremente pelo polo Mostrador no Organizador.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Mostrador ne charge aucun papier peint interne : la lecture reste lumineuse et centrée sur votre identité.',
        pt: 'O Mostrador mantém visual limpo sem texturas internas, destacando a identidade do seu grupo.'
      }),
      media: buildLightGuideMedia(
        'mo-01',
        'video',
        'Parcours complet de la vitrine publique Mostrador en marque blanche',
        'Navegação completa da vitrine pública Mostrador em marca branca'
      )
    }),
    Object.freeze({
      id: 'mo-02',
      code: 'MO-02',
      poleId: 'pole-1',
      level: 'comms',
      title: Object.freeze({
        fr: 'Référencement SEO local & aperçu OpenGraph SSR',
        pt: 'SEO local & prévia OpenGraph SSR'
      }),
      goal: Object.freeze({
        fr: 'Être facilement trouvé sur les moteurs de recherche et afficher une belle carte lors des partages.',
        pt: 'Ser facilmente encontrado em buscadores e exibir um cartão bonito ao compartilhar links.'
      }),
      context: Object.freeze({
        fr: 'Le rendu serveur (serveDynamicApp) injecte dynamiquement titre, description, favicon et visuel de partage propres à chaque troupe.',
        pt: 'A renderização no servidor (serveDynamicApp) injeta título, descrição, favicon e imagem próprios de cada grupo.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Renseignez le titre SEO, la description courte et les mots-clés locaux dans l’onglet Général.',
          'Précisez votre ville d’ancrage et la phrase d’accroche du bandeau principal.',
          'Partagez le lien de la vitrine dans une messagerie pour vérifier l’aperçu automatique.'
        ]),
        pt: Object.freeze([
          'Preencha título SEO, descrição curta e palavras-chave locais na aba Geral.',
          'Informe a cidade-sede e a frase de destaque do topo da vitrine.',
          'Compartilhe o link em um aplicativo de mensagens para conferir a prévia automática.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Mentionner votre ville et votre style musical améliore directement le repérage par les festivals locaux.',
        pt: 'Incluir cidade e estilo musical ajuda festivais e produtores locais a encontrarem seu grupo.'
      }),
      media: buildLightGuideMedia(
        'mo-02',
        'image',
        'Configuration SEO et métadonnées OpenGraph dynamiques de Mostrador',
        'Configuração de SEO e metadados OpenGraph dinâmicos do Mostrador'
      )
    }),
    Object.freeze({
      id: 'mo-03',
      code: 'MO-03',
      poleId: 'pole-1',
      level: 'comms',
      title: Object.freeze({
        fr: 'Palette graphique, typographies & logo pur de troupe',
        pt: 'Paleta de cores, tipografia & logo puro do grupo'
      }),
      goal: Object.freeze({
        fr: 'Habiller la vitrine aux couleurs exactes du collectif tout en gardant un contraste irréprochable.',
        pt: 'Vestir a vitrine com as cores oficiais do coletivo mantendo ótima leitura.'
      }),
      context: Object.freeze({
        fr: 'Mostrador affiche le logo pur de la troupe (publicTheme.logoUrl), distinct du sceau combiné utilisé dans Organizador.',
        pt: 'O Mostrador exibe o logo puro do grupo (publicTheme.logoUrl), separado do selo combinado do Organizador.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Choisissez les couleurs primaire, secondaire, de fond et de boutons dans l’onglet Apparence.',
          'Sélectionnez la paire de typographies Titres / Texte adaptée à l’identité de votre groupe.',
          'Enregistrez : les variables CSS --public-* s’appliquent instantanément sur Mostrador.'
        ]),
        pt: Object.freeze([
          'Escolha cores primária, secundária, fundo e botões na aba Aparência.',
          'Defina a dupla de fontes Títulos / Texto alinhada à identidade do grupo.',
          'Salve para aplicar imediatamente as variáveis CSS --public-* no Mostrador.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Un contraste franc entre texte et boutons garantit une lecture confortable même en plein soleil sur mobile.',
        pt: 'Alto contraste entre texto e botões garante ótima leitura até sob sol forte no celular.'
      }),
      media: buildLightGuideMedia(
        'mo-03',
        'image',
        'Personnalisation du thème couleur et du logo pur sur Mostrador',
        'Personalização do tema de cores e logo puro no Mostrador'
      )
    })
  ])
});
