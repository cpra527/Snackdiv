import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Plus,
  Quote,
  Repeat2,
  Save,
  Smile,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  PostAuthorSummary,
  PostDraftRecord,
  PostFormat,
  PostLinkAttachment,
  PostMediaAttachment,
  PostView,
  PostVisibility,
} from '../../types/posts';
import { EmojiPicker } from '../messaging/EmojiPicker';
import { loadFavoriteGifs, toggleFavoriteGif, type FavoriteGifItem } from '../../lib/gifFavorites';
import {
  createPostRequest,
  deleteDraftRequest,
  fetchDrafts,
  fetchLinkPreview,
  fetchMentionUsers,
  readFileAsDataUrl,
  saveDraftRequest,
  updatePostRequest,
  uploadPostMedia,
} from './socialApi';

const QUICK_TOPIC_SUGGESTIONS = [
  'Tech',
  'Design',
  'Culture',
  'Music',
  'Gaming',
  'Sports',
  'Life',
  'Science',
];

const QUICK_STICKERS = ['🔥', '💯', '🚀', '🎨', '⚡', '👑', '🎯', '🌟', '🎉', '💡', '🤝', '🫶'];

const DURATION_OPTIONS = [
  { label: 'No limit', value: null },
  { label: '6 hours', value: 6 },
  { label: '24 hours', value: 24 },
  { label: '3 days', value: 72 },
  { label: '7 days', value: 168 },
];

export interface PostComposerProps {
  open: boolean;
  currentUserId?: string | null;
  mode?: 'create' | 'edit' | 'quote' | 'remix';
  initialPost?: PostView | null;
  targetPost?: PostView | null;
  defaultGlobalDiscussion?: boolean;
  defaultFormat?: PostFormat;
  defaultTopic?: string;
  onClose: () => void;
  onPublished: (post: PostView, mode: 'create' | 'edit' | 'quote' | 'remix') => void;
  onNotify?: (message: string) => void;
}

export function PostComposer({
  open,
  currentUserId,
  mode = 'create',
  initialPost = null,
  targetPost = null,
  defaultGlobalDiscussion = false,
  defaultFormat = 'post',
  defaultTopic = '',
  onClose,
  onPublished,
  onNotify,
}: PostComposerProps) {
  const [format, setFormat] = useState<PostFormat>(defaultFormat);
  const [text, setText] = useState('');
  const [media, setMedia] = useState<PostMediaAttachment[]>([]);
  const [link, setLink] = useState<PostLinkAttachment | null>(null);
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [linkUrlDraft, setLinkUrlDraft] = useState('');
  const [fetchingLink, setFetchingLink] = useState(false);

  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollDurationHours, setPollDurationHours] = useState<number | null>(24);

  const [questionPrompt, setQuestionPrompt] = useState('');
  const [isGlobalDiscussion, setIsGlobalDiscussion] = useState(defaultGlobalDiscussion);
  const [topic, setTopic] = useState(defaultTopic);
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [allowRemix, setAllowRemix] = useState(true);

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [gifUrlDraft, setGifUrlDraft] = useState('');
  const [favoriteGifs, setFavoriteGifs] = useState<FavoriteGifItem[]>([]);

  const [draftsOpen, setDraftsOpen] = useState(false);
  const [drafts, setDrafts] = useState<PostDraftRecord[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(false);

  const [mentionMatches, setMentionMatches] = useState<PostAuthorSummary[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEmojiOpen(false);
    setGifOpen(false);
    setDraftsOpen(false);
    setLinkInputOpen(false);
    setMentionMatches([]);
    setMentionQuery(null);
    setFavoriteGifs(loadFavoriteGifs(currentUserId));

    if (mode === 'edit' && initialPost) {
      setFormat(initialPost.format);
      setText(initialPost.text);
      setMedia(initialPost.media || []);
      setLink(initialPost.link || null);
      setQuestionPrompt(initialPost.questionPrompt || '');
      setIsGlobalDiscussion(initialPost.isGlobalDiscussion);
      setTopic(initialPost.topic || '');
      setVisibility(initialPost.visibility);
      setAllowRemix(initialPost.allowRemix);
      setPollQuestion(initialPost.poll?.question || '');
      setPollOptions(initialPost.poll?.options.map((o) => o.label) || ['', '']);
      setActiveDraftId(null);
    } else if (mode === 'remix') {
      setFormat('remix');
      setText('');
      setMedia([]);
      setLink(null);
      setPollQuestion('');
      setPollOptions(['', '']);
      setQuestionPrompt('');
      setIsGlobalDiscussion(false);
      setTopic(targetPost?.topic || '');
      setVisibility('public');
      setAllowRemix(true);
      setActiveDraftId(null);
    } else if (mode === 'quote') {
      setFormat('quote');
      setText('');
      setMedia([]);
      setLink(null);
      setPollQuestion('');
      setPollOptions(['', '']);
      setQuestionPrompt('');
      setIsGlobalDiscussion(false);
      setTopic(targetPost?.topic || '');
      setVisibility('public');
      setAllowRemix(true);
      setActiveDraftId(null);
    } else {
      setFormat(defaultFormat);
      setText('');
      setMedia([]);
      setLink(null);
      setPollQuestion('');
      setPollOptions(['', '']);
      setPollDurationHours(24);
      setQuestionPrompt('');
      setIsGlobalDiscussion(defaultGlobalDiscussion);
      setTopic(defaultTopic);
      setVisibility('public');
      setAllowRemix(true);
      setActiveDraftId(null);
    }
  }, [open, mode, initialPost, targetPost, defaultGlobalDiscussion, defaultFormat, defaultTopic, currentUserId]);

  useEffect(() => {
    if (!open || mentionQuery === null) {
      setMentionMatches([]);
      return;
    }
    let active = true;
    const t = window.setTimeout(() => {
      fetchMentionUsers(mentionQuery)
        .then((res) => {
          if (active) setMentionMatches(res.users);
        })
        .catch(() => {
          if (active) setMentionMatches([]);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [open, mentionQuery]);

  if (!open) return null;

  const handleTextChange = (value: string) => {
    setText(value);
    const cursor = textareaRef.current?.selectionStart ?? value.length;
    const before = value.slice(0, cursor);
    const m = before.match(/(?:^|\s)@([a-zA-Z0-9_.-]{1,30})$/);
    setMentionQuery(m ? m[1] : null);
  };

  const insertMention = (username: string) => {
    const cursor = textareaRef.current?.selectionStart ?? text.length;
    const before = text.slice(0, cursor);
    const after = text.slice(cursor);
    const replaced = before.replace(/@([a-zA-Z0-9_.-]{1,30})$/, `@${username} `);
    setText(`${replaced}${after}`);
    setMentionQuery(null);
    setMentionMatches([]);
    textareaRef.current?.focus();
  };

  const insertEmoji = (emoji: string) => {
    const cursor = textareaRef.current?.selectionStart ?? text.length;
    const next = `${text.slice(0, cursor)}${emoji}${text.slice(cursor)}`;
    setText(next);
    setEmojiOpen(false);
    textareaRef.current?.focus();
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (media.length + files.length > 10) {
      setError('You can attach up to 10 media items per post.');
      return;
    }
    setUploadingMedia(true);
    setError(null);
    try {
      const uploaded: PostMediaAttachment[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await readFileAsDataUrl(file);
        const res = await uploadPostMedia({ dataUrl, fileName: file.name });
        uploaded.push(res.media);
      }
      setMedia((prev) => [...prev, ...uploaded].slice(0, 10));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload media.');
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const moveMedia = (idx: number, dir: -1 | 1) => {
    setMedia((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      const tmp = next[idx];
      next[idx] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  const handleAttachLink = async () => {
    const trimmed = linkUrlDraft.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    setFetchingLink(true);
    setError(null);
    try {
      const res = await fetchLinkPreview(normalized);
      setLink(res.link);
      setLinkInputOpen(false);
      setLinkUrlDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load link preview.');
    } finally {
      setFetchingLink(false);
    }
  };

  const handleAttachGifUrl = (url: string, label = 'GIF') => {
    const clean = url.trim();
    if (!/^https?:\/\//i.test(clean) && !clean.startsWith('/api/')) {
      setError('Enter a valid https:// GIF or sticker URL.');
      return;
    }
    if (media.length >= 10) {
      setError('Maximum 10 media attachments reached.');
      return;
    }
    setMedia((prev) => [
      ...prev,
      {
        id: `gif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mediaType: 'image',
        mimeType: clean.toLowerCase().includes('.webp') ? 'image/webp' : 'image/gif',
        url: clean,
        originalName: label,
        byteSize: 0,
        isGifOrSticker: true,
      },
    ]);
    if (currentUserId && /^https?:\/\//i.test(clean)) {
      const nextFavs = toggleFavoriteGif(currentUserId, {
        url: clean,
        name: label,
        mimeType: 'image/gif',
      });
      if (nextFavs.favorited) {
        setFavoriteGifs(nextFavs.items);
      }
    }
    setGifUrlDraft('');
    setGifOpen(false);
  };

  const openDraftsList = async () => {
    setDraftsOpen((prev) => !prev);
    if (!draftsOpen) {
      setLoadingDrafts(true);
      try {
        const res = await fetchDrafts();
        setDrafts(res.drafts);
      } catch {
        setDrafts([]);
      } finally {
        setLoadingDrafts(false);
      }
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    setError(null);
    try {
      const res = await saveDraftRequest({
        id: activeDraftId ?? undefined,
        format,
        text,
        media,
        link,
        pollQuestion,
        pollOptions,
        pollDurationHours,
        questionPrompt,
        isGlobalDiscussion,
        topic,
        visibility,
        allowRemix,
        quoteOfPostId: mode === 'quote' ? targetPost?.id ?? null : null,
        remixOfPostId: mode === 'remix' ? targetPost?.id ?? null : null,
      });
      setActiveDraftId(res.draft.id);
      onNotify?.('Draft saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const loadDraft = (draft: PostDraftRecord) => {
    setActiveDraftId(draft.id);
    setFormat(draft.format);
    setText(draft.text);
    setMedia(draft.media || []);
    setLink(draft.link || null);
    setPollQuestion(draft.pollQuestion || '');
    setPollOptions(draft.pollOptions.length >= 2 ? draft.pollOptions : ['', '']);
    setPollDurationHours(draft.pollDurationHours);
    setQuestionPrompt(draft.questionPrompt || '');
    setIsGlobalDiscussion(draft.isGlobalDiscussion);
    setTopic(draft.topic || '');
    setVisibility(draft.visibility);
    setAllowRemix(draft.allowRemix);
    setDraftsOpen(false);
  };

  const handleDeleteDraft = async (draftId: string) => {
    try {
      await deleteDraftRequest(draftId);
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      if (activeDraftId === draftId) setActiveDraftId(null);
    } catch {
      // ignore
    }
  };

  const handlePublish = async () => {
    setError(null);
    if (format === 'poll' && mode === 'create') {
      const filled = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (filled.length < 2) {
        setError('Add at least 2 poll options.');
        return;
      }
    }
    if (
      !text.trim() &&
      media.length === 0 &&
      !link &&
      format !== 'poll' &&
      !questionPrompt.trim() &&
      mode === 'create'
    ) {
      setError('Write something or attach media before publishing.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'edit' && initialPost) {
        const res = await updatePostRequest(initialPost.id, {
          text,
          media,
          link,
          questionPrompt: questionPrompt.trim() || null,
          topic: topic.trim() || null,
          visibility,
          allowRemix,
        });
        onPublished(res.post, 'edit');
      } else {
        const res = await createPostRequest({
          format: mode === 'remix' ? 'remix' : mode === 'quote' ? 'quote' : format,
          text,
          media,
          link,
          pollQuestion: format === 'poll' ? pollQuestion.trim() || text.trim() : undefined,
          pollOptions:
            format === 'poll' ? pollOptions.map((o) => o.trim()).filter(Boolean) : undefined,
          pollDurationHours: format === 'poll' ? pollDurationHours : undefined,
          questionPrompt: format === 'question' ? questionPrompt.trim() || text.trim() : undefined,
          isGlobalDiscussion,
          topic: topic.trim() || undefined,
          visibility,
          allowRemix,
          quoteOfPostId: mode === 'quote' ? targetPost?.id ?? null : null,
          remixOfPostId: mode === 'remix' ? targetPost?.id ?? null : null,
        });
        if (activeDraftId) {
          deleteDraftRequest(activeDraftId).catch(() => undefined);
        }
        onPublished(res.post, mode);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const titleLabel =
    mode === 'edit'
      ? 'Edit Post'
      : mode === 'remix'
        ? 'Tressle Remix'
        : mode === 'quote'
          ? 'Quote Post'
          : format === 'poll'
            ? 'Create Poll'
            : format === 'question'
              ? 'Ask an Open Question'
              : 'New Post';

  const headerAccent =
    mode === 'remix'
      ? '#BDBDBD'
      : mode === 'quote'
        ? '#BDBDBD'
        : format === 'poll'
          ? '#FFFFFF'
          : format === 'question'
            ? '#BDBDBD'
            : '#FFFFFF';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/85 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-label={titleLabel}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-3xl bg-[#151515] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span
              style={{
                backgroundColor: headerAccent,
                color: headerAccent === '#FFFFFF' || headerAccent === '#BDBDBD' ? '#000000' : '#FFFFFF',
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl"
            >
              {mode === 'remix' ? (
                <Sparkles className="h-4 w-4" />
              ) : mode === 'quote' ? (
                <Quote className="h-4 w-4" />
              ) : format === 'poll' ? (
                <BarChart3 className="h-4 w-4" />
              ) : format === 'question' ? (
                <HelpCircle className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </span>
            <h2 className="text-[15.5px] font-bold text-[#FFFFFF]">{titleLabel}</h2>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'create' && (
              <button
                type="button"
                onClick={openDraftsList}
                className="cursor-pointer rounded-xl bg-[#242424] px-2.5 py-1.5 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#383838]"
              >
                Drafts
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close composer"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Saved Drafts Panel */}
          {draftsOpen && (
            <div className="mb-4 rounded-2xl bg-[#000000] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#FFFFFF]">Saved Drafts</span>
                <button
                  type="button"
                  onClick={() => setDraftsOpen(false)}
                  className="cursor-pointer text-[11px] text-[#BDBDBD] hover:text-[#FFFFFF]"
                >
                  Hide
                </button>
              </div>
              {loadingDrafts ? (
                <p className="py-2 text-[12px] text-[#BDBDBD]">Loading drafts...</p>
              ) : drafts.length === 0 ? (
                <p className="py-2 text-[12px] text-[#BDBDBD]">No drafts saved yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {drafts.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#151515] px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => loadDraft(d)}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <p className="truncate text-[12.5px] font-semibold text-[#FFFFFF]">
                          {d.text || d.pollQuestion || d.questionPrompt || `${d.format} draft`}
                        </p>
                        <p className="text-[11px] text-[#BDBDBD]">
                          {d.format} · {d.media.length} media
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(d.id)}
                        aria-label="Delete draft"
                        className="cursor-pointer p-1 text-[#BDBDBD] hover:opacity-80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Post Format Selector (create mode) */}
          {mode === 'create' && (
            <div className="mb-3 flex flex-wrap gap-2">
              {(
                [
                  { id: 'post', label: 'Post' },
                  { id: 'poll', label: 'Poll' },
                  { id: 'question', label: 'Open Question' },
                ] as const
              ).map((opt) => {
                const active = format === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`cursor-pointer rounded-xl px-3 py-1.5 text-[12px] font-bold transition-colors focus:outline-none ${
                      active
                        ? 'bg-[#FFFFFF] text-[#000000]'
                        : 'bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIsGlobalDiscussion((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-bold transition-colors focus:outline-none ${
                  isGlobalDiscussion
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Global Discussion</span>
              </button>
            </div>
          )}

          {/* Open Question Prompt */}
          {format === 'question' && (
            <div className="mb-3 rounded-2xl bg-[#000000] p-3">
              <label className="mb-1.5 block text-[11.5px] font-bold text-[#BDBDBD]">
                Question Prompt
              </label>
              <input
                type="text"
                value={questionPrompt}
                onChange={(e) => setQuestionPrompt(e.target.value)}
                maxLength={240}
                placeholder="Ask Tressle an open-ended question..."
                className="w-full bg-transparent text-[14.5px] font-semibold text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
              />
            </div>
          )}

          {/* Main Textarea + @mention autocomplete */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
              rows={mode === 'create' && format === 'poll' ? 2 : 4}
              maxLength={2000}
              placeholder={
                mode === 'remix'
                  ? 'Add your commentary, remix take, or reaction...'
                  : mode === 'quote'
                    ? 'Add your thoughts about this post...'
                    : format === 'question'
                      ? 'Add context or details for your question (optional)...'
                      : format === 'poll'
                        ? 'Add commentary to your poll (optional)...'
                        : 'Share something on Tressle... Use #hashtags and @mentions'
              }
              className="w-full resize-none rounded-2xl bg-[#000000] p-3.5 text-[14.5px] leading-[1.5] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
            />
            {mentionMatches.length > 0 && (
              <div className="mt-1.5 max-h-44 overflow-y-auto rounded-2xl bg-[#000000] p-1.5">
                {mentionMatches.map((u) => (
                  <button
                    key={u.userId}
                    type="button"
                    onClick={() => insertMention(u.username)}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[#242424]"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] text-[11px] font-bold text-[#000000]">
                      {(u.displayName || u.username).slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-[#FFFFFF]">
                        {u.displayName}
                      </p>
                      <p className="truncate text-[11px] text-[#BDBDBD]">@{u.displayUsername}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Poll Builder */}
          {format === 'poll' && mode === 'create' && (
            <div className="mt-3 space-y-2.5 rounded-2xl bg-[#000000] p-3.5">
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                maxLength={240}
                placeholder="Ask a poll question..."
                className="w-full rounded-xl bg-[#151515] px-3 py-2 text-[14px] font-semibold text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => {
                  const accent = ['#FFFFFF', '#BDBDBD', '#FFFFFF', '#BDBDBD', '#BDBDBD', '#BDBDBD'][
                    idx % 6
                  ];
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <span
                        style={{ backgroundColor: accent }}
                        className="h-3 w-3 shrink-0 rounded-full"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setPollOptions((prev) =>
                            prev.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                        maxLength={80}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 rounded-xl bg-[#151515] px-3 py-2 text-[13px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove option"
                          className="cursor-pointer p-1.5 text-[#BDBDBD]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {pollOptions.length < 6 ? (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#242424] px-2.5 py-1 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#000000]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add option</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#BDBDBD]">Max 6 options</span>
                )}

                <select
                  value={pollDurationHours === null ? 'none' : String(pollDurationHours)}
                  onChange={(e) =>
                    setPollDurationHours(e.target.value === 'none' ? null : Number(e.target.value))
                  }
                  aria-label="Poll duration"
                  className="rounded-xl bg-[#151515] px-2.5 py-1 text-[12px] font-semibold text-[#FFFFFF] focus:outline-none"
                >
                  {DURATION_OPTIONS.map((d) => (
                    <option key={d.label} value={d.value === null ? 'none' : String(d.value)}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Attribution Preview for Quote / Remix */}
          {(mode === 'quote' || mode === 'remix') && targetPost && (
            <div className="mt-3 rounded-2xl bg-[#000000] p-3">
              <div className="mb-1 flex items-center gap-2">
                <span
                  style={{
                    backgroundColor: mode === 'remix' ? '#FFFFFF' : '#383838',
                    color: mode === 'remix' ? '#000000' : '#FFFFFF',
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-bold"
                >
                  {mode === 'remix' ? (
                    <>
                      <Sparkles className="h-3 w-3" /> Remixing
                    </>
                  ) : (
                    <>
                      <Quote className="h-3 w-3" /> Quoting
                    </>
                  )}
                </span>
                <span className="text-[12px] font-semibold text-[#FFFFFF]">
                  {targetPost.author.displayName}
                </span>
                <span className="text-[11.5px] text-[#BDBDBD]">
                  @{targetPost.author.displayUsername}
                </span>
              </div>
              <p className="line-clamp-3 text-[13px] text-[#BDBDBD]">
                {targetPost.text || targetPost.questionPrompt || targetPost.poll?.question || 'Media post'}
              </p>
            </div>
          )}

          {/* Link Attachment Preview */}
          {link && (
            <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl bg-[#000000] p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-bold text-[#BDBDBD]">
                  {link.siteName || link.url}
                </p>
                <p className="line-clamp-1 text-[13px] font-semibold text-[#FFFFFF]">
                  {link.title || link.url}
                </p>
                {link.description && (
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] text-[#BDBDBD]">
                    {link.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLink(null)}
                aria-label="Remove link"
                className="cursor-pointer p-1 text-[#BDBDBD]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Inline Link Input */}
          {linkInputOpen && (
            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#000000] p-2">
              <input
                type="url"
                value={linkUrlDraft}
                onChange={(e) => setLinkUrlDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAttachLink();
                  }
                }}
                placeholder="https://example.com"
                className="flex-1 bg-transparent px-2 text-[13px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAttachLink}
                disabled={fetchingLink}
                className="cursor-pointer rounded-xl bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#000000] disabled:opacity-50"
              >
                {fetchingLink ? 'Loading...' : 'Attach'}
              </button>
            </div>
          )}

          {/* Media Previews (Reorder + Remove) */}
          {media.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {media.map((m, idx) => (
                <div
                  key={m.id}
                  className="relative overflow-hidden rounded-2xl bg-[#000000]"
                >
                  {m.mediaType === 'video' ? (
                    <video src={m.url} controls className="h-32 w-full object-cover" />
                  ) : (
                    <img
                      src={m.url}
                      alt={m.alt || m.originalName}
                      className="h-32 w-full object-cover"
                    />
                  )}
                  <div className="absolute right-1.5 top-1.5 flex items-center gap-1">
                    {media.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveMedia(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move media earlier"
                          className="cursor-pointer rounded-lg bg-[#000000]/85 p-1 text-[#FFFFFF] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMedia(idx, 1)}
                          disabled={idx === media.length - 1}
                          aria-label="Move media later"
                          className="cursor-pointer rounded-lg bg-[#000000]/85 p-1 text-[#FFFFFF] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setMedia((prev) => prev.filter((item) => item.id !== m.id))}
                      aria-label="Remove media"
                      className="cursor-pointer rounded-lg bg-[#FFFFFF] p-1 text-[#000000]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Emoji Picker */}
          {emojiOpen && (
            <div className="mt-3">
              <EmojiPicker onSelect={insertEmoji} onClose={() => setEmojiOpen(false)} />
            </div>
          )}

          {/* GIF & Sticker Picker (reuses gifFavorites) */}
          {gifOpen && (
            <div className="mt-3 rounded-2xl bg-[#000000] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#BDBDBD]">GIFs & Stickers</span>
                <button
                  type="button"
                  onClick={() => setGifOpen(false)}
                  className="cursor-pointer text-[11px] text-[#BDBDBD] hover:text-[#FFFFFF]"
                >
                  Close
                </button>
              </div>
              <div className="mb-2.5 flex items-center gap-2">
                <input
                  type="url"
                  value={gifUrlDraft}
                  onChange={(e) => setGifUrlDraft(e.target.value)}
                  placeholder="Paste GIF/sticker https:// URL..."
                  className="flex-1 rounded-xl bg-[#151515] px-2.5 py-1.5 text-[12px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAttachGifUrl(gifUrlDraft)}
                  className="cursor-pointer rounded-xl bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#000000]"
                >
                  Add
                </button>
              </div>
              {favoriteGifs.length > 0 && (
                <div className="mb-2.5">
                  <p className="mb-1 text-[11px] font-semibold text-[#BDBDBD]">Saved GIFs</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {favoriteGifs.slice(0, 8).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => handleAttachGifUrl(g.url, g.name)}
                        className="cursor-pointer overflow-hidden rounded-xl bg-[#151515]"
                      >
                        <img src={g.url} alt={g.name} className="h-14 w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="mb-1 text-[11px] font-semibold text-[#BDBDBD]">Quick Stickers</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_STICKERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => insertEmoji(s)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[18px] hover:bg-[#242424]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Topic Selector & Permissions */}
          <div className="mt-3.5 space-y-2.5 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={40}
                placeholder="Topic (optional)"
                className="w-40 rounded-xl bg-[#000000] px-2.5 py-1.5 text-[12px] text-[#FFFFFF] placeholder:text-[#BDBDBD]/60 focus:outline-none"
              />
              {QUICK_TOPIC_SUGGESTIONS.slice(0, 5).map((t) => {
                const active = topic.toLowerCase() === t.toLowerCase();
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopic(active ? '' : t)}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#FFFFFF] text-[#000000]'
                        : 'bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#000000] p-1">
                {(
                  [
                    { id: 'public', label: 'Public', icon: Globe },
                    { id: 'followers', label: 'Followers', icon: Users },
                    { id: 'private', label: 'Private', icon: Lock },
                  ] as const
                ).map((v) => {
                  const Icon = v.icon;
                  const active = visibility === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setVisibility(v.id);
                        if (v.id !== 'public') {
                          setAllowRemix(false);
                          setIsGlobalDiscussion(false);
                        }
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        active ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={visibility !== 'public'}
                onClick={() => setAllowRemix((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                  allowRemix && visibility === 'public'
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'bg-[#000000] text-[#BDBDBD]'
                }`}
              >
                <Repeat2 className="h-3.5 w-3.5" />
                <span>{allowRemix && visibility === 'public' ? 'Remix allowed' : 'Remix off'}</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-3 rounded-xl bg-[#000000] px-3 py-2 text-[12.5px] font-medium text-[#BDBDBD]">
              {error}
            </div>
          )}
        </div>

        {/* Footer Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#000000] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingMedia}
              title="Attach image or video"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#000000] disabled:opacity-50"
            >
              {uploadingMedia ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImageIcon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setLinkInputOpen((v) => !v)}
              title="Attach link"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
            >
              <Link2 className="h-4 w-4" />
            </button>
            {mode === 'create' && (
              <>
                <button
                  type="button"
                  onClick={() => setFormat((f) => (f === 'poll' ? 'post' : 'poll'))}
                  title="Create poll"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#000000]"
                >
                  <BarChart3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFormat((f) => (f === 'question' ? 'post' : 'question'))}
                  title="Ask open question"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setEmojiOpen((v) => !v);
                setGifOpen(false);
              }}
              title="Insert emoji"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
            >
              <Smile className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setGifOpen((v) => !v);
                setEmojiOpen(false);
              }}
              title="GIFs & stickers"
              className="flex h-9 cursor-pointer items-center justify-center rounded-xl bg-[#151515] px-2 text-[11px] font-bold text-[#BDBDBD] hover:bg-[#FFFFFF] hover:text-[#000000]"
            >
              GIF
            </button>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'create' && (
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={savingDraft}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#151515] px-3 py-2 text-[12px] font-semibold text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingDraft ? 'Saving...' : 'Draft'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePublish}
              disabled={submitting || uploadingMedia}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#000000] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{mode === 'edit' ? 'Save changes' : 'Publish'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
