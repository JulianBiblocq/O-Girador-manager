import React, { useState, useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import ForumImageInsertModal from './forum/ForumImageInsertModal';
import EmojiPickerPopover, { EmojiQuickRow } from './forum/EmojiPickerPopover';
import { MentionDropdown, filterUsersByMentionQuery } from './forum/MentionAutocomplete';
import { uploadForumAttachment, formatAttachmentUploadError } from '../utils/attachmentUploadUtils';
import { useTranslation } from './LanguageContext';
import VoiceDictationButton from './common/VoiceDictationButton';
import { useConfirm } from '../context/ConfirmContext';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';

export default function RichTextEditor({
  value = '', onChange, placeholder: _placeholder = '', groupId = '',
  lienDepotForum = '',
  consignesDepotForum = '',
  disabled = false,
  minHeight = '120px',
  showLists = true,
  showImage = true,
  showAlign = true,
  showEmojis = true,
  showMentions = true,
  allUsers = [],
  onAddPoll = null
}) {
  const { t } = useTranslation();
  const { prompt } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [isMentionListOpen, setIsMentionListOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState(null); // { query, from, to }
  const [isUploadingPasteDrop, setIsUploadingPasteDrop] = useState(false);
  const [voiceStopSignal, setVoiceStopSignal] = useState(0);
  const editorRef = useRef(null);
  const [, forceUpdate] = useState({});

  // Insertion d'un émoticône à l'emplacement du curseur dans l'éditeur
  const handleInsertEmoji = (emoji) => {
    if (editor && emoji) editor.chain().focus().insertContent(emoji).run();
  };

  // Insertion d'une mention de membre (@Prénom Nom)
  const handleSelectMentionUser = (targetUser) => {
    if (!editor || !targetUser) return;
    const fullName = `${targetUser.prenom || ''} ${targetUser.nom || ''}`.trim() || targetUser.email || t('commsUi.roleMember');
    const mentionText = `@${fullName} `;

    if (mentionQuery && mentionQuery.from !== undefined) {
      editor
        .chain()
        .focus()
        .deleteRange({ from: mentionQuery.from, to: mentionQuery.to })
        .insertContent(mentionText)
        .run();
    } else {
      editor
        .chain()
        .focus()
        .insertContent(mentionText)
        .run();
    }
    setMentionQuery(null);
    setIsMentionListOpen(false);
  };

  const uploadDroppedOrPastedFile = (file, logContext) => {
    setIsUploadingPasteDrop(true);
    uploadForumAttachment({ file, groupId })
      .then((res) => {
        if (!editorRef.current || !res?.url) return;
        if (res.isImage) {
          editorRef.current.chain().focus().setImage({ src: res.url, alt: res.fileName }).run();
        } else {
          editorRef.current
            .chain()
            .focus()
            .insertContent(`<p><a href="${res.url}" target="_blank" rel="noopener noreferrer">📎 ${res.fileName}</a></p>`)
            .run();
        }
      })
      .catch((err) => {
        console.error(logContext, err);
        showToast(formatAttachmentUploadError(err, t), 'error');
      })
      .finally(() => {
        setIsUploadingPasteDrop(false);
      });
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: showLists ? {} : false,
        orderedList: showLists ? {} : false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        link: false
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-blue-700 underline font-bold hover:text-blue-900',
          target: '_blank',
          rel: 'noopener noreferrer'
        }
      }),
      TextAlign.configure({
        types: ['paragraph']
      }),
      Image.configure({
        inline: false,
        HTMLAttributes: {
          class: 'max-w-full h-auto rounded border-2 border-encre-noire/20 my-2 shadow-sm'
        }
      })
    ],
    editorProps: {
      // Interception du collage pour téléverser sur Firebase Storage au lieu d'injecter du base64 géant
      handlePaste: (_view, event) => {
        const fileItems = Array.from(event.clipboardData?.items || []).filter((item) => item.kind === 'file');
        const file = fileItems[0]?.getAsFile();
        if (!file) return false;
        event.preventDefault();
        uploadDroppedOrPastedFile(file, 'Échec du téléversement au collage :');
        return true;
      },
      // Interception du glisser-déposer de fichiers
      handleDrop: (_view, event) => {
        const file = Array.from(event.dataTransfer?.files || [])[0];
        if (!file) return false;
        event.preventDefault();
        uploadDroppedOrPastedFile(file, 'Échec du téléversement au glisser-déposer :');
        return true;
      }
    },
    content: value,
    editable: !disabled,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      if (onChange) {
        onChange(html);
      }

      // Détection de la saisie d'un @ pour proposer l'autocomplétion des membres
      if (showMentions && allUsers && allUsers.length > 0) {
        const { from } = editor.state.selection;
        const textBefore = editor.state.doc.textBetween(Math.max(0, from - 30), from, '\n', '\0');
        const match = textBefore.match(/(?:^|\s)@([a-zA-ZÀ-ÿ0-9_-]*)$/);

        if (match) {
          const queryStr = match[1];
          const queryLen = queryStr.length + 1; // +1 pour le '@'
          setMentionQuery({
            query: queryStr,
            from: from - queryLen,
            to: from
          });
        } else {
          setMentionQuery(null);
        }
      }
    },
    onSelectionUpdate: () => {
      forceUpdate({});
    },
    onTransaction: () => {
      forceUpdate({});
    }
  });

  // Maintien de la référence mutable vers l'instance de l'éditeur
  editorRef.current = editor;

  // Synchroniser value prop when changed externally (e.g. form resets) et couper la dictée vocale
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      if (value === '' || value === '<p></p>') {
        editor.commands.setContent('');
        setVoiceStopSignal((n) => n + 1);
      } else {
        editor.commands.setContent(value);
      }
    }
  }, [value, editor]);

  if (!editor) return null;

  // Gérer Link Button
  const handleSetLink = async () => {
    const previousUrl = editor.getAttributes('link').href;
    const url = await prompt({
      title: t('commsUi.editorInsertLinkTitle'),
      message: t('commsUi.editorLinkUrlPrompt'),
      defaultValue: previousUrl || 'https://',
      inputType: 'url',
      placeholder: 'https://...',
      confirmLabel: t('commsUi.editorLinkApply'),
      cancelLabel: t('common.cancel'),
      variant: 'vert',
      badge: t('commsUi.editorLinkBadge')
    });
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  return (
    <div className="flex flex-col w-full border-2 border-encre-noire rounded-[8px_12px_9px_11px] shadow-[2px_2px_0px_0px_#181716] overflow-hidden bg-cordel-bg-light text-left transition-all">
      {/* Minimalist Toolbar: Bold, Italic, Link, Align (Left, Center, Right), Image Upload */}
      <div className="flex flex-wrap items-center gap-1 p-1.5 bg-cordel-master-light/10 border-b border-encre-noire/20 select-none">
        {/* Bold */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`px-2 py-1 text-xs font-black rounded border transition-all cursor-pointer ${
            editor.isActive('bold')
              ? 'bg-cordel-wood text-white border-encre-noire'
              : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
          }`}
          title={t('commsUi.editorBold')}
        >
          <b>B</b>
        </button>

        {/* Italic */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`px-2 py-1 text-xs font-black italic rounded border transition-all cursor-pointer ${
            editor.isActive('italic')
              ? 'bg-cordel-wood text-white border-encre-noire'
              : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
          }`}
          title={t('commsUi.editorItalic')}
        >
          <i>I</i>
        </button>

        <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>

        {/* Link */}
        <button
          type="button"
          onClick={handleSetLink}
          className={`px-2 py-1 text-xs font-bold rounded border transition-all cursor-pointer ${
            editor.isActive('link')
              ? 'bg-cordel-wood text-white border-encre-noire'
              : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
          }`}
          title={t('commsUi.editorHyperlink')}
        >
          🔗
        </button>

        {showLists && (
          <>
            <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>

            {/* Bullet List */}
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={`px-2 py-1 text-xs font-bold rounded border transition-all cursor-pointer ${
                editor.isActive('bulletList')
                  ? 'bg-cordel-wood text-white border-encre-noire'
                  : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
              }`}
              title={t('commsUi.editorBulletList')}
            >
              {t('commsUi.editorBulletListShort')}
            </button>

            {/* Ordered List */}
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              className={`px-2 py-1 text-xs font-bold rounded border transition-all cursor-pointer ${
                editor.isActive('orderedList')
                  ? 'bg-cordel-wood text-white border-encre-noire'
                  : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
              }`}
              title={t('commsUi.editorOrderedList')}
            >
              {t('commsUi.editorOrderedListShort')}
            </button>
          </>
        )}

        {showAlign && (
          <>
            <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>

            {/* Align Left */}
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              className={`p-1.5 rounded border transition-all cursor-pointer flex items-center justify-center ${
                editor.isActive({ textAlign: 'left' })
                  ? 'bg-cordel-wood text-white border-encre-noire'
                  : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
              }`}
              title={t('commsUi.editorAlignLeft')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="15" x2="3" y1="12" y2="12"/><line x1="17" x2="3" y1="18" y2="18"/></svg>
            </button>

            {/* Align Center */}
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              className={`p-1.5 rounded border transition-all cursor-pointer flex items-center justify-center ${
                editor.isActive({ textAlign: 'center' })
                  ? 'bg-cordel-wood text-white border-encre-noire'
                  : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
              }`}
              title={t('commsUi.editorAlignCenter')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="17" x2="7" y1="12" y2="12"/><line x1="19" x2="5" y1="18" y2="18"/></svg>
            </button>

            {/* Align Right */}
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
              className={`p-1.5 rounded border transition-all cursor-pointer flex items-center justify-center ${
                editor.isActive({ textAlign: 'right' })
                  ? 'bg-cordel-wood text-white border-encre-noire'
                  : 'bg-white text-encre-noire border-encre-noire/20 hover:bg-neutral-100'
              }`}
              title={t('commsUi.editorAlignRight')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="7" y1="18" y2="18"/></svg>
            </button>
          </>
        )}

        {(showImage || onAddPoll) && (
          <>
            <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>
            
            {showImage && (
              <button
                type="button"
                onClick={() => setIsImageModalOpen(true)}
                className="px-2.5 py-1 text-xs font-bold rounded border bg-amber-50 hover:bg-amber-100 border-amber-600/40 text-amber-900 transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                title={t('commsUi.editorAttachTooltip')}
              >
                📎 <span className="hidden sm:inline text-[10px] font-black uppercase">{t('commsUi.editorPhotoDoc')}</span>
              </button>
            )}

            {onAddPoll && (
              <button
                type="button"
                onClick={onAddPoll}
                className="px-2.5 py-1 text-xs font-bold rounded border bg-blue-50 hover:bg-blue-100 border-blue-600/40 text-blue-900 transition-all cursor-pointer flex items-center gap-1 shadow-sm ml-1"
                title={t('commsUi.editorAddPollTooltip')}
              >
                📊 <span className="hidden sm:inline text-[10px] font-black uppercase">{t('commsUi.editorPollShort')}</span>
              </button>
            )}
          </>
        )}

        {showEmojis && (
          <>
            <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsEmojiPickerOpen(prev => !prev)}
                className={`px-2 py-1 text-xs font-bold rounded border transition-all cursor-pointer flex items-center gap-1 shadow-xs ${
                  isEmojiPickerOpen
                    ? 'bg-cordel-wood text-white border-encre-noire'
                    : 'bg-white hover:bg-neutral-100 border-encre-noire/20 text-encre-noire'
                }`}
                title={t('commsUi.editorInsertEmojiTooltip')}
              >
                <span>😀</span>
                <span className="hidden sm:inline text-[10px] font-bold">{t('commsUi.editorEmojisShort')}</span>
              </button>

              {isEmojiPickerOpen && (
                <EmojiPickerPopover
                  onSelectEmoji={(emoji) => {
                    handleInsertEmoji(emoji);
                    setIsEmojiPickerOpen(false);
                  }}
                  onClose={() => setIsEmojiPickerOpen(false)}
                />
              )}
            </div>
          </>
        )}

        {/* Bouton de mention de membre (@) */}
        {showMentions && allUsers && allUsers.length > 0 && (
          <>
            <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsMentionListOpen(prev => !prev)}
                className={`px-2 py-1 text-xs font-bold rounded border transition-all cursor-pointer flex items-center gap-1 shadow-xs ${
                  isMentionListOpen
                    ? 'bg-cordel-wood text-white border-encre-noire'
                    : 'bg-white hover:bg-neutral-100 border-encre-noire/20 text-encre-noire'
                }`}
                title={t('commsUi.editorMentionTooltip')}
              >
                <span className="font-black text-cordel-wood text-sm leading-none">@</span>
                <span className="hidden sm:inline text-[10px] font-bold">{t('commsUi.editorMentionShort')}</span>
              </button>

              {isMentionListOpen && (
                <MentionDropdown
                  suggestions={filterUsersByMentionQuery(allUsers, '')}
                  onSelectUser={handleSelectMentionUser}
                  onClose={() => setIsMentionListOpen(false)}
                  position="bottom"
                />
              )}
            </div>
          </>
        )}

        {/* Dictée vocale au microphone */}
        <div className="h-4 w-[1px] bg-encre-noire/20 mx-1"></div>
        <VoiceDictationButton
          size="sm"
          stopSignal={voiceStopSignal}
          onTranscript={(spokenText) => {
            if (editor && spokenText) {
              const needsSpace = editor.getText().trim().length > 0;
              editor.chain().focus().insertContent(`${needsSpace ? ' ' : ''}${spokenText}`).run();
            }
          }}
          disabled={disabled}
          title={t('commsUi.editorDictateTooltip')}
        />
      </div>

      {/* Popover d'autocomplétion pendant la frappe d'un @ */}
      {mentionQuery && (
        <div className="relative px-3">
          <MentionDropdown
            suggestions={filterUsersByMentionQuery(allUsers, mentionQuery.query)}
            onSelectUser={handleSelectMentionUser}
            onClose={() => setMentionQuery(null)}
            position="bottom"
          />
        </div>
      )}

      {/* Ligne d'accès direct aux émoticônes fréquents */}
      {showEmojis && (
        <div className="flex items-center px-2 py-0.5 bg-cordel-master-light/5 border-b border-dashed border-encre-noire/15 text-xs">
          <span className="text-[8px] font-black uppercase text-cordel-wood opacity-75 shrink-0 select-none mr-1.5">
            {t('commsUi.editorEmojisPrefix')}
          </span>
          <EmojiQuickRow
            onSelectEmoji={handleInsertEmoji}
            onOpenFullPicker={() => setIsEmojiPickerOpen(true)}
            className="flex-1"
          />
        </div>
      )}

      {/* Indicateur visuel pendant le téléversement au collage / glisser-déposer */}
      {isUploadingPasteDrop && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border-b border-amber-300 text-amber-900 text-xs font-bold animate-pulse">
          <span className="inline-block animate-spin text-sm">⏳</span>
          <span>{t('commsUi.editorUploadingAttachment')}</span>
        </div>
      )}

      {toast && (
        <div className="px-2 pt-1">
          <AgendaToastBanner toast={toast} onClose={clearToast} />
        </div>
      )}

      {/* Editor Content Box */}
      <div className="p-3 bg-white/70 dark:bg-black/10 text-xs font-medium focus-within:ring-1 focus-within:ring-cordel-wood">
        <EditorContent 
          editor={editor} 
          style={{ minHeight }} 
          className="outline-none text-encre-noire dark:text-cordel-bg-light"
        />
      </div>

      {/* Modale d'insertion de pièce jointe (Photo ou Document - Firebase Storage) */}
      <ForumImageInsertModal
        isOpen={isImageModalOpen}
        onClose={() => setIsImageModalOpen(false)}
        lienDepotForum={lienDepotForum}
        consignesDepotForum={consignesDepotForum}
        groupId={groupId}
        onInsertAttachment={({ url, type, name }) => {
          if (!editor || !url) return;
          if (type === 'image') {
            editor.chain().focus().setImage({ src: url, alt: name || t('commsUi.editorDefaultPhotoAlt') }).run();
          } else {
            const cleanName = name || t('commsUi.editorDownloadDoc');
            editor
              .chain()
              .focus()
              .insertContent(`<p><a href="${url}" target="_blank" rel="noopener noreferrer">📎 ${cleanName}</a></p>`)
              .run();
          }
        }}
        onInsertImage={(url) => {
          if (editor && url) {
            editor.chain().focus().setImage({ src: url }).run();
          }
        }}
      />
    </div>
  );
}
