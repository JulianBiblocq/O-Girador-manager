/**
 * Gabarits d'e-mails transactionnels bilingues (FR | PT-BR) pour la réinitialisation
 * de mot de passe et l'invitation d'activation de compte Organizador.
 * Respecte la charte visuelle Cordel (fond crème #f4ecd8, encre #1a1a1a).
 */

/**
 * Normalise la langue demandée vers 'fr' ou 'pt'.
 *
 * @param {string} [locale] Code langue reçu
 * @returns {'fr'|'pt'}
 */
function normalizeLocale(locale) {
  const clean = String(locale || "fr").trim().toLowerCase();
  return clean.startsWith("pt") ? "pt" : "fr";
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapCordelEmailShell({ title, assoLabel, bodyHtml, footerNote }) {
  const safeAsso = escapeHtml(assoLabel || "O Girador");
  const safeTitle = escapeHtml(title);
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8" /><meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" /></head>
<body style="margin:0;padding:24px 12px;background-color:#f4ecd8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#181716;">
  <div style="max-width:540px;margin:0 auto;background-color:#fffdf8;color:#181716;border:2px solid #1a1a1a;border-radius:8px;padding:28px 24px;">
    <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#8b2a1a;margin-bottom:6px;">
      O Girador • Organizador
    </div>
    <h1 style="margin:0 0 14px 0;font-size:20px;line-height:1.3;color:#181716;border-bottom:2px dashed #1a1a1a;padding-bottom:10px;">
      ${safeTitle}
    </h1>
    <p style="margin:0 0 14px 0;font-size:13px;font-weight:700;color:#2d6a4f;">
      ${safeAsso}
    </p>
    ${bodyHtml}
    <p style="margin:22px 0 0 0;padding-top:12px;border-top:1px dashed #c8bca4;font-size:11px;line-height:1.5;color:#57534e;">
      ${escapeHtml(footerNote)}
    </p>
  </div>
</body>
</html>`;
}

/**
 * Construit l'e-mail de réinitialisation de mot de passe (avec encart Google optionnel).
 *
 * @param {Object} params Options du message
 * @returns {{subject: string, htmlContent: string, textContent: string}}
 */
function buildPasswordResetEmail({ locale, associationName, resetLink, hasGoogleProvider = false }) {
  const lang = normalizeLocale(locale);
  const assoLabel = associationName || "O Girador";
  const safeLink = escapeHtml(resetLink);

  if (lang === "pt") {
    const subject = `[Organizador] Redefinição da sua senha — ${assoLabel}`;
    const googleBlockHtml = hasGoogleProvider
      ? `<div style="margin:16px 0;padding:12px 14px;background-color:#fef3c7;color:#181716;border:2px solid #c05621;border-radius:6px;font-size:13px;line-height:1.5;">
          <strong>Conta vinculada ao Google:</strong> o seu acesso está conectado ao <strong>Google</strong>. Você pode clicar diretamente em <em>« Entrar com o Google »</em> no aplicativo, ou usar o botão acima para definir também uma senha clássica.
        </div>`
      : "";
    const googleText = hasGoogleProvider
      ? "\n[Conta Google] Esta conta está vinculada ao Google: você pode clicar diretamente em « Entrar com o Google » no Organizador, ou usar o link acima para definir também uma senha clássica.\n"
      : "";

    const bodyHtml = `
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#181716;">
        Você solicitou (ou sua associação gerou para você) um link seguro para definir ou redefinir sua senha no <strong>Organizador</strong>.
      </p>
      <div style="text-align:center;margin:22px 0;">
        <a href="${safeLink}" style="display:inline-block;padding:13px 24px;background-color:#2d6a4f;color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;text-transform:uppercase;letter-spacing:0.04em;border:2px solid #1a1a1a;border-radius:6px;">
          Definir minha senha
        </a>
      </div>
      <p style="margin:0 0 10px 0;font-size:12px;line-height:1.5;color:#44403c;">
        ⏳ Este link oficial é de uso único e válido por <strong>1 hora</strong>.
      </p>
      ${googleBlockHtml}
      <p style="margin:14px 0 4px 0;font-size:11px;font-weight:700;color:#44403c;">
        Se o botão não funcionar, copie e cole este link no seu navegador:
      </p>
      <p style="margin:0;font-size:11px;word-break:break-all;color:#1a1a1a;background-color:#f4ecd8;padding:8px;border-radius:4px;">
        ${safeLink}
      </p>`;

    const htmlContent = wrapCordelEmailShell({
      title: "Redefinição da sua senha",
      assoLabel,
      bodyHtml,
      footerNote: "Se você não solicitou esta mensagem, pode ignorá-la com segurança."
    });

    const textContent = `O Girador • Organizador — ${assoLabel}\n\nVocê solicitou um link seguro para redefinir sua senha (válido por 1 hora):\n${resetLink}\n${googleText}\nSe não foi você, ignore este e-mail.`;
    return { subject, htmlContent, textContent };
  }

  const subject = `[Organizador] Réinitialisation de votre mot de passe — ${assoLabel}`;
  const googleBlockHtml = hasGoogleProvider
    ? `<div style="margin:16px 0;padding:12px 14px;background-color:#fef3c7;color:#181716;border:2px solid #c05621;border-radius:6px;font-size:13px;line-height:1.5;">
        <strong>Compte relié à Google :</strong> votre accès est connecté à <strong>Google</strong>. Vous pouvez cliquer directement sur <em>« Continuer avec Google »</em> dans l'application, ou utiliser le bouton ci-dessus pour définir un mot de passe classique en complément.
      </div>`
    : "";
  const googleText = hasGoogleProvider
    ? "\n[Compte Google] Ce compte est relié à Google : vous pouvez cliquer directement sur « Continuer avec Google » dans Organizador, ou utiliser le lien ci-dessus pour ajouter un mot de passe classique en complément.\n"
    : "";

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#181716;">
      Vous avez demandé (ou votre association vous a transmis) un lien sécurisé pour définir ou réinitialiser votre mot de passe sur <strong>Organizador</strong>.
    </p>
    <div style="text-align:center;margin:22px 0;">
      <a href="${safeLink}" style="display:inline-block;padding:13px 24px;background-color:#2d6a4f;color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;text-transform:uppercase;letter-spacing:0.04em;border:2px solid #1a1a1a;border-radius:6px;">
        Définir mon mot de passe
      </a>
    </div>
    <p style="margin:0 0 10px 0;font-size:12px;line-height:1.5;color:#44403c;">
      ⏳ Ce lien officiel est à usage unique et valable pendant <strong>1 heure</strong>.
    </p>
    ${googleBlockHtml}
    <p style="margin:14px 0 4px 0;font-size:11px;font-weight:700;color:#44403c;">
      Si le bouton ne s'ouvre pas, copiez-collez ce lien dans votre navigateur :
    </p>
    <p style="margin:0;font-size:11px;word-break:break-all;color:#1a1a1a;background-color:#f4ecd8;padding:8px;border-radius:4px;">
      ${safeLink}
    </p>`;

  const htmlContent = wrapCordelEmailShell({
    title: "Réinitialisation de votre mot de passe",
    assoLabel,
    bodyHtml,
    footerNote: "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail."
  });

  const textContent = `O Girador • Organizador — ${assoLabel}\n\nLien sécurisé pour définir ou réinitialiser votre mot de passe (valable 1 heure) :\n${resetLink}\n${googleText}\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`;
  return { subject, htmlContent, textContent };
}

/**
 * Construit l'e-mail d'aiguillage lorsqu'une fiche membre ou un paiement HelloAsso existe
 * sans compte Firebase Auth encore activé.
 *
 * @param {Object} params Options du message
 * @returns {{subject: string, htmlContent: string, textContent: string}}
 */
function buildAccountActivationInviteEmail({ locale, associationName, activationUrl }) {
  const lang = normalizeLocale(locale);
  const assoLabel = associationName || "O Girador";
  const safeUrl = escapeHtml(activationUrl);

  if (lang === "pt") {
    const subject = `[Organizador] Ative o seu acesso de membro — ${assoLabel}`;
    const bodyHtml = `
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#181716;">
        Sua adesão / ficha de membro está devidamente registrada em <strong>${escapeHtml(assoLabel)}</strong>, mas você ainda não criou uma senha de acesso no <strong>Organizador</strong>.
      </p>
      <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#181716;">
        Clique no botão abaixo para abrir a tela de criação de conta com seu e-mail já preenchido (ou entre diretamente com o Google usando o mesmo e-mail):
      </p>
      <div style="text-align:center;margin:22px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:13px 24px;background-color:#c05621;color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;text-transform:uppercase;letter-spacing:0.04em;border:2px solid #1a1a1a;border-radius:6px;">
          Ativar meu acesso
        </a>
      </div>
      <p style="margin:14px 0 4px 0;font-size:11px;font-weight:700;color:#44403c;">
        Link direto de ativação:
      </p>
      <p style="margin:0;font-size:11px;word-break:break-all;color:#1a1a1a;background-color:#f4ecd8;padding:8px;border-radius:4px;">
        ${safeUrl}
      </p>`;

    const htmlContent = wrapCordelEmailShell({
      title: "Ativação do seu acesso de membro",
      assoLabel,
      bodyHtml,
      footerNote: "Sua ficha será associada automaticamente após a criação da sua senha."
    });

    const textContent = `O Girador • Organizador — ${assoLabel}\n\nSua ficha de membro está registrada, mas nenhuma senha foi criada ainda.\nAtive seu acesso aqui:\n${activationUrl}`;
    return { subject, htmlContent, textContent };
  }

  const subject = `[Organizador] Activez votre accès membre — ${assoLabel}`;
  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#181716;">
      Votre adhésion ou fiche membre est bien reconnue dans l'association <strong>${escapeHtml(assoLabel)}</strong>, mais aucun mot de passe n'a encore été créé pour votre accès sur <strong>Organizador</strong>.
    </p>
    <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#181716;">
      Cliquez sur le bouton ci-dessous pour ouvrir l'écran de création de compte avec votre adresse e-mail pré-remplie (ou utilisez « Continuer avec Google » avec cette même adresse) :
    </p>
    <div style="text-align:center;margin:22px 0;">
      <a href="${safeUrl}" style="display:inline-block;padding:13px 24px;background-color:#c05621;color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;text-transform:uppercase;letter-spacing:0.04em;border:2px solid #1a1a1a;border-radius:6px;">
        Activer mon accès membre
      </a>
    </div>
    <p style="margin:14px 0 4px 0;font-size:11px;font-weight:700;color:#44403c;">
      Lien direct d'activation :
    </p>
    <p style="margin:0;font-size:11px;word-break:break-all;color:#1a1a1a;background-color:#f4ecd8;padding:8px;border-radius:4px;">
      ${safeUrl}
    </p>`;

  const htmlContent = wrapCordelEmailShell({
    title: "Activez votre accès membre",
    assoLabel,
    bodyHtml,
    footerNote: "Votre fiche existante sera rattachée automatiquement dès la création de votre mot de passe."
  });

  const textContent = `O Girador • Organizador — ${assoLabel}\n\nVotre adhésion est bien reconnue, mais aucun mot de passe n'a encore été créé.\nActivez votre compte ici :\n${activationUrl}`;
  return { subject, htmlContent, textContent };
}

module.exports = {
  normalizeLocale,
  buildPasswordResetEmail,
  buildAccountActivationInviteEmail
};
