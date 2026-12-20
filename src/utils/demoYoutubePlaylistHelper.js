/**
 * Miroir Mode Démo de l'action `resolve_youtube_playlist` pour `manageCommsStudioVitrine`.
 * Retourne un échantillon local réaliste sans appel réseau ni clé API.
 */

import { canManageStudioSettingsClient } from './commsStudioVitrineAccessUtils.js';
import { makeDemoError } from '../demo/demoLutherieSimulatorHelper.js';

const PLAYLIST_ID_REGEX = /^[a-zA-Z0-9_-]{10,64}$/;

const DEMO_PLAYLIST_VIDEOS = [
  { videoId: 'M7lc1UVf-VE', title: "Filage d'ensemble — Stage d'hiver" },
  { videoId: 'aqz-KE-bpKQ', title: 'Captation scénique — Fête du port' },
  { videoId: 'ScMzIvxBSi4', title: 'Atelier rythmique et cohésion de groupe' },
  { videoId: 'jNQXAC9IVRw', title: 'Présentation des instruments de parade' },
  { videoId: '9bZkp7q19f0', title: 'Parade estivale — Place de la Mairie' },
  { videoId: 'LXb3EKWsInQ', title: 'Répétition générale en plein air' }
];

/** Simule la résolution hybride d'une playlist YouTube en Mode Démo. */
export function simulateDemoResolveYoutubePlaylist({ payload, ctx, assoc }) {
  if (!canManageStudioSettingsClient(ctx)) {
    throw makeDemoError('permission-denied', 'Droits Studio requis (Mode Démo).');
  }
  const playlistId = String(payload?.playlistId || '').trim();
  if (!PLAYLIST_ID_REGEX.test(playlistId)) {
    throw makeDemoError('invalid-argument', 'Identifiant de playlist YouTube invalide (Mode Démo).');
  }
  const rawMax = Number.parseInt(payload?.maxItems, 10);
  const limit = Number.isFinite(rawMax) ? Math.min(24, Math.max(1, rawMax)) : 12;
  const savedPlaylists = Array.isArray(assoc?.youtubePlaylists) ? assoc.youtubePlaylists : [];
  const matched = savedPlaylists.find((pl) => pl?.playlistId === playlistId);

  return {
    ok: true,
    demo: true,
    source: 'demo',
    playlistTitle: matched?.label || 'Playlist de démonstration',
    items: DEMO_PLAYLIST_VIDEOS.slice(0, limit).map((item) => ({ ...item }))
  };
}
