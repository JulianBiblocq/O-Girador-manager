import React from 'react';
import { useTranslation } from '../LanguageContext';
import { isDemoMode } from '../../demo/demoManager';
import { getEcosystemUrl, isLocalEnvironment } from '../../constants/ecosystemUrls';

/**
 * Barre virale discrète du pied de page `Mostrador` (`PublicHome` & `PublicMaintenancePage`).
 * Assure la boucle d'acquisition `Mostrador` ➔ Démo en Direct ➔ `Orquestrador` en `FR` | `PT-BR`
 * tout en préservant la marque blanche prioritaire de l'association.
 */
export default function PublicGiradorFooterBar({
  variant = 'dark',
  onOpenMemberSpace = null,
  memberSpaceHref = ''
}) {
  const { t } = useTranslation();
  const inDemo = isDemoMode();
  const isLocal = isLocalEnvironment();

  const orquestradorFooterUrl = getEcosystemUrl(
    'orquestrador',
    inDemo ? '/?utm_source=demo_mostrador&utm_medium=footer' : '/?utm_source=mostrador&utm_medium=footer'
  );
  const orquestradorDiscoverUrl = getEcosystemUrl(
    'orquestrador',
    '/?utm_source=mostrador&utm_medium=footer_discover'
  );
  const liveDemoHref = isLocal
    ? '/?demo=true&app=organizador'
    : 'https://organizador.o-girador.com/?demo=true';
  const demoOrganizadorHref = isLocal
    ? '/demo?demo=true&app=organizador'
    : 'https://organizador.o-girador.com/demo?demo=true&app=organizador';

  const isLight = variant === 'light';
  const borderCls = isLight ? 'border-stone-300/60' : 'border-stone-800';
  const mutedTextCls = isLight ? 'text-stone-600' : 'text-stone-400';
  const brandLinkCls = isLight
    ? 'text-stone-900 hover:text-[var(--public-primary,#8B2A1A)] font-bold underline-offset-2 hover:underline'
    : 'text-stone-200 hover:text-amber-300 font-semibold underline-offset-2 hover:underline';
  const pillCls = isLight
    ? 'bg-stone-900 text-white hover:bg-stone-800 border-stone-900'
    : 'bg-stone-800/90 text-amber-200 hover:bg-stone-700 border-stone-700';
  const discoverCls = isLight
    ? 'text-stone-700 hover:text-stone-950 underline-offset-2 hover:underline font-semibold'
    : 'text-stone-300 hover:text-white underline-offset-2 hover:underline font-semibold';
  const memberBtnCls = isLight
    ? 'bg-stone-200 hover:bg-stone-300 text-stone-900 border-stone-300'
    : 'bg-stone-800 hover:bg-stone-700 text-stone-300 border-stone-700';

  return (
    <div className={`w-full border-t ${borderCls} pt-5 mt-6`}>
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-2">
          <span className={mutedTextCls}>
            {t('vitrine.public.poweredByPrefix')}{' '}
            <a
              href={orquestradorFooterUrl}
              target="_blank"
              rel="noopener noreferrer"
              translate="no"
              className={`notranslate transition-colors ${brandLinkCls}`}
            >
              O Girador
            </a>
          </span>

          {inDemo ? (
            <>
              <a
                href={demoOrganizadorHref}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${pillCls}`}
              >
                <span>🛠️ {t('vitrine.public.footerTestOrganizadorBtn')}</span>
              </a>

              <a
                href={orquestradorFooterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-[11px] transition-colors shadow-xs"
              >
                <span>✨ {t('vitrine.public.footerEquipGroupBtn')}</span>
              </a>
            </>
          ) : (
            <>
              <a
                href={liveDemoHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${pillCls}`}
              >
                <span>🥁 {t('vitrine.public.footerTryDemoBtn')}</span>
              </a>

              <a
                href={orquestradorDiscoverUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-[11px] transition-colors ${discoverCls}`}
              >
                {t('vitrine.public.footerDiscoverEcosystemBtn')} ↗
              </a>
            </>
          )}
        </div>

        {memberSpaceHref && (
          <a
            href={memberSpaceHref}
            onClick={onOpenMemberSpace || undefined}
            className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded border transition-colors cursor-pointer shrink-0 ${memberBtnCls}`}
          >
            🔒 {t('vitrine.public.memberAccessBtn')}
          </a>
        )}
      </div>
    </div>
  );
}
