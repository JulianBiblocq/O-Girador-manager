import React from 'react';
import { useTranslation } from '../LanguageContext';
import EmailServiceStatusBanner from './blocks/EmailServiceStatusBanner';
import FeaturedVideoStudioBlock from './blocks/FeaturedVideoStudioBlock';
import YouTubePlaylistsBlock from './blocks/YouTubePlaylistsBlock';
import NewsletterSubscribersBlock from './blocks/NewsletterSubscribersBlock';
import BrevoIntegrationBlock from './blocks/BrevoIntegrationBlock';
import FramaspaceIntegrationBlock from './blocks/FramaspaceIntegrationBlock';

/**
 * Composant d'administration dédié au pôle Studio pour la gestion de la Communication
 * (statut d'envoi e-mails, carrousel « Vidéo à la une », playlists YouTube,
 * export/synchronisation newsletter Brevo et dépôt Framaspace).
 */
export default function TabCommunication({ formData, handleChange, groupId, saving, t: propT }) {
  const { t: hookT, locale } = useTranslation();
  const t = typeof propT === 'function' ? propT : hookT;
  const resolvedGroupId = formData?.groupId || groupId;

  return (
    <div className="flex flex-col gap-6 text-left select-none">
      <EmailServiceStatusBanner formData={formData} t={t} />

      <FeaturedVideoStudioBlock
        formData={formData}
        handleChange={handleChange}
        groupId={resolvedGroupId}
        disabled={saving}
        t={t}
      />

      <YouTubePlaylistsBlock
        formData={formData}
        handleChange={handleChange}
        disabled={saving}
      />

      <NewsletterSubscribersBlock
        groupId={resolvedGroupId}
        locale={locale}
        t={t}
      />

      <BrevoIntegrationBlock formData={formData} handleChange={handleChange} saving={saving} />

      <FramaspaceIntegrationBlock
        groupId={resolvedGroupId}
        formData={formData}
        handleChange={handleChange}
        saving={saving}
        isStandalone={false}
      />
    </div>
  );
}
