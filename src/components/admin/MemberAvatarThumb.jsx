import React, { useState, useEffect } from 'react';

/**
 * Miniature circulaire d'un membre dans l'administration Organizador.
 * Respecte la casse canonique `photoURL` avec repli sur `avatarUrl` / `photoUrl`
 * et gestion propre des erreurs de chargement via initiales.
 */
export default function MemberAvatarThumb({ member, className = '' }) {
  const rawPhoto =
    (typeof member?.photoURL === 'string' && member.photoURL.trim()) ||
    (typeof member?.avatarUrl === 'string' && member.avatarUrl.trim()) ||
    (typeof member?.photoUrl === 'string' && member.photoUrl.trim()) ||
    null;

  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [rawPhoto]);

  const initials = `${member?.prenom?.charAt(0) || ''}${member?.nom?.charAt(0) || ''}`.toUpperCase();

  if (rawPhoto && !imgError) {
    return (
      <div className={`w-10 h-10 border border-encre-noire rounded-full overflow-hidden bg-white shrink-0 ${className}`}>
        <img
          src={rawPhoto}
          alt={member?.prenom || 'Membre'}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className={`w-10 h-10 border border-encre-noire rounded-full bg-cordel-bg-light/60 flex items-center justify-center shrink-0 ${className}`}>
      <span className="text-xs uppercase font-black text-cordel-wood">
        {initials}
      </span>
    </div>
  );
}
