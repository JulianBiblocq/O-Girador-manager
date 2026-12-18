import React, { useEffect } from 'react';
import { isCustomDomainHost, getCachedDomainGroupId, getLastKnownTenantId } from '../utils/tenantUtils';
import { getEcosystemUrl } from '../constants/ecosystemUrls';
import { useTranslation } from './LanguageContext';

/**
 * Écran affiché lorsqu'aucune association existante ne correspond à l'adresse demandée.
 * Lève `notranslate` pendant son montage pour autoriser la traduction navigateur
 * et restaure l'état initial au démontage.
 */
export default function TenantNotFound() {
  const { t } = useTranslation();

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const htmlEl = document.documentElement;
    const prevTranslate = htmlEl.getAttribute('translate');
    htmlEl.setAttribute('translate', 'yes');

    const removedMetas = Array.from(document.head.querySelectorAll('meta[name="google"]'))
      .filter((m) => String(m.getAttribute('content') || '').toLowerCase().includes('notranslate'));
    removedMetas.forEach((m) => m.parentNode?.removeChild(m));

    return () => {
      if (prevTranslate !== 'yes') {
        htmlEl.setAttribute('translate', prevTranslate || 'no');
        if (!document.head.querySelector('meta[name="google"][content="notranslate"]')) {
          const meta = document.createElement('meta');
          meta.setAttribute('name', 'google');
          meta.setAttribute('content', 'notranslate');
          document.head.appendChild(meta);
        }
      }
    };
  }, []);

  const isLocal = typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const fallbackTenant = (getCachedDomainGroupId(hostname) || getLastKnownTenantId() || '').toLowerCase();

  const appHref = (!isLocal && isCustomDomainHost(hostname))
    ? (fallbackTenant ? `https://organizador.o-girador.com/?tenant=${encodeURIComponent(fallbackTenant)}` : 'https://organizador.o-girador.com/')
    : '/app';
  const hubHref = getEcosystemUrl('orquestrador');

  return (
    <div className="min-h-screen flex flex-col justify-center items-center py-12 bg-[var(--theme-bg)] px-4 text-center relative">
      <div className="text-6xl mb-6">🏜️</div>
      <h1 className="text-4xl font-bold text-[var(--theme-primary)] mb-4 font-cordel">
        {t('vitrine.public.notFoundTitle')}
      </h1>
      <p className="text-lg text-[var(--color-cordel-vert)] mb-8 max-w-md">
        {t('vitrine.public.notFoundDesc')}
      </p>
      <div className="flex gap-3 flex-wrap justify-center">
        <a
          href={appHref}
          className="px-6 py-3 bg-[var(--color-cordel-vert,#2d6a4f)] text-white font-bold rounded-md hover:brightness-110 transition-colors shadow-md"
        >
          {t('vitrine.public.notFoundMemberBtn')}
        </a>
        <a
          href={hubHref}
          className="px-6 py-3 bg-[var(--color-cordel-ocre,#c05621)] text-white font-bold rounded-md hover:brightness-110 transition-colors shadow-md"
        >
          {t('vitrine.public.notFoundHubBtn')}{' '}
          <span translate="no" className="notranslate">O Girador</span>
        </a>
      </div>
    </div>
  );
}
