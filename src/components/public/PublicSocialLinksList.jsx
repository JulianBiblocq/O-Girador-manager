import React from 'react';

const SOCIAL_NETWORKS = [
  { key: 'facebook', icon: '📘', label: 'Facebook', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-600 hover:text-white' },
  { key: 'instagram', icon: '📸', label: 'Instagram', badgeClass: 'bg-pink-50 text-pink-800 border-pink-200 hover:bg-pink-600 hover:text-white' },
  { key: 'youtube', icon: '🎬', label: 'YouTube', badgeClass: 'bg-red-50 text-red-800 border-red-200 hover:bg-red-600 hover:text-white' },
  { key: 'tiktok', icon: '🎵', label: 'TikTok', badgeClass: 'bg-stone-100 text-stone-900 border-stone-300 hover:bg-stone-900 hover:text-white' },
  { key: 'snapchat', icon: '👻', label: 'Snapchat', badgeClass: 'bg-yellow-50 text-yellow-900 border-yellow-300 hover:bg-yellow-400' },
  { key: 'whatsapp', icon: '💬', label: 'WhatsApp', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-600 hover:text-white' },
  { key: 'linkedin', icon: '💼', label: 'LinkedIn', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-700 hover:text-white' },
  { key: 'spotify', icon: '🎧', label: 'Spotify', badgeClass: 'bg-green-50 text-green-800 border-green-200 hover:bg-green-600 hover:text-white' }
];

/**
 * Affiche les liens réseaux sociaux actifs de l'association sur la vitrine publique (`card` ou `footer`).
 */
export default function PublicSocialLinksList({ socialLinks = {}, variant = 'card', headingLabel = '' }) {
  const activeNetworks = SOCIAL_NETWORKS.filter((item) => Boolean(socialLinks?.[item.key]));
  if (activeNetworks.length === 0) return null;

  if (variant === 'footer') {
    return (
      <div className="flex flex-wrap items-center justify-center md:justify-end gap-6 text-lg font-bold text-stone-300">
        {activeNetworks.map((net) => (
          <a
            key={net.key}
            href={socialLinks[net.key]}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors flex items-center gap-1.5"
          >
            <span>{net.icon}</span>
            <span>{net.label}</span>
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 pt-2">
      {headingLabel && (
        <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
          {headingLabel}
        </span>
      )}
      <div className="flex flex-wrap gap-2">
        {activeNetworks.map((net) => (
          <a
            key={net.key}
            href={socialLinks[net.key]}
            target="_blank"
            rel="noopener noreferrer"
            className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 shadow-2xs hover:shadow-sm ${net.badgeClass}`}
          >
            <span>{net.icon}</span>
            <span>{net.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
