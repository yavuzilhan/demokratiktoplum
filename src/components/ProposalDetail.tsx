import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ThumbsUp,
  ThumbsDown,
  MinusCircle,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Info,
  Lock,
  ArrowUpRight,
  MessageSquare,
  AlertTriangle,
  Pencil,
  Save,
  X,
  Clock,
  List,
} from 'lucide-react';
import {
  AppSettings,
  Proposal,
  ProposalItem,
  ItemComment,
  VoteChoice,
  CitizenProfile,
  ItemSortOption,
  VoteTrustFilter,
  VoteRecord,
  VerificationTier,
} from '../types';
import { FolderIcon } from './FolderIcon';
import { VoteTrustChart } from './VoteTrustChart';
import {
  computeTrustReliabilityScore,
  sumVotesByFilter,
  TIER_META,
} from '../utils/tcknValidator';
import { getCommentEditCountToday, getTodayDateKey } from '../utils/antiSpam';

interface ProposalDetailProps {
  proposal: Proposal;
  items: ProposalItem[];
  comments: ItemComment[];
  citizen: CitizenProfile;
  appSettings: AppSettings;
  userVotes: Record<string, VoteRecord>;
  supportedAlternatives: Record<string, boolean>;
  onBack: () => void;
  onVote: (itemId: string, choice: VoteChoice) => Promise<{ ok: boolean; warning?: string }>;
  onAddComment: (
    itemId: string,
    type: 'comment' | 'alternative',
    text: string,
    alternativeDraft?: string,
    honeypot?: string
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onEditOwnComment: (
    commentId: string,
    text: string,
    alternativeDraft?: string,
    honeypot?: string
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onSupportAlternative: (commentId: string) => void;
  onOpenVerification: (targetStep?: VerificationTier) => void;
  onOpenAddItem: (proposalId: string) => void;
}

type ItemQuickFilter = 'all' | 'high_approval' | 'controversial' | 'with_alternatives';

export const ProposalDetail: React.FC<ProposalDetailProps> = ({
  proposal,
  items,
  comments,
  citizen,
  appSettings,
  userVotes,
  supportedAlternatives,
  onBack,
  onVote,
  onAddComment,
  onEditOwnComment,
  onSupportAlternative,
  onOpenVerification,
  onOpenAddItem,
}) => {
  const [sortOption, setSortOption] = useState<ItemSortOption>('number');
  const [itemSearch, setItemSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<ItemQuickFilter>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isMetaOpen, setIsMetaOpen] = useState(false);
  const [isMobileIndexOpen, setIsMobileIndexOpen] = useState(false);
  const [trustFilter, setTrustFilter] = useState<VoteTrustFilter>('all');
  const clauseSectionRef = useRef<HTMLElement | null>(null);

  // Vote limit warning banner
  const [voteWarning, setVoteWarning] = useState<string | null>(null);

  // Comments & Alternatives Tab + Composer
  const [activeTab, setActiveTab] = useState<'comments' | 'alternatives'>('comments');
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [commentType, setCommentType] = useState<'comment' | 'alternative'>('comment');
  const [commentText, setCommentText] = useState('');
  const [alternativeDraft, setAlternativeDraft] = useState('');
  const [honeypotValue, setHoneypotValue] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);

  // User self-edit state for their own comment / alternative (max 1 edit/day)
  const [editingOwnCommentId, setEditingOwnCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDraft, setEditDraft] = useState('');
  const [editHoneypot, setEditHoneypot] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const proposalItems = useMemo(() => {
    let list = items.filter(
      (i) => i.proposalId === proposal.id && i.status === 'approved'
    );

    if (itemSearch.trim()) {
      const q = itemSearch.toLowerCase();
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.content.toLowerCase().includes(q) ||
          `madde ${i.itemNumber}`.includes(q)
      );
    }

    if (quickFilter === 'high_approval') {
      list = list.filter((i) => {
        const total = i.votes.accept + i.votes.reject + i.votes.abstain;
        return total > 0 && (i.votes.accept / total) * 100 >= 85;
      });
    } else if (quickFilter === 'controversial') {
      list = list.filter((i) => {
        const total = i.votes.accept + i.votes.reject + i.votes.abstain;
        return total > 0 && (i.votes.reject / total) * 100 >= 8;
      });
    } else if (quickFilter === 'with_alternatives') {
      list = list.filter((i) => i.alternativesCount > 0);
    }

    return [...list].sort((a, b) => {
      if (sortOption === 'number') return a.itemNumber - b.itemNumber;
      if (sortOption === 'score') {
        return b.votes.accept - b.votes.reject - (a.votes.accept - a.votes.reject);
      }
      if (sortOption === 'approval_rate') {
        const totalA = a.votes.accept + a.votes.reject + a.votes.abstain || 1;
        const totalB = b.votes.accept + b.votes.reject + b.votes.abstain || 1;
        return b.votes.accept / totalB - a.votes.accept / totalA;
      }
      if (sortOption === 'discussion') {
        return (
          b.commentsCount +
          b.alternativesCount * 3 -
          (a.commentsCount + a.alternativesCount * 3)
        );
      }
      if (sortOption === 'has_alternative') {
        return b.alternativesCount - a.alternativesCount;
      }
      return 0;
    });
  }, [items, proposal.id, sortOption, itemSearch, quickFilter]);

  useEffect(() => {
    if (proposalItems.length === 0) {
      setSelectedItemId(null);
      return;
    }
    const stillExists = proposalItems.some((i) => i.id === selectedItemId);
    if (!stillExists) {
      setSelectedItemId(proposalItems[0].id);
    }
  }, [proposalItems, selectedItemId]);

  const activeItem = useMemo(
    () => proposalItems.find((i) => i.id === selectedItemId) || proposalItems[0] || null,
    [proposalItems, selectedItemId]
  );

  const activeItemIndex = useMemo(
    () => (activeItem ? proposalItems.findIndex((i) => i.id === activeItem.id) : -1),
    [proposalItems, activeItem]
  );
  const prevItem = activeItemIndex > 0 ? proposalItems[activeItemIndex - 1] : null;
  const nextItem =
    activeItemIndex >= 0 && activeItemIndex < proposalItems.length - 1
      ? proposalItems[activeItemIndex + 1]
      : null;

  const handleSelectItem = (itemId: string, scrollOnMobile = false) => {
    setSelectedItemId(itemId);
    setIsComposerOpen(false);
    setIsMobileIndexOpen(false);
    if (scrollOnMobile && typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        clauseSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const todayKey = getTodayDateKey();

  // Clear inline warnings/editors when switching active item
  useEffect(() => {
    setVoteWarning(null);
    setComposerError(null);
    setEditingOwnCommentId(null);
    setEditError(null);
  }, [selectedItemId]);

  const isCommentOwnedByMe = (c: ItemComment): boolean => {
    if (citizen.uid && c.authorUid) return c.authorUid === citizen.uid;
    return false;
  };

  // Show all approved comments + current user's own pending comments on this item
  const activeItemComments = useMemo(() => {
    if (!activeItem) return [];
    return comments
      .filter(
        (c) =>
          c.itemId === activeItem.id &&
          (c.status === 'approved' || (c.status === 'pending' && isCommentOwnedByMe(c)))
      )
      .sort((a, b) => {
        const aMine = isCommentOwnedByMe(a) ? 1 : 0;
        const bMine = isCommentOwnedByMe(b) ? 1 : 0;
        if (aMine !== bMine) return bMine - aMine;
        if (a.type === 'alternative' && b.type !== 'alternative') return -1;
        if (a.type !== 'alternative' && b.type === 'alternative') return 1;
        return b.supportCount - a.supportCount;
      });
  }, [comments, activeItem, citizen.uid]);

  // Existing comment & alternative authored by current user on active item (1 comment + 1 alternative limit)
  const myCommentOnActiveItem = useMemo(() => {
    if (!activeItem || !citizen.uid) return undefined;
    return comments.find(
      (c) =>
        c.itemId === activeItem.id &&
        c.type === 'comment' &&
        c.authorUid === citizen.uid &&
        c.status !== 'rejected'
    );
  }, [comments, activeItem, citizen.uid]);

  const myAlternativeOnActiveItem = useMemo(() => {
    if (!activeItem || !citizen.uid) return undefined;
    return comments.find(
      (c) =>
        c.itemId === activeItem.id &&
        c.type === 'alternative' &&
        c.authorUid === citizen.uid &&
        c.status !== 'rejected'
    );
  }, [comments, activeItem, citizen.uid]);

  const displayedComments = useMemo(() => {
    if (activeTab === 'alternatives') {
      return activeItemComments.filter((c) => c.type === 'alternative');
    }
    return activeItemComments;
  }, [activeItemComments, activeTab]);

  const isAdmin = citizen.isAdmin === true;
  const canComment = isAdmin || citizen.tier >= appSettings.minTierToComment;
  const canWriteAlternative = isAdmin || citizen.tier >= appSettings.minTierToPropose;
  const canSupport = isAdmin || citizen.tier >= 2;

  const handleVoteClick = async (choice: VoteChoice) => {
    if (!activeItem) return;
    setVoteWarning(null);
    const res = await onVote(activeItem.id, choice);
    if (!res.ok && res.warning) {
      setVoteWarning(res.warning);
    }
  };

  const maxCommentEditsPerDay = Math.max(1, appSettings.maxCommentEditsPerDay || 1);

  const openOwnCommentEditor = (comment: ItemComment) => {
    const usedEditsToday = getCommentEditCountToday(comment.id, comment.lastEditedDate);
    if (!isAdmin && usedEditsToday >= maxCommentEditsPerDay) {
      setSubmissionNotice(
        `Bu katkınızı bugün zaten ${maxCommentEditsPerDay} kez düzenlediniz. Günlük düzenleme hakkınız yarın yenilenecektir.`
      );
      setTimeout(() => setSubmissionNotice(null), 5000);
      return;
    }
    setIsComposerOpen(false);
    setActiveTab(comment.type === 'alternative' ? 'alternatives' : 'comments');
    setEditingOwnCommentId(comment.id);
    setEditText(comment.text);
    setEditDraft(comment.alternativeDraft || '');
    setEditHoneypot('');
    setEditError(null);
  };

  const handleSaveOwnCommentEdit = async (e: React.FormEvent, comment: ItemComment) => {
    e.preventDefault();
    setEditError(null);
    setEditSaving(true);
    try {
      const res = await onEditOwnComment(
        comment.id,
        editText.trim(),
        comment.type === 'alternative' ? editDraft.trim() : undefined,
        editHoneypot
      );
      if (res.ok) {
        setEditingOwnCommentId(null);
        setSubmissionNotice(
          res.message ||
            `Katkınız güncellendi (günlük düzenleme limiti: ${maxCommentEditsPerDay}).`
        );
        setTimeout(() => setSubmissionNotice(null), 5500);
      } else {
        setEditError(res.error || 'Katkı güncellenemedi.');
      }
    } finally {
      setEditSaving(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposerError(null);
    if (!activeItem || !commentText.trim()) return;

    if (commentType === 'comment' && !canComment) {
      onOpenVerification(appSettings.minTierToComment);
      return;
    }
    if (commentType === 'alternative' && !canWriteAlternative) {
      onOpenVerification(appSettings.minTierToPropose);
      return;
    }
    if (commentType === 'alternative' && !alternativeDraft.trim()) return;

    const res = await onAddComment(
      activeItem.id,
      commentType,
      commentText.trim(),
      commentType === 'alternative' ? alternativeDraft.trim() : undefined,
      honeypotValue
    );

    if (!res.ok) {
      setComposerError(res.error || 'Katkınız gönderilemedi.');
      return;
    }

    setCommentText('');
    setAlternativeDraft('');
    setHoneypotValue('');
    setIsComposerOpen(false);
    setSubmissionNotice(
      res.message ||
        (commentType === 'alternative'
          ? 'Alternatif madde taslağınız yönetici onayına gönderildi.'
          : 'Görüşünüz yönetici onayına gönderildi.')
    );
    setTimeout(() => setSubmissionNotice(null), 5500);
  };

  const activeVoteRecord = activeItem ? userVotes[activeItem.id] : undefined;
  const hasUsedDailyVoteChange =
    !isAdmin &&
    Boolean(
      activeVoteRecord &&
        activeVoteRecord.lastChangedDate === todayKey &&
        (activeVoteRecord.changeCountToday ?? 1) >= appSettings.maxVoteChangesPerDay
    );
  const activeFilteredVotes = activeItem
    ? sumVotesByFilter(activeItem.votesByTier, trustFilter)
    : { accept: 0, reject: 0, abstain: 0 };
  const activeNetScore = activeFilteredVotes.accept - activeFilteredVotes.reject;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-7 pb-6 md:py-8 space-y-4 sm:space-y-6">
      {/* Compact Native Top Bar on Mobile / Editorial Breadcrumb Bar on Desktop */}
      <div className="sticky top-0 z-30 -mx-4 px-4 py-2.5 bg-[var(--color-bg)]/95 backdrop-blur-md border-b border-[var(--color-border)] md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:border-b-0 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[36px] md:min-h-0 py-1 pr-1 font-semibold text-[var(--color-text-primary)] md:text-[var(--color-text-secondary)] hover:text-[var(--color-accent-text)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
            <span>Dosyalar</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
          <span className="truncate hidden sm:inline">{proposal.category}</span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 hidden sm:inline opacity-60" />
          <span className="text-[var(--color-text-primary)] font-medium truncate">
            {proposal.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isAdmin && citizen.tier < appSettings.minTierToPropose) {
              onOpenVerification(appSettings.minTierToPropose);
            } else {
              onOpenAddItem(proposal.id);
            }
          }}
          className="memleket-btn-primary px-3 sm:px-3.5 h-9 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          title={
            !isAdmin && citizen.tier < appSettings.minTierToPropose
              ? `Yeni madde eklemek için ${TIER_META[appSettings.minTierToPropose].shortLabel} doğrulaması gereklidir`
              : 'Klasöre yeni madde ekle'
          }
        >
          {!isAdmin && citizen.tier < appSettings.minTierToPropose ? (
            <Lock className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Plus className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>Madde Ekle</span>
        </button>
      </div>

      {/* LAYER 1: Visually Distinct Navy-Tinted Dossier Header Card + Collapsible Künye Grid */}
      <div
        className="rounded-2xl border border-[var(--color-accent-border)] overflow-hidden"
        style={{
          background:
            'linear-gradient(180deg, color-mix(in srgb, var(--color-accent) 68%, var(--color-surface)) 0%, var(--color-surface) 100%)',
        }}
      >
        <div className="p-4 sm:p-5 flex items-start gap-3 sm:gap-4">
          <div className="pt-0.5 sm:pt-1 shrink-0">
            <FolderIcon itemsCount={proposal.itemsCount} isOpen={true} size="lg" />
          </div>
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] sm:text-xs tabular-nums">
              <span className="font-bold" style={{ color: 'var(--color-accent-text)' }}>
                {proposal.category}
              </span>
              <span className="text-[var(--color-text-muted)]">·</span>
              <span className="text-[var(--color-text-secondary)]">
                <strong>{proposalItems.length}</strong> Madde
              </span>
              <span className="text-[var(--color-text-muted)]">·</span>
              <span className="text-[var(--color-text-secondary)]">
                <strong>{proposal.totalVotes.toLocaleString('tr-TR')}</strong> Oy
              </span>
              <span className="text-[var(--color-text-muted)]">·</span>
              <span
                className="font-semibold"
                style={{ color: 'var(--color-accent-secondary-text)' }}
              >
                %{proposal.approvalRate} Kabul
              </span>
            </div>

            <h1 className="font-heading font-bold text-lg sm:text-2xl lg:text-3xl text-[var(--color-text-primary)] leading-tight">
              {proposal.title}
            </h1>
          </div>
        </div>

        {/* Collapsible Dossier Metadata Grid (Dosya Künyesi) */}
        <div className="border-t border-[var(--color-accent-border)]/70 bg-[var(--color-surface)]/80">
          <button
            type="button"
            onClick={() => setIsMetaOpen((prev) => !prev)}
            aria-expanded={isMetaOpen}
            className="w-full px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-accent-text)] hover:bg-[var(--color-accent)]/40 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>Dosya Künyesi ve Özeti</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                isMetaOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isMetaOpen && (
            <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] space-y-3">
              <p className="text-xs sm:text-[13px] text-[var(--color-text-secondary)] leading-relaxed">
                {proposal.description}
              </p>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                  <dt className="text-[10.5px] text-[var(--color-text-muted)]">Hazırlayan</dt>
                  <dd className="font-semibold text-[var(--color-text-primary)] truncate mt-0.5">
                    {proposal.authorName}
                  </dd>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                  <dt className="text-[10.5px] text-[var(--color-text-muted)]">Kategori</dt>
                  <dd className="font-semibold text-[var(--color-text-primary)] truncate mt-0.5">
                    {proposal.category}
                  </dd>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                  <dt className="text-[10.5px] text-[var(--color-text-muted)]">Açılış Tarihi</dt>
                  <dd className="font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                    {proposal.createdAt}
                  </dd>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                  <dt className="text-[10.5px] text-[var(--color-text-muted)]">Kayıtlı Oy</dt>
                  <dd className="font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
                    {proposal.totalVotes.toLocaleString('tr-TR')}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Two-Column Editorial Workspace on lg+, Layered Native Stack on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* LAYER 2: Collapsible Clause Index on Mobile (< lg), Always-Open Sticky Sidebar on Desktop (lg+) */}
        <aside className="lg:col-span-4 rounded-2xl border border-[var(--color-border-strong)]/80 lg:border-[var(--color-accent-border)] overflow-hidden lg:sticky lg:top-20 shadow-2xs bg-[var(--color-surface-subtle)] lg:bg-[var(--color-surface)]">
          {/* Mobile Collapsible Index Trigger Bar (< lg) */}
          <button
            type="button"
            onClick={() => setIsMobileIndexOpen((prev) => !prev)}
            aria-expanded={isMobileIndexOpen}
            className="lg:hidden w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-primary-text)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <List className="w-4 h-4 shrink-0 opacity-85" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75 tabular-nums">
                  Klasör Maddeleri ({proposalItems.length})
                </div>
                <div className="text-xs font-semibold truncate">
                  {activeItem
                    ? `${String(activeItem.itemNumber).padStart(2, '0')} · ${activeItem.title}`
                    : 'Madde seçin'}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white/15 shrink-0">
              <span>{isMobileIndexOpen ? 'Gizle' : 'Liste'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMobileIndexOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {/* Index Body (Always visible on lg+, toggled on < lg) */}
          <div className={isMobileIndexOpen ? 'block' : 'hidden lg:block'}>
            <div
              className="p-3.5 sm:p-4 border-b border-[var(--color-accent-border)] space-y-2.5 sm:space-y-3"
              style={{
                background:
                  'linear-gradient(180deg, var(--color-accent) 0%, var(--color-surface) 100%)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="text-xs font-bold uppercase tracking-wider tabular-nums"
                  style={{ color: 'var(--color-accent-text)' }}
                >
                  Klasör İçeriği ({proposalItems.length})
                </h2>
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value as ItemSortOption)}
                  aria-label="Maddeleri sırala"
                  className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] focus:outline-none cursor-pointer"
                >
                  <option value="number">Madde Sırası</option>
                  <option value="score">Net Skor</option>
                  <option value="approval_rate">Kabul Oranı</option>
                  <option value="discussion">En Çok Tartışılan</option>
                  <option value="has_alternative">Alternatifli</option>
                </select>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Klasör içinde madde ara…"
                  className="w-full pl-8 pr-3 py-2 sm:py-1.5 text-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                />
              </div>

              <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5 sm:gap-1 -mx-1 px-1 pb-0.5 sm:mx-0 sm:px-0 sm:pb-0">
                {(
                  [
                    { id: 'all', label: 'Tümü' },
                    { id: 'high_approval', label: 'Yüksek Kabul' },
                    { id: 'controversial', label: 'Tartışmalı' },
                    { id: 'with_alternatives', label: 'Alternatifli' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setQuickFilter(tab.id)}
                    className={`px-2.5 py-1.5 sm:py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      quickFilter === tab.id
                        ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)]'
                        : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-1.5 max-h-[300px] lg:max-h-[540px] overflow-y-auto space-y-0.5 bg-[var(--color-surface)]">
            {proposalItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">
                Bu kritere uygun madde bulunamadı.
              </div>
            ) : (
              proposalItems.map((item) => {
                const total = item.votes.accept + item.votes.reject + item.votes.abstain;
                const acceptPct = total > 0 ? Math.round((item.votes.accept / total) * 100) : 0;
                const isSelected = activeItem?.id === item.id;
                const voted = userVotes[item.id];
                const itemTrust = computeTrustReliabilityScore(item.votesByTier);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item.id, true)}
                    className={`relative w-full text-left px-3 py-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--color-surface-subtle)]'
                        : 'hover:bg-[var(--color-surface-subtle)]/60'
                    }`}
                  >
                    {isSelected && (
                      <span
                        className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full"
                        style={{ backgroundColor: 'var(--color-accent-secondary-solid)' }}
                      />
                    )}
                    <span
                      className="w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums border"
                      style={
                        isSelected
                          ? {
                              backgroundColor: 'var(--color-accent-secondary)',
                              borderColor: 'var(--color-accent-secondary-border)',
                              color: 'var(--color-accent-secondary-text)',
                            }
                          : {
                              backgroundColor: 'var(--color-surface)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text-secondary)',
                            }
                      }
                    >
                      {String(item.itemNumber).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold text-[var(--color-text-primary)] truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1.5 tabular-nums mt-0.5">
                        <span>{total.toLocaleString('tr-TR')} oy</span>
                        <span>·</span>
                        <span>Güven %{itemTrust.verifiedSharePct}</span>
                        {voted && (
                          <>
                            <span>·</span>
                            <span
                              className="font-semibold"
                              style={{ color: 'var(--color-accent-secondary-text)' }}
                            >
                              Oylandı (S{voted.tier})
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="text-xs font-bold tabular-nums"
                        style={{
                          color: isSelected
                            ? 'var(--color-accent-secondary-text)'
                            : 'var(--color-text-secondary)',
                        }}
                      >
                        %{acceptPct}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                    </div>
                  </button>
                );
              })
            )}
            </div>
          </div>
        </aside>

        {/* LAYER 3 + LAYER 4: Active Clause Card & Visually Separate Discussion Card */}
        <section ref={clauseSectionRef} className="lg:col-span-8 scroll-mt-16 space-y-4">
          {!activeItem ? (
            <div className="memleket-card p-8 sm:p-12 text-center text-sm text-[var(--color-text-muted)]">
              İncelemek için klasör listesinden bir madde seçin.
            </div>
          ) : (
            <>
            <div className="memleket-card p-4 sm:p-7 space-y-5 sm:space-y-6">
              {/* Mobile-Only Quick Prev / Next Clause Navigator */}
              {proposalItems.length > 1 && (
                <div className="flex lg:hidden items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
                  <button
                    type="button"
                    disabled={!prevItem}
                    onClick={() => prevItem && handleSelectItem(prevItem.id)}
                    className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-secondary)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Önceki</span>
                  </button>
                  <span className="text-[11px] font-bold text-[var(--color-text-muted)] tabular-nums">
                    Madde {activeItemIndex + 1} / {proposalItems.length}
                  </span>
                  <button
                    type="button"
                    disabled={!nextItem}
                    onClick={() => nextItem && handleSelectItem(nextItem.id)}
                    className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-secondary)] disabled:opacity-40 cursor-pointer"
                  >
                    <span>Sonraki</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Top Meta & Net Score */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--color-text-muted)] font-medium">
                  Madde {activeItem.itemNumber} · {activeItem.submittedBy}
                </span>
                <span className="text-[var(--color-text-muted)] tabular-nums">
                  Net Skor:{' '}
                  <strong
                    className="text-sm font-bold"
                    style={{
                      color:
                        activeNetScore >= 0
                          ? 'var(--color-accent-secondary-text)'
                          : 'var(--color-vote-reject-text)',
                    }}
                  >
                    {activeNetScore >= 0 ? `+${activeNetScore.toLocaleString('tr-TR')}` : activeNetScore.toLocaleString('tr-TR')}
                  </strong>
                </span>
              </div>

              {/* Article Heading & Official Serif Quote */}
              <div className="space-y-3.5 sm:space-y-4">
                <h2 className="font-heading font-bold text-lg sm:text-2xl text-[var(--color-text-primary)] leading-snug">
                  {activeItem.title}
                </h2>
                <blockquote className="official-clause px-4 sm:px-5 py-3.5 sm:py-4 space-y-1.5">
                  <span
                    className="block font-serif-official text-3xl leading-[0.55] select-none"
                    style={{ color: 'var(--color-accent-secondary-solid)' }}
                    aria-hidden="true"
                  >
                    “
                  </span>
                  <p className="font-serif-official text-[15.5px] sm:text-[17.5px] leading-relaxed text-[var(--color-text-primary)]">
                    {activeItem.content}
                  </p>
                </blockquote>
              </div>

              {/* Recessed Voting Zone (Distinct tonal surface so voting stands out clearly from clause text) */}
              <div className="p-3.5 sm:p-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Görüşünüzü oylayın
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-xs text-[var(--color-text-muted)]">
                    <ShieldCheck
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: 'var(--color-accent-secondary-solid)' }}
                    />
                    <span>{TIER_META[citizen.tier].shortLabel}</span>
                  </span>
                </div>

                {/* 3-Column Thumb-Friendly Voting Bar on Mobile & Desktop */}
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    aria-pressed={activeVoteRecord?.choice === 'accept'}
                    onClick={() => handleVoteClick('accept')}
                    className="py-2.5 sm:py-0 sm:h-11 px-2 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-all cursor-pointer tabular-nums active:scale-[0.98]"
                    style={
                      activeVoteRecord?.choice === 'accept'
                        ? {
                            backgroundColor: 'var(--color-accent-secondary)',
                            borderColor: 'var(--color-accent-secondary-solid)',
                            color: 'var(--color-accent-secondary-text)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface)',
                            borderColor: 'var(--color-border)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    <ThumbsUp className="w-4 h-4 shrink-0" />
                    <span>Kabul</span>
                    <span className="text-[11px] sm:text-xs opacity-75 font-medium">
                      ({activeFilteredVotes.accept.toLocaleString('tr-TR')})
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={activeVoteRecord?.choice === 'abstain'}
                    onClick={() => handleVoteClick('abstain')}
                    className="py-2.5 sm:py-0 sm:h-11 px-2 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-all cursor-pointer tabular-nums active:scale-[0.98]"
                    style={
                      activeVoteRecord?.choice === 'abstain'
                        ? {
                            backgroundColor: 'var(--color-surface)',
                            borderColor: 'var(--color-border-strong)',
                            color: 'var(--color-text-primary)',
                            boxShadow: 'inset 0 0 0 1px var(--color-border-strong)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface)',
                            borderColor: 'var(--color-border)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    <MinusCircle className="w-4 h-4 shrink-0" />
                    <span>Çekimser</span>
                    <span className="text-[11px] sm:text-xs opacity-75 font-medium">
                      ({activeFilteredVotes.abstain.toLocaleString('tr-TR')})
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={activeVoteRecord?.choice === 'reject'}
                    onClick={() => handleVoteClick('reject')}
                    className="py-2.5 sm:py-0 sm:h-11 px-2 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-all cursor-pointer tabular-nums active:scale-[0.98]"
                    style={
                      activeVoteRecord?.choice === 'reject'
                        ? {
                            backgroundColor:
                              'color-mix(in srgb, var(--color-vote-reject) 14%, transparent)',
                            borderColor: 'var(--color-vote-reject)',
                            color: 'var(--color-vote-reject-text)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface)',
                            borderColor: 'var(--color-border)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    <ThumbsDown className="w-4 h-4 shrink-0" />
                    <span>Red</span>
                    <span className="text-[11px] sm:text-xs opacity-75 font-medium">
                      ({activeFilteredVotes.reject.toLocaleString('tr-TR')})
                    </span>
                  </button>
                </div>

                {/* Daily Vote-Change Limit Warning / Info */}
                {voteWarning ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-vote-reject) 10%, transparent)',
                      borderColor: 'color-mix(in srgb, var(--color-vote-reject) 30%, transparent)',
                      color: 'var(--color-vote-reject-text)',
                    }}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{voteWarning}</span>
                  </div>
                ) : hasUsedDailyVoteChange ? (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[11.5px] text-[var(--color-text-muted)]">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Bugünkü oy değiştirme hakkınız kullanıldı ({appSettings.maxVoteChangesPerDay}/{appSettings.maxVoteChangesPerDay}). Yarın tekrar değiştirebilirsiniz.
                    </span>
                  </div>
                ) : null}

                {/* Compact Upgrade Prompt if user voted at Tier < 4 */}
                {activeVoteRecord && citizen.tier < 4 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--color-accent)] text-[var(--color-accent-text)] text-xs">
                    <span>
                      Oyunuz <strong>Seviye {activeVoteRecord.tier}</strong> sınıfında kayıtlı.
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenVerification()}
                      className="font-bold inline-flex items-center gap-1 underline underline-offset-2 cursor-pointer shrink-0"
                    >
                      <span>Seviyeyi Yükselt</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Stacked Bar + Collapsible 4-Tier Trust Breakdown Toggle Grid */}
                <VoteTrustChart
                  votesByTier={activeItem.votesByTier}
                  activeFilter={trustFilter}
                  onChangeFilter={setTrustFilter}
                  userVoteTier={activeVoteRecord?.tier}
                  tier2MaxAccountsPerDevice={appSettings.tier2MaxAccountsPerDevice}
                />
              </div>
            </div>

            {/* LAYER 4: Visually Separate Tinted Comments & Alternatives Card */}
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="grid grid-cols-2 sm:inline-flex p-1 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setActiveTab('comments')}
                      className={`px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                        activeTab === 'comments'
                          ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      Görüşler ({activeItemComments.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('alternatives')}
                      className={`px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                        activeTab === 'alternatives'
                          ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      Alternatifler ({activeItemComments.filter((c) => c.type === 'alternative').length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsComposerOpen((prev) => !prev)}
                    className="memleket-btn-outline w-full sm:w-auto justify-center px-3.5 h-10 sm:h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Görüş / Alternatif Yaz</span>
                  </button>
                </div>

                {submissionNotice && (
                  <div
                    className="p-3 rounded-xl text-xs font-medium border"
                    style={{
                      backgroundColor: 'var(--color-accent-secondary)',
                      borderColor: 'var(--color-accent-secondary-border)',
                      color: 'var(--color-accent-secondary-text)',
                    }}
                  >
                    {submissionNotice}
                  </div>
                )}

                {/* Inline Tier-Gated & Anti-Spam Composer */}
                {isComposerOpen && (
                  <div className="p-3.5 sm:p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="grid grid-cols-2 sm:inline-flex p-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setCommentType('comment');
                            setComposerError(null);
                          }}
                          className={`px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-md text-[11.5px] sm:text-xs font-semibold cursor-pointer ${
                            commentType === 'comment'
                              ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          Görüş / Fikir (S{appSettings.minTierToComment}{appSettings.minTierToComment < 4 ? '+' : ''})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCommentType('alternative');
                            setComposerError(null);
                          }}
                          className={`px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-md text-[11.5px] sm:text-xs font-semibold cursor-pointer ${
                            commentType === 'alternative'
                              ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          Alternatif (S{appSettings.minTierToPropose}{appSettings.minTierToPropose < 4 ? '+' : ''})
                        </button>
                      </div>
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        {isAdmin
                          ? 'Yönetici yetkisi aktif · Günlük limit ve spam kısıtlarından muafsınız'
                          : `Madde başına maks. 1 görüş + 1 alternatif · Günde ${maxCommentEditsPerDay} düzenleme`}
                      </span>
                    </div>

                    {/* Tier Gate Check OR 1-Per-Item Uniqueness Gate */}
                    {commentType === 'comment' && !canComment ? (
                      <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
                          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[var(--color-accent-solid)]" />
                          <span>
                            Görüş ve yorum yazabilmek için en az{' '}
                            <strong>{TIER_META[appSettings.minTierToComment].shortLabel}</strong> doğrulaması gereklidir.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenVerification(appSettings.minTierToComment)}
                          className="memleket-btn-decision px-3.5 py-2 text-xs shrink-0 cursor-pointer"
                        >
                          Seviye {appSettings.minTierToComment} Doğrulaması Yap
                        </button>
                      </div>
                    ) : commentType === 'alternative' && !canWriteAlternative ? (
                      <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
                          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[var(--color-accent-secondary-solid)]" />
                          <span>
                            Ana maddeye <strong>Alternatif Madde Taslağı</strong> önerebilmek için{' '}
                            <strong>{TIER_META[appSettings.minTierToPropose].shortLabel}</strong>{' '}
                            doğrulaması gereklidir.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenVerification(appSettings.minTierToPropose)}
                          className="memleket-btn-decision px-3.5 py-2 text-xs shrink-0 cursor-pointer"
                        >
                          Seviye {appSettings.minTierToPropose} Doğrulaması Yap
                        </button>
                      </div>
                    ) : !isAdmin && commentType === 'comment' && myCommentOnActiveItem ? (
                      <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
                          <div className="font-semibold text-[var(--color-text-primary)]">
                            Bu maddeye zaten bir görüş yazdınız (1/1)
                          </div>
                          <p>
                            Spam koruması kapsamında her maddeye en fazla 1 görüş eklenebilir. Mevcut görüşünüzü günde {maxCommentEditsPerDay} kez düzenleyebilirsiniz.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openOwnCommentEditor(myCommentOnActiveItem)}
                          className="memleket-btn-institutional px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Mevcut Görüşümü Düzenle</span>
                        </button>
                      </div>
                    ) : !isAdmin && commentType === 'alternative' && myAlternativeOnActiveItem ? (
                      <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
                          <div className="font-semibold text-[var(--color-text-primary)]">
                            Bu maddeye zaten bir alternatif taslak sundunuz (1/1)
                          </div>
                          <p>
                            Spam koruması kapsamında her maddeye en fazla 1 alternatif taslak eklenebilir. Mevcut taslağınızı günde {maxCommentEditsPerDay} kez düzenleyebilirsiniz.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openOwnCommentEditor(myAlternativeOnActiveItem)}
                          className="memleket-btn-institutional px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Mevcut Alternatifimi Düzenle</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitComment} className="space-y-3">
                        {/* Invisible Honeypot Field (Bot Trap) */}
                        <input
                          type="text"
                          name="website_url_check"
                          value={honeypotValue}
                          onChange={(e) => setHoneypotValue(e.target.value)}
                          tabIndex={-1}
                          autoComplete="off"
                          aria-hidden="true"
                          className="hidden"
                        />

                        {composerError && (
                          <div
                            role="alert"
                            className="p-2.5 rounded-lg text-xs flex items-start gap-2 border"
                            style={{
                              backgroundColor:
                                'color-mix(in srgb, var(--color-vote-reject) 10%, transparent)',
                              borderColor:
                                'color-mix(in srgb, var(--color-vote-reject) 30%, transparent)',
                              color: 'var(--color-vote-reject-text)',
                            }}
                          >
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{composerError}</span>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                            {commentType === 'alternative' ? 'Değişiklik Gerekçesi' : 'Görüşünüz'}
                          </label>
                          <textarea
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            rows={3}
                            placeholder={
                              commentType === 'alternative'
                                ? 'Bu maddede neden değişiklik önerdiğinizi kısaca açıklayın (en az 12 karakter)…'
                                : appSettings.blockUrlsInComments
                                ? 'Madde hakkındaki değerlendirmenizi paylaşın (en az 12 karakter, harici link yasaktır)…'
                                : 'Madde hakkındaki değerlendirmenizi paylaşın (en az 12 karakter)…'
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                            required
                          />
                        </div>

                        {commentType === 'alternative' && (
                          <div className="space-y-1">
                            <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                              Önerilen Alternatif Madde Metni
                            </label>
                            <textarea
                              value={alternativeDraft}
                              onChange={(e) => setAlternativeDraft(e.target.value)}
                              rows={3}
                              placeholder="Maddenin yerine geçmesini önerdiğiniz tam metni yazın (en az 20 karakter)…"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] font-serif-official text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                              required
                            />
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsComposerOpen(false);
                              setComposerError(null);
                            }}
                            className="memleket-btn-outline px-3.5 py-1.5 text-xs cursor-pointer"
                          >
                            Vazgeç
                          </button>
                          <button
                            type="submit"
                            className="memleket-btn-primary px-4 py-1.5 text-xs cursor-pointer"
                          >
                            Onaya Gönder
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Comments List */}
                <div className="space-y-3">
                  {displayedComments.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 text-center space-y-1.5">
                      <MessageSquare className="w-5 h-5 mx-auto text-[var(--color-text-muted)]" />
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {activeTab === 'alternatives'
                          ? 'Bu madde için henüz onaylanmış bir alternatif taslak bulunmuyor.'
                          : 'Bu maddeye ilk değerlendirmeyi siz ekleyebilirsiniz.'}
                      </p>
                    </div>
                  ) : (
                    displayedComments.map((comment) => {
                      const isAlt = comment.type === 'alternative';
                      const isSupported = Boolean(supportedAlternatives[comment.id]);
                      const authorTier = comment.authorTier || (isAlt ? 4 : 3);
                      const isMine = isAdmin || isCommentOwnedByMe(comment);
                      const isEditingMe = editingOwnCommentId === comment.id;
                      const usedEditsToday = getCommentEditCountToday(
                        comment.id,
                        comment.lastEditedDate
                      );
                      const editedToday = !isAdmin && usedEditsToday >= maxCommentEditsPerDay;

                      return (
                        <article
                          key={comment.id}
                          className="p-4 rounded-xl border transition-colors space-y-2.5"
                          style={
                            isAlt
                              ? {
                                  borderColor: 'var(--color-accent-secondary-border)',
                                  backgroundColor:
                                    'color-mix(in srgb, var(--color-accent-secondary) 35%, var(--color-surface))',
                                }
                              : {
                                  borderColor: 'var(--color-border)',
                                  backgroundColor: 'var(--color-surface)',
                                }
                          }
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[var(--color-text-primary)]">
                              {comment.authorName}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded text-[10.5px] font-semibold"
                              style={{
                                backgroundColor:
                                  authorTier === 4
                                    ? 'var(--color-accent-secondary)'
                                    : 'var(--color-accent)',
                                color:
                                  authorTier === 4
                                    ? 'var(--color-accent-secondary-text)'
                                    : 'var(--color-accent-text)',
                              }}
                            >
                              Seviye {authorTier}
                            </span>
                            <span className="text-[var(--color-text-muted)]">
                              · {isAlt ? 'Alternatif Taslak' : 'Görüş'}
                            </span>
                            {comment.status === 'pending' && (
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                                style={{
                                  backgroundColor: 'var(--color-accent)',
                                  color: 'var(--color-accent-text)',
                                }}
                              >
                                Onay Bekliyor
                              </span>
                            )}
                            {comment.editedAt && (
                              <span className="text-[10.5px] text-[var(--color-text-muted)]">
                                · Düzenlendi
                              </span>
                            )}

                            <div className="w-full sm:w-auto sm:ml-auto flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0">
                              {isMine && !isEditingMe && (
                                <button
                                  type="button"
                                  onClick={() => openOwnCommentEditor(comment)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 sm:px-2 sm:py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                                    editedToday
                                      ? 'border-[var(--color-border)] text-[var(--color-text-muted)] opacity-75'
                                      : 'border-[var(--color-accent-secondary-border)] text-[var(--color-accent-secondary-text)] bg-[var(--color-surface)] hover:bg-[var(--color-accent-secondary)]'
                                  }`}
                                  title={
                                    editedToday
                                      ? `Bugünkü düzenleme hakkınız (${maxCommentEditsPerDay}/${maxCommentEditsPerDay}) kullanıldı`
                                      : `Katkınızı günde ${maxCommentEditsPerDay} kez düzenleyebilirsiniz`
                                  }
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>{editedToday ? 'Bugün Düzenlendi' : 'Düzenle'}</span>
                                </button>
                              )}
                              <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums ml-auto sm:ml-0">
                                {comment.createdAt}
                              </span>
                            </div>
                          </div>

                          {isEditingMe ? (
                            <form
                              onSubmit={(e) => handleSaveOwnCommentEdit(e, comment)}
                              className="p-3.5 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] space-y-3"
                            >
                              <input
                                type="text"
                                name="edit_honeypot"
                                value={editHoneypot}
                                onChange={(e) => setEditHoneypot(e.target.value)}
                                tabIndex={-1}
                                autoComplete="off"
                                aria-hidden="true"
                                className="hidden"
                              />
                              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--color-accent-secondary-text)]">
                                <span>
                                  {isAdmin
                                    ? 'Katkıyı Düzenleyin (Yönetici · Sınırsız)'
                                    : 'Katkınızı Düzenleyin (Günde 1 düzenleme hakkı)'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingOwnCommentId(null)}
                                  className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {editError && (
                                <div className="p-2 rounded-lg text-xs text-[var(--color-vote-reject-text)] bg-[var(--color-vote-reject)]/10 flex items-center gap-1.5">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{editError}</span>
                                </div>
                              )}
                              <textarea
                                rows={3}
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
                                required
                              />
                              {isAlt && (
                                <textarea
                                  rows={3}
                                  value={editDraft}
                                  onChange={(e) => setEditDraft(e.target.value)}
                                  placeholder="Alternatif madde metni…"
                                  className="w-full p-2.5 rounded-lg border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface-subtle)] font-serif-official text-sm text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
                                  required
                                />
                              )}
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingOwnCommentId(null)}
                                  className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
                                >
                                  Vazgeç
                                </button>
                                <button
                                  type="submit"
                                  disabled={editSaving}
                                  className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>{editSaving ? 'Kaydediliyor…' : 'Güncelle'}</span>
                                </button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                                {comment.text}
                              </p>

                              {isAlt && comment.alternativeDraft && (
                                <div
                                  className="p-3.5 rounded-xl border space-y-1.5"
                                  style={{
                                    backgroundColor: 'var(--color-accent-secondary)',
                                    borderColor: 'var(--color-accent-secondary-border)',
                                  }}
                                >
                                  <div
                                    className="text-[10.5px] font-bold uppercase tracking-wider opacity-80"
                                    style={{ color: 'var(--color-accent-secondary-text)' }}
                                  >
                                    Önerilen Madde Metni
                                  </div>
                                  <p
                                    className="font-serif-official text-[15px] leading-relaxed"
                                    style={{ color: 'var(--color-accent-secondary-text)' }}
                                  >
                                    “{comment.alternativeDraft}”
                                  </p>
                                </div>
                              )}

                              {isAlt && comment.status === 'approved' && (
                                <button
                                  type="button"
                                  aria-pressed={isSupported}
                                  onClick={() => {
                                    if (!canSupport) {
                                      onOpenVerification();
                                      return;
                                    }
                                    onSupportAlternative(comment.id);
                                  }}
                                  className="inline-flex items-center gap-1.5 h-9 sm:h-8 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer tabular-nums"
                                  style={
                                    isSupported
                                      ? {
                                          backgroundColor: 'var(--color-accent-secondary)',
                                          borderColor: 'var(--color-accent-secondary-border)',
                                          color: 'var(--color-accent-secondary-text)',
                                        }
                                      : {
                                          backgroundColor: 'var(--color-surface)',
                                          borderColor: 'var(--color-border)',
                                          color: 'var(--color-text-secondary)',
                                        }
                                  }
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                  <span>
                                    {isSupported ? 'Desteklendi' : 'Alternatifi Destekle'} (
                                    {comment.supportCount})
                                  </span>
                                </button>
                              )}
                            </>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
