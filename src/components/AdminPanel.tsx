import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  X,
  Palette,
  ShieldCheck,
  FolderOpen,
  Clock,
  ArrowLeft,
  Database,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Tags,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Pencil,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  FileText,
  Search,
  ExternalLink,
  BarChart3,
  Star,
  Mail,
  Send,
  Archive,
} from 'lucide-react';
import {
  AppSettings,
  Proposal,
  ProposalItem,
  ItemComment,
  VerificationTier,
  RejectionEmailResult,
} from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';
import { getSecurityLogs, resetToDefaults } from '../utils/storage';
import { FirestoreConnectionState } from '../firebase';
import { FolderIcon } from './FolderIcon';
import {
  ProposalEditForm,
  ItemEditForm,
  CommentEditForm,
  PollOptionsEditor,
} from './AdminContentEditors';

type AsyncActionResult = Promise<{ ok: boolean; error?: string }>;

interface AdminPanelProps {
  proposals: Proposal[];
  items: ProposalItem[];
  comments: ItemComment[];
  appSettings: AppSettings;
  firestoreState: FirestoreConnectionState;
  onSeedFirestore: () => Promise<void>;
  onSaveAppSettings: (settings: AppSettings) => AsyncActionResult;
  onApproveProposal: (id: string) => void;
  onRejectProposal: (id: string, reason: string) => Promise<RejectionEmailResult>;
  onApproveArchiveRequest: (id: string) => AsyncActionResult;
  onDismissArchiveRequest: (id: string) => AsyncActionResult;
  onUpdateProposal: (updated: Proposal) => AsyncActionResult;
  onDeleteProposal: (id: string) => AsyncActionResult;
  onApproveItem: (id: string) => void;
  onRejectItem: (id: string, reason: string) => Promise<RejectionEmailResult>;
  onCreateAdminItem: (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
    status: ProposalItem['status'];
  }) => AsyncActionResult;
  onUpdateItem: (updated: ProposalItem) => AsyncActionResult;
  onDeleteItem: (id: string) => AsyncActionResult;
  onApproveComment: (id: string) => void;
  onRejectComment: (id: string, reason: string) => Promise<RejectionEmailResult>;
  onUpdateComment: (updated: ItemComment) => AsyncActionResult;
  onDeleteComment: (id: string) => AsyncActionResult;
  onOpenCreateProposal: () => void;
  onOpenThemeModal: () => void;
  onSelectProposal: (proposalId: string) => void;
  onClose: () => void;
}

type AdminSection = 'queue' | 'folders' | 'comments' | 'constants' | 'security' | 'theme';
type StatusFilter = 'all' | 'draft' | 'approved' | 'pending' | 'archived' | 'rejected';

const STATUS_BADGE: Record<
  'draft' | 'approved' | 'pending' | 'archived' | 'rejected',
  { label: string; style: React.CSSProperties }
> = {
  draft: {
    label: 'Taslak',
    style: {
      backgroundColor: 'var(--color-surface-subtle)',
      color: 'var(--color-text-secondary)',
      border: '1px solid var(--color-border-strong)',
    },
  },
  approved: {
    label: 'Yayında',
    style: {
      backgroundColor: 'var(--color-accent-secondary)',
      color: 'var(--color-accent-secondary-text)',
    },
  },
  pending: {
    label: 'Onay Bekliyor',
    style: {
      backgroundColor: 'var(--color-accent)',
      color: 'var(--color-accent-text)',
    },
  },
  archived: {
    label: 'Arşivde (Pasif)',
    style: {
      backgroundColor: 'var(--color-surface-subtle)',
      color: 'var(--color-text-muted)',
      border: '1px solid var(--color-border)',
    },
  },
  rejected: {
    label: 'Reddedildi',
    style: {
      backgroundColor: 'color-mix(in srgb, var(--color-vote-reject) 14%, transparent)',
      color: 'var(--color-vote-reject-text)',
    },
  },
};

export const AdminPanel: React.FC<AdminPanelProps> = ({
  proposals,
  items,
  comments,
  appSettings,
  firestoreState,
  onSeedFirestore,
  onSaveAppSettings,
  onApproveProposal,
  onRejectProposal,
  onApproveArchiveRequest,
  onDismissArchiveRequest,
  onUpdateProposal,
  onDeleteProposal,
  onApproveItem,
  onRejectItem,
  onCreateAdminItem,
  onUpdateItem,
  onDeleteItem,
  onApproveComment,
  onRejectComment,
  onUpdateComment,
  onDeleteComment,
  onOpenCreateProposal,
  onOpenThemeModal,
  onSelectProposal,
  onClose,
}) => {
  const [section, setSection] = useState<AdminSection>('queue');
  const [seeding, setSeeding] = useState(false);

  // Queue inline editing states
  const [editingQueueProposalId, setEditingQueueProposalId] = useState<string | null>(null);
  const [editingQueueItemId, setEditingQueueItemId] = useState<string | null>(null);
  const [editingQueueCommentId, setEditingQueueCommentId] = useState<string | null>(null);

  // Rejection reason composer & post-rejection email notification state
  const [rejectingTarget, setRejectingTarget] = useState<{
    kind: 'proposal' | 'item' | 'comment';
    id: string;
    title: string;
    authorName: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [lastRejectionResult, setLastRejectionResult] = useState<RejectionEmailResult | null>(null);

  const REJECTION_PRESETS = [
    'Topluluk kurallarına ve yayın ilkelerine aykırı içerik.',
    'Yetersiz açıklama veya eksik madde/şık bilgisi.',
    'Platformda zaten mevcut olan bir içeriğin tekrarı.',
    'Konu dışı veya reklam/spam niteliğinde gönderi.',
  ];

  const openRejectBox = (target: {
    kind: 'proposal' | 'item' | 'comment';
    id: string;
    title: string;
    authorName: string;
  }) => {
    if (rejectingTarget?.kind === target.kind && rejectingTarget?.id === target.id) {
      setRejectingTarget(null);
      setRejectReason('');
      return;
    }
    setRejectingTarget(target);
    setRejectReason('');
  };

  const submitRejectWithReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTarget) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5) return;

    setRejectSubmitting(true);
    try {
      let result: RejectionEmailResult;
      if (rejectingTarget.kind === 'proposal') {
        result = await onRejectProposal(rejectingTarget.id, trimmed);
      } else if (rejectingTarget.kind === 'item') {
        result = await onRejectItem(rejectingTarget.id, trimmed);
      } else {
        result = await onRejectComment(rejectingTarget.id, trimmed);
      }
      setLastRejectionResult(result);
      setRejectingTarget(null);
      setRejectReason('');
    } finally {
      setRejectSubmitting(false);
    }
  };

  const renderInlineRejectComposer = (kind: 'proposal' | 'item' | 'comment', id: string) => {
    if (!rejectingTarget || rejectingTarget.kind !== kind || rejectingTarget.id !== id) {
      return null;
    }
    return (
      <form
        onSubmit={submitRejectWithReason}
        className="mt-2 p-3.5 rounded-xl border border-[var(--color-vote-reject)]/35 bg-[var(--color-surface)] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-vote-reject-text)]">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>Red Gerekçesi (Doğrulanmış e-posta varsa yazara iletilir)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setRejectingTarget(null);
              setRejectReason('');
            }}
            className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            Kapat
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REJECTION_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setRejectReason(preset)}
              className={`px-2 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                rejectReason === preset
                  ? 'border-[var(--color-accent-secondary-solid)] bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)] font-semibold'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <textarea
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={2}
          required
          minLength={5}
          maxLength={900}
          placeholder="Reddetme gerekçesini açık ve yapıcı biçimde yazın (en az 5 karakter)…"
          className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
        />

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setRejectingTarget(null);
              setRejectReason('');
            }}
            className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={rejectSubmitting || rejectReason.trim().length < 5}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-white bg-[#B42318] hover:bg-[#912018] disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{rejectSubmitting ? 'İşleniyor…' : 'Reddet ve Gerekçeyi İlet'}</span>
          </button>
        </div>
      </form>
    );
  };

  // Proposals & Polls CMS states
  const [folderSearch, setFolderSearch] = useState('');
  const [folderStatusFilter, setFolderStatusFilter] = useState<StatusFilter>('all');
  const [folderKindFilter, setFolderKindFilter] = useState<'all' | 'proposal' | 'poll'>('all');
  const [savingFeaturedId, setSavingFeaturedId] = useState<string | null>(null);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [expandedItemCommentsId, setExpandedItemCommentsId] = useState<string | null>(null);
  const [editingNestedCommentId, setEditingNestedCommentId] = useState<string | null>(null);

  // Quick-add item inside an expanded folder
  const [addingItemFolderId, setAddingItemFolderId] = useState<string | null>(null);
  const [newItemNumber, setNewItemNumber] = useState<number>(1);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemContent, setNewItemContent] = useState('');
  const [newItemStatus, setNewItemStatus] = useState<ProposalItem['status']>('pending');
  const [addingItemSaving, setAddingItemSaving] = useState(false);
  const [addingItemError, setAddingItemError] = useState<string | null>(null);

  // Global Comments & Alternatives CMS states
  const [commentSearch, setCommentSearch] = useState('');
  const [commentStatusFilter, setCommentStatusFilter] = useState<StatusFilter>('all');
  const [commentTypeFilter, setCommentTypeFilter] = useState<'all' | 'comment' | 'alternative'>('all');
  const [editingGlobalCommentId, setEditingGlobalCommentId] = useState<string | null>(null);

  // Local draft state for Constants & Categories management
  const [draftSettings, setDraftSettings] = useState<AppSettings>(appSettings);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [editingCategoryIndex, setEditingCategoryIndex] = useState<number | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setDraftSettings(appSettings);
  }, [appSettings]);

  const pendingProposals = proposals.filter((p) => p.status === 'pending');
  const archiveRequests = proposals.filter(
    (p) => p.status === 'approved' && p.archiveRequested === true
  );
  const pendingItems = items.filter((i) => i.status === 'pending');
  const pendingComments = comments.filter((c) => c.status === 'pending');
  const totalPending =
    pendingProposals.length +
    archiveRequests.length +
    pendingItems.length +
    pendingComments.length;

  const approvedContents = useMemo(
    () => proposals.filter((p) => p.status === 'approved'),
    [proposals]
  );

  const handleSetFeaturedContent = async (targetId: string) => {
    setSavingFeaturedId(targetId || 'auto');
    try {
      await onSaveAppSettings({
        ...appSettings,
        featuredProposalId: targetId || undefined,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setSavingFeaturedId(null);
    }
  };

  const filteredFolders = useMemo(() => {
    return proposals.filter((p) => {
      if (folderStatusFilter !== 'all' && p.status !== folderStatusFilter) return false;
      const pKind = p.kind === 'poll' ? 'poll' : 'proposal';
      if (folderKindFilter !== 'all' && pKind !== folderKindFilter) return false;
      if (folderSearch.trim()) {
        const q = folderSearch.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [proposals, folderStatusFilter, folderKindFilter, folderSearch]);

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      if (commentStatusFilter !== 'all' && c.status !== commentStatusFilter) return false;
      if (commentTypeFilter !== 'all' && c.type !== commentTypeFilter) return false;
      if (commentSearch.trim()) {
        const q = commentSearch.toLowerCase();
        return (
          c.text.toLowerCase().includes(q) ||
          (c.alternativeDraft || '').toLowerCase().includes(q) ||
          c.authorName.toLowerCase().includes(q) ||
          c.proposalTitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [comments, commentStatusFilter, commentTypeFilter, commentSearch]);

  const securityLogs = getSecurityLogs();

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedFirestore();
    } finally {
      setSeeding(false);
    }
  };

  const openQuickAddItem = (proposalId: string) => {
    const folderItems = items.filter((i) => i.proposalId === proposalId);
    const maxNum = folderItems.reduce((max, it) => Math.max(max, it.itemNumber), 0);
    setAddingItemFolderId(proposalId);
    setNewItemNumber(maxNum + 1);
    setNewItemTitle('');
    setNewItemContent('');
    setNewItemStatus('pending');
    setAddingItemError(null);
  };

  const handleSubmitQuickAddItem = async (proposalId: string) => {
    setAddingItemError(null);
    if (newItemTitle.trim().length < 3) {
      setAddingItemError('Madde başlığı en az 3 karakter olmalıdır.');
      return;
    }
    if (newItemContent.trim().length < 5) {
      setAddingItemError('Madde metni en az 5 karakter olmalıdır.');
      return;
    }
    setAddingItemSaving(true);
    try {
      const res = await onCreateAdminItem({
        proposalId,
        itemNumber: Math.max(1, Math.min(9999, Math.floor(Number(newItemNumber) || 1))),
        title: newItemTitle.trim(),
        content: newItemContent.trim(),
        status: newItemStatus,
      });
      if (res.ok) {
        setAddingItemFolderId(null);
        setNewItemTitle('');
        setNewItemContent('');
      } else {
        setAddingItemError(res.error || 'Madde oluşturulamadı.');
      }
    } finally {
      setAddingItemSaving(false);
    }
  };

  // ---- Category CRUD handlers ----
  const handleAddCategory = () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    if (draftSettings.categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setSettingsFeedback({ type: 'error', text: 'Bu kategori zaten listede mevcut.' });
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      categories: [...prev.categories, trimmed],
    }));
    setNewCategoryInput('');
    setSettingsFeedback(null);
  };

  const handleRemoveCategory = (index: number) => {
    if (draftSettings.categories.length <= 1) {
      setSettingsFeedback({ type: 'error', text: 'En az 1 kategori bulunmalıdır.' });
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      categories: prev.categories.filter((_, idx) => idx !== index),
    }));
    setSettingsFeedback(null);
  };

  const handleMoveCategory = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftSettings.categories.length) return;
    setDraftSettings((prev) => {
      const next = [...prev.categories];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, categories: next };
    });
    setSettingsFeedback(null);
  };

  const handleCommitCategoryRename = (index: number) => {
    const trimmed = editingCategoryValue.trim();
    if (!trimmed) {
      setEditingCategoryIndex(null);
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      categories: prev.categories.map((cat, idx) => (idx === index ? trimmed : cat)),
    }));
    setEditingCategoryIndex(null);
    setEditingCategoryValue('');
    setSettingsFeedback(null);
  };

  // ---- Default Tags CRUD handlers ----
  const handleAddTag = () => {
    const cleaned = newTagInput.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (draftSettings.defaultTags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setNewTagInput('');
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      defaultTags: [...prev.defaultTags, cleaned].slice(0, 20),
    }));
    setNewTagInput('');
    setSettingsFeedback(null);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setDraftSettings((prev) => ({
      ...prev,
      defaultTags: prev.defaultTags.filter((t) => t !== tagToRemove),
    }));
    setSettingsFeedback(null);
  };

  const handleSaveConstants = async () => {
    setSavingSettings(true);
    setSettingsFeedback(null);
    try {
      const res = await onSaveAppSettings({
        ...draftSettings,
        updatedAt: new Date().toISOString(),
      });
      if (res.ok) {
        setSettingsFeedback({
          type: 'success',
          text: 'Tüm sabitler ve kategoriler sistem veritabanına kaydedildi.',
        });
      } else {
        setSettingsFeedback({
          type: 'error',
          text: res.error || 'Sistem kaydı sırasında bir hata oluştu.',
        });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-7 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 sm:pb-5 border-b border-[var(--color-border)]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-accent-text)] cursor-pointer mb-0.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Arşive dön</span>
          </button>
          <h1 className="font-heading font-bold text-xl sm:text-3xl text-[var(--color-text-primary)] leading-tight">
            Yönetim ve Moderasyon Paneli
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
            Tüm öneriler, anketler, maddeler, görüşler, ana sayfa öne çıkan seçimi ve sabitler buradan yönetilir.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenThemeModal}
          className="memleket-btn-institutional w-full sm:w-auto justify-center px-4 h-10 sm:h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Palette className="w-4 h-4" />
          <span>Tema Renklerini Düzenle</span>
        </button>
      </div>

      {/* 2-Pane Editorial Admin Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Sidebar (Horizontal swipeable tab bar on mobile/tablet, vertical rail on lg+) */}
        <aside className="lg:col-span-4 rounded-2xl border border-[var(--color-accent-border)] bg-[var(--color-surface)] overflow-hidden lg:sticky lg:top-20">
          <div
            className="p-2.5 lg:p-3 flex lg:flex-col overflow-x-auto no-scrollbar gap-1.5 lg:gap-1"
            style={{
              background:
                'linear-gradient(180deg, var(--color-accent) 0%, var(--color-surface) 85%)',
            }}
          >
            <button
              type="button"
              onClick={() => setSection('queue')}
              className={`shrink-0 lg:w-full px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-semibold flex items-center gap-2 lg:gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === 'queue'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>Onay Kuyruğu</span>
              <span
                className="ml-1 lg:ml-auto px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums"
                style={{
                  backgroundColor: 'var(--color-accent-secondary)',
                  color: 'var(--color-accent-secondary-text)',
                }}
              >
                {totalPending}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('folders')}
              className={`shrink-0 lg:w-full px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-semibold flex items-center gap-2 lg:gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === 'folders'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60'
              }`}
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span>Öneri ve Anketler</span>
              <span className="ml-1 lg:ml-auto text-xs text-[var(--color-text-muted)] tabular-nums">
                {proposals.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('comments')}
              className={`shrink-0 lg:w-full px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-semibold flex items-center gap-2 lg:gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === 'comments'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>Görüşler &amp; Alternatifler</span>
              <span className="ml-1 lg:ml-auto text-xs text-[var(--color-text-muted)] tabular-nums">
                {comments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('constants')}
              className={`shrink-0 lg:w-full px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-semibold flex items-center gap-2 lg:gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === 'constants'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60'
              }`}
            >
              <Tags className="w-4 h-4 shrink-0" />
              <span>Sabitler &amp; Kategoriler</span>
              <span className="ml-1 lg:ml-auto text-xs text-[var(--color-text-muted)] tabular-nums">
                {appSettings.categories.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('security')}
              className={`shrink-0 lg:w-full px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-semibold flex items-center gap-2 lg:gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === 'security'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Güvenlik &amp; Anti-Spam</span>
              <span className="ml-1 lg:ml-auto text-xs text-[var(--color-text-muted)] tabular-nums">
                {securityLogs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('theme')}
              className={`shrink-0 lg:w-full px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-semibold flex items-center gap-2 lg:gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === 'theme'
                  ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60'
              }`}
            >
              <Palette className="w-4 h-4 shrink-0" />
              <span>Tema &amp; Yapılandırma</span>
            </button>
          </div>

          <div className="p-3 lg:p-4 border-t border-[var(--color-border)] grid grid-cols-2 lg:grid-cols-1 gap-x-4 gap-y-2 text-[11.5px] lg:text-xs">
            <div className="flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
              <span className="truncate">Öneri &amp; Anket</span>
              <strong className="text-[var(--color-text-primary)] tabular-nums shrink-0">
                {proposals.filter((p) => p.status === 'approved').length}/{proposals.length}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
              <span className="truncate">Yayındaki Madde</span>
              <strong className="text-[var(--color-text-primary)] tabular-nums shrink-0">
                {items.filter((i) => i.status === 'approved').length}/{items.length}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
              <span className="truncate">Görüş &amp; Alt.</span>
              <strong className="text-[var(--color-text-primary)] tabular-nums shrink-0">
                {comments.filter((c) => c.status === 'approved').length}/{comments.length}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
              <span className="truncate">Veritabanı</span>
              <strong
                className="inline-flex items-center gap-1 shrink-0"
                style={{
                  color:
                    firestoreState === 'connected'
                      ? 'var(--color-accent-secondary-text)'
                      : 'var(--color-accent-text)',
                }}
              >
                {firestoreState === 'connected'
                  ? 'Bağlı'
                  : firestoreState === 'rules_pending'
                  ? 'Kurallar'
                  : 'Önbellek'}
              </strong>
            </div>
          </div>
        </aside>

        {/* Right Main Content */}
        <section className="lg:col-span-8 memleket-card p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Post-Rejection Email Notification Feedback Banner */}
          {lastRejectionResult && (
            <div
              className="p-3.5 sm:p-4 rounded-xl border flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              style={
                lastRejectionResult.emailVerified
                  ? {
                      backgroundColor: 'var(--color-accent-secondary)',
                      borderColor: 'var(--color-accent-secondary-border)',
                      color: 'var(--color-accent-secondary-text)',
                    }
                  : {
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border-strong)',
                      color: 'var(--color-text-primary)',
                    }
              }
            >
              <div className="space-y-1 text-xs min-w-0">
                <div className="font-bold flex items-center gap-1.5">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>
                    {lastRejectionResult.emailVerified
                      ? `Red gerekçesi ${lastRejectionResult.email} adresine iletildi`
                      : 'İçerik reddedildi (Doğrulanmış e-posta bulunamadı)'}
                  </span>
                </div>
                <p className="opacity-90 leading-relaxed">
                  <strong>{lastRejectionResult.contentTitle}</strong> ({lastRejectionResult.authorName}) ·{' '}
                  {lastRejectionResult.emailVerified
                    ? lastRejectionResult.queuedToMailCollection
                      ? 'Gerekçe otomatik e-posta kuyruğuna kaydedildi. Dilerseniz e-posta uygulamanızdan da anında gönderebilirsiniz.'
                      : 'Otomatik kuyruk erişilemedi; aşağıdaki butonla e-posta uygulamanızdan doğrudan gönderebilirsiniz.'
                    : 'Yazarın kayıtlı ve doğrulanmış e-posta adresi bulunmadığı için e-posta gönderilmedi; red gerekçesi kayda işlendi.'}
                </p>
                <div className="text-[11px] opacity-80 italic truncate">
                  Gerekçe: “{lastRejectionResult.reason}”
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {lastRejectionResult.emailVerified && lastRejectionResult.mailtoUrl && (
                  <a
                    href={lastRejectionResult.mailtoUrl}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)] hover:border-[var(--color-accent-secondary-solid)] transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>E-posta Uygulamasında Aç</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setLastRejectionResult(null)}
                  className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                  aria-label="Bildirimi kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* SECTION 1: MODERATION QUEUE (WITH EDIT-BEFORE-APPROVE) */}
          {section === 'queue' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-heading font-bold text-xl text-[var(--color-text-primary)]">
                  Onay Bekleyen İçerikler ({totalPending})
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Onaylamadan önce herhangi bir klasör, madde veya yorumdaki yazım hatalarını doğrudan düzenleyip tek tıkla yayınlayabilirsiniz.
                </p>
              </div>

              {totalPending === 0 ? (
                <div className="p-10 rounded-xl border border-dashed border-[var(--color-border)] text-center space-y-2">
                  <CheckCircle2
                    className="w-7 h-7 mx-auto"
                    style={{ color: 'var(--color-accent-secondary-solid)' }}
                  />
                  <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Kuyruk temiz
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Şu anda moderasyon bekleyen yeni öneri, madde veya yorum bulunmuyor.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Archive (Deactivation) Requests from Content Authors */}
                  {archiveRequests.map((p) => (
                    <div
                      key={`arch_${p.id}`}
                      className="p-4 rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-accent)]/35 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="px-2 py-0.5 rounded font-bold inline-flex items-center gap-1"
                          style={{
                            backgroundColor: 'var(--color-primary)',
                            color: 'var(--color-primary-text)',
                          }}
                        >
                          <Archive className="w-3 h-3" />
                          <span>Arşive Alma Talebi · {p.kind === 'poll' ? 'Anket' : 'Öneri'}</span>
                        </span>
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {p.authorName}
                        </span>
                        <span className="text-[var(--color-text-muted)]">
                          · {p.category} · {p.totalVotes.toLocaleString('tr-TR')} Oy
                        </span>
                        <span className="ml-auto text-[var(--color-text-muted)]">
                          {p.archiveRequestedAt ? p.archiveRequestedAt.slice(0, 10) : p.createdAt}
                        </span>
                      </div>
                      <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                        {p.title}
                      </h3>
                      {p.archiveRequestReason && (
                        <div className="p-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-[var(--color-text-secondary)] leading-relaxed">
                          <span className="font-bold text-[var(--color-text-primary)]">
                            Yazarın Gerekçesi:{' '}
                          </span>
                          “{p.archiveRequestReason}”
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onApproveArchiveRequest(p.id)}
                          className="memleket-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>Arşive Al (Pasifleştir)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissArchiveRequest(p.id)}
                          className="memleket-btn-outline px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Talebi Reddet (Yayında Kalsın)</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Pending Proposals */}
                  {pendingProposals.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2.5"
                    >
                      {editingQueueProposalId === p.id ? (
                        <ProposalEditForm
                          proposal={p}
                          categories={appSettings.categories}
                          showApproveAction
                          onSave={onUpdateProposal}
                          onDelete={onDeleteProposal}
                          onCancel={() => setEditingQueueProposalId(null)}
                        />
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className="px-2 py-0.5 rounded font-semibold"
                              style={
                                p.kind === 'poll'
                                  ? {
                                      backgroundColor: 'var(--color-accent-secondary)',
                                      color: 'var(--color-accent-secondary-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--color-accent)',
                                      color: 'var(--color-accent-text)',
                                    }
                              }
                            >
                              {p.kind === 'poll' ? 'Yeni Anket' : 'Yeni Öneri Klasörü'}
                            </span>
                            <span className="font-semibold text-[var(--color-text-primary)]">
                              {p.authorName}
                            </span>
                            <span className="text-[var(--color-text-muted)]">· {p.category}</span>
                            <span className="ml-auto text-[var(--color-text-muted)]">
                              {p.createdAt}
                            </span>
                          </div>
                          <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                            {p.title}
                          </h3>
                          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                            {p.summary}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onApproveProposal(p.id)}
                              className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Onayla ve Yayınla</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingQueueProposalId(p.id)}
                              className="memleket-btn-institutional px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Düzenle</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openRejectBox({
                                  kind: 'proposal',
                                  id: p.id,
                                  title: p.title,
                                  authorName: p.authorName,
                                })
                              }
                              className="memleket-btn-outline px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reddet</span>
                            </button>
                          </div>
                          {renderInlineRejectComposer('proposal', p.id)}
                        </>
                      )}
                    </div>
                  ))}

                  {/* Pending Items */}
                  {pendingItems.map((item) => {
                    const parentFolder = proposals.find((pr) => pr.id === item.proposalId);
                    return (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2.5"
                      >
                        {editingQueueItemId === item.id ? (
                          <ItemEditForm
                            item={item}
                            proposals={proposals}
                            showApproveAction
                            onSave={onUpdateItem}
                            onDelete={onDeleteItem}
                            onCancel={() => setEditingQueueItemId(null)}
                          />
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className="px-2 py-0.5 rounded font-semibold"
                                style={{
                                  backgroundColor: 'var(--color-accent)',
                                  color: 'var(--color-accent-text)',
                                }}
                              >
                                Yeni Madde · Madde {item.itemNumber}
                              </span>
                              <span className="font-semibold text-[var(--color-text-primary)]">
                                {item.submittedBy}
                              </span>
                              {parentFolder && (
                                <span className="text-[var(--color-text-muted)] truncate max-w-full sm:max-w-[220px]">
                                  · {parentFolder.title}
                                </span>
                              )}
                              <span className="ml-auto text-[var(--color-text-muted)]">
                                {item.createdAt}
                              </span>
                            </div>
                            <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                              {item.title}
                            </h3>
                            <p className="font-serif-official text-sm text-[var(--color-text-secondary)] leading-relaxed p-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
                              “{item.content}”
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onApproveItem(item.id)}
                                className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Maddeyi Onayla</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingQueueItemId(item.id)}
                                className="memleket-btn-institutional px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Düzenle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openRejectBox({
                                    kind: 'item',
                                    id: item.id,
                                    title: `Madde ${item.itemNumber}: ${item.title}`,
                                    authorName: item.submittedBy,
                                  })
                                }
                                className="memleket-btn-outline px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reddet</span>
                              </button>
                            </div>
                            {renderInlineRejectComposer('item', item.id)}
                          </>
                        )}
                      </div>
                    );
                  })}

                  {/* Pending Comments / Alternatives */}
                  {pendingComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2.5"
                    >
                      {editingQueueCommentId === c.id ? (
                        <CommentEditForm
                          comment={c}
                          showApproveAction
                          onSave={onUpdateComment}
                          onDelete={onDeleteComment}
                          onCancel={() => setEditingQueueCommentId(null)}
                        />
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className="px-2 py-0.5 rounded font-semibold"
                              style={
                                c.type === 'alternative'
                                  ? {
                                      backgroundColor: 'var(--color-accent-secondary)',
                                      color: 'var(--color-accent-secondary-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--color-accent)',
                                      color: 'var(--color-accent-text)',
                                    }
                              }
                            >
                              {c.type === 'alternative'
                                ? `Alternatif Madde Taslağı (S${appSettings.minTierToPropose}${appSettings.minTierToPropose < 4 ? '+' : ''})`
                                : `Görüş / Yorum (S${appSettings.minTierToComment}${appSettings.minTierToComment < 4 ? '+' : ''})`}
                            </span>
                            <span className="font-semibold text-[var(--color-text-primary)]">
                              {c.authorName}
                            </span>
                            <span className="text-[var(--color-text-muted)]">
                              · {c.proposalTitle} · Madde {c.itemNumber}
                            </span>
                            <span className="ml-auto text-[var(--color-text-muted)]">
                              {c.createdAt}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                            {c.text}
                          </p>
                          {c.alternativeDraft && (
                            <div className="p-3 rounded-lg bg-[var(--color-accent-secondary)] border border-[var(--color-accent-secondary-border)] font-serif-official text-sm text-[var(--color-accent-secondary-text)]">
                              “{c.alternativeDraft}”
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onApproveComment(c.id)}
                              className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Onayla</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingQueueCommentId(c.id)}
                              className="memleket-btn-institutional px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Düzenle</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openRejectBox({
                                  kind: 'comment',
                                  id: c.id,
                                  title: `${c.proposalTitle} · Madde ${c.itemNumber}`,
                                  authorName: c.authorName,
                                })
                              }
                              className="memleket-btn-outline px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reddet</span>
                            </button>
                          </div>
                          {renderInlineRejectComposer('comment', c.id)}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: PROPOSALS & POLLS CMS + FEATURED SPOTLIGHT */}
          {section === 'folders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[var(--color-text-primary)]">
                    Öneri ve Anketler
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Öneri maddelerini ve anket şıklarını düzenleyin, ana sayfada öne çıkacak içeriği belirleyin.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenCreateProposal}
                    className="memleket-btn-institutional px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Yeni Öneri / Anket</span>
                  </button>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeed}
                    className="memleket-btn-decision px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>{seeding ? 'Aktarılıyor…' : 'Arşiv + Sabitleri Veritabanına Aktar'}</span>
                  </button>
                </div>
              </div>

              {/* Home Page Featured Spotlight Selector */}
              <div className="p-3.5 sm:p-4 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)]/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Star
                      className="w-4 h-4 shrink-0 fill-current"
                      style={{ color: 'var(--color-accent-secondary-solid)' }}
                    />
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent-secondary-text)]">
                      Ana Sayfa Öne Çıkan (Vitrin) Seçimi
                    </span>
                  </div>
                  {savingFeaturedId !== null && (
                    <span className="text-[11px] font-semibold text-[var(--color-accent-secondary-text)]">
                      Kaydediliyor…
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    value={appSettings.featuredProposalId || ''}
                    onChange={(e) => handleSetFeaturedContent(e.target.value)}
                    disabled={savingFeaturedId !== null}
                    aria-label="Ana sayfada öne çıkacak öneri veya anketi seçin"
                    className="flex-1 h-9 px-3 rounded-lg border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                  >
                    <option value="">Otomatik (En çok oy alan içerik)</option>
                    {approvedContents.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{item.kind === 'poll' ? 'Anket' : 'Öneri'}] {item.title}
                      </option>
                    ))}
                  </select>
                  {appSettings.featuredProposalId && (
                    <button
                      type="button"
                      disabled={savingFeaturedId !== null}
                      onClick={() => handleSetFeaturedContent('')}
                      className="memleket-btn-outline h-9 px-3 text-xs cursor-pointer shrink-0"
                    >
                      Otomatiğe Al
                    </button>
                  )}
                </div>
              </div>

              {firestoreState !== 'connected' && (
                <div className="p-4 rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-accent)] text-[var(--color-accent-text)] text-xs space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Sistem Güvenlik Kuralları Hatırlatması</span>
                  </div>
                  <p className="leading-relaxed opacity-90">
                    Canlı veritabanı okuma/yazma işlemleri için sistem güvenlik kurallarının güncel
                    olduğundan emin olun. İlk kurulumda yukarıdaki butonla başlangıç önerilerini,
                    anketleri ve maddeleri veritabanına aktarabilirsiniz.
                  </p>
                </div>
              )}

              {/* Search, Type & Status Filter */}
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={folderSearch}
                      onChange={(e) => setFolderSearch(e.target.value)}
                      placeholder="Öneri veya anket başlığı, kategori ya da yazar ara…"
                      className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                    />
                  </div>
                  <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border)] w-full sm:w-auto shrink-0">
                    {(
                      [
                        { key: 'all', label: 'Tümü' },
                        { key: 'proposal', label: 'Öneriler' },
                        { key: 'poll', label: 'Anketler' },
                      ] as const
                    ).map((k) => (
                      <button
                        key={k.key}
                        type="button"
                        onClick={() => setFolderKindFilter(k.key)}
                        className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors text-center ${
                          folderKindFilter === k.key
                            ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                            : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:inline-flex sm:self-start items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border)]">
                  {(
                    [
                      { key: 'all', label: 'Tümü' },
                      { key: 'draft', label: 'Taslak' },
                      { key: 'pending', label: 'Bekliyor' },
                      { key: 'approved', label: 'Yayında' },
                      { key: 'archived', label: 'Arşivde' },
                      { key: 'rejected', label: 'Red' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFolderStatusFilter(f.key)}
                      className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors text-center ${
                        folderStatusFilter === f.key
                          ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Proposals & Polls Accordion List */}
              <div className="space-y-3">
                {filteredFolders.length === 0 ? (
                  <div className="p-8 rounded-xl border border-dashed border-[var(--color-border)] text-center text-xs text-[var(--color-text-muted)]">
                    Seçili filtreye uygun öneri veya anket bulunamadı.
                  </div>
                ) : (
                  filteredFolders.map((p) => {
                    const isPoll = p.kind === 'poll';
                    const pollOptionsCount = p.pollOptions?.length || p.itemsCount || 0;
                    const folderItems = isPoll
                      ? []
                      : items
                          .filter((it) => it.proposalId === p.id)
                          .sort((a, b) => a.itemNumber - b.itemNumber);
                    const isEditingFolder = editingFolderId === p.id;
                    const isExpanded = expandedFolderId === p.id;
                    const isFeatured = appSettings.featuredProposalId === p.id;
                    const badge = STATUS_BADGE[p.status];

                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border overflow-hidden ${
                          isFeatured
                            ? 'border-[var(--color-accent-secondary-solid)] bg-[var(--color-accent-secondary)]/15'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40'
                        }`}
                      >
                        <div className="p-3.5 flex flex-col gap-3">
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {isPoll ? (
                                <div
                                  className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor: 'var(--color-accent-secondary)',
                                    borderColor: 'var(--color-accent-secondary-border)',
                                    color: 'var(--color-accent-secondary-text)',
                                  }}
                                >
                                  <BarChart3 className="w-5 h-5" />
                                </div>
                              ) : (
                                <FolderIcon itemsCount={folderItems.length || p.itemsCount} />
                              )}
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                                    style={
                                      isPoll
                                        ? {
                                            backgroundColor: 'var(--color-accent-secondary)',
                                            color: 'var(--color-accent-secondary-text)',
                                          }
                                        : {
                                            backgroundColor: 'var(--color-accent)',
                                            color: 'var(--color-accent-text)',
                                          }
                                    }
                                  >
                                    {isPoll ? 'Anket' : 'Öneri'}
                                  </span>
                                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                                    {p.title}
                                  </span>
                                  <span
                                    className="px-2 py-0.5 rounded text-[10px] font-bold"
                                    style={badge.style}
                                  >
                                    {badge.label}
                                  </span>
                                  {p.status === 'approved' && p.archiveRequested && (
                                    <span
                                      className="px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1"
                                      style={{
                                        backgroundColor: 'var(--color-accent)',
                                        color: 'var(--color-accent-text)',
                                      }}
                                    >
                                      <Archive className="w-2.5 h-2.5" />
                                      Arşiv Talebi Var
                                    </span>
                                  )}
                                  {isFeatured && (
                                    <span
                                      className="px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1"
                                      style={{
                                        backgroundColor: 'var(--color-accent-secondary-solid)',
                                        color: '#FFFFFF',
                                      }}
                                    >
                                      <Star className="w-2.5 h-2.5 fill-current" />
                                      Öne Çıkan
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-[var(--color-text-muted)] tabular-nums">
                                  {p.category} ·{' '}
                                  {isPoll
                                    ? `${pollOptionsCount} Şık`
                                    : `${folderItems.length} Madde`}{' '}
                                  · {p.totalVotes.toLocaleString('tr-TR')} Oy · {p.authorName}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[var(--color-border)]/60">
                              {p.status === 'approved' && (
                                <button
                                  type="button"
                                  disabled={savingFeaturedId !== null}
                                  onClick={() =>
                                    handleSetFeaturedContent(isFeatured ? '' : p.id)
                                  }
                                  title={
                                    isFeatured
                                      ? 'Öne çıkandan kaldır'
                                      : 'Ana sayfada öne çıkar'
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                                    isFeatured
                                      ? 'bg-[var(--color-accent-secondary-solid)] border-[var(--color-accent-secondary-solid)] text-white'
                                      : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-accent-secondary-text)] hover:border-[var(--color-accent-secondary-solid)]'
                                  }`}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${isFeatured ? 'fill-current' : ''}`}
                                  />
                                  <span>{isFeatured ? 'Öne Çıkan' : 'Öne Çıkar'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setEditingFolderId(isEditingFolder ? null : p.id)
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                                  isEditingFolder
                                    ? 'bg-[var(--color-accent-secondary)] border-[var(--color-accent-secondary-border)] text-[var(--color-accent-secondary-text)]'
                                    : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text-primary)] hover:border-[var(--color-accent-secondary-solid)]'
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Düzenle</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedFolderId(isExpanded ? null : p.id)
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                                  isExpanded
                                    ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-primary-text)]'
                                    : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text-primary)] hover:border-[var(--color-accent-secondary-solid)]'
                                }`}
                              >
                                {isPoll ? (
                                  <BarChart3 className="w-3.5 h-3.5" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {isPoll
                                    ? `Şıklar (${pollOptionsCount})`
                                    : `Maddeler (${folderItems.length})`}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {p.status === 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => onApproveArchiveRequest(p.id)}
                                  title="Arşive (pasif duruma) al"
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] transition-colors"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                  <span>Arşive Al</span>
                                </button>
                              )}

                              {p.status === 'archived' && (
                                <button
                                  type="button"
                                  onClick={() => onApproveProposal(p.id)}
                                  title="Tekrar yayına al"
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)] transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Tekrar Yayınla</span>
                                </button>
                              )}

                              {p.status !== 'rejected' && p.status !== 'archived' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openRejectBox({
                                      kind: 'proposal',
                                      id: p.id,
                                      title: p.title,
                                      authorName: p.authorName,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-vote-reject-text)] hover:border-[var(--color-vote-reject)] transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Reddet</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onSelectProposal(p.id);
                                }}
                                title={isPoll ? 'Anketi canlı önizle' : 'Öneriyi canlı önizle'}
                                className="ml-auto p-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {p.rejectionReason && (
                            <div className="p-2.5 rounded-lg border border-[var(--color-vote-reject)]/25 bg-[var(--color-vote-reject)]/5 text-[11.5px] text-[var(--color-vote-reject-text)]">
                              <span className="font-semibold">Red Gerekçesi:</span> {p.rejectionReason}
                            </div>
                          )}

                          {renderInlineRejectComposer('proposal', p.id)}

                          {/* Inline Full Proposal / Poll Editor */}
                          {isEditingFolder && (
                            <ProposalEditForm
                              proposal={p}
                              categories={appSettings.categories}
                              onSave={onUpdateProposal}
                              onDelete={onDeleteProposal}
                              onCancel={() => setEditingFolderId(null)}
                            />
                          )}
                        </div>

                        {/* Expanded Poll Options Panel */}
                        {isExpanded && isPoll && (
                          <div className="px-3 sm:px-4 pb-4 pt-3 border-t border-[var(--color-border)] bg-[var(--color-surface)]/70">
                            <PollOptionsEditor proposal={p} onSave={onUpdateProposal} />
                          </div>
                        )}

                        {/* Expanded Items & Nested Comments Panel (for Proposals) */}
                        {isExpanded && !isPoll && (
                          <div className="px-3 sm:px-4 pb-4 pt-3 border-t border-[var(--color-border)] bg-[var(--color-surface)]/70 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                                Öneri Maddeleri ({folderItems.length})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  addingItemFolderId === p.id
                                    ? setAddingItemFolderId(null)
                                    : openQuickAddItem(p.id)
                                }
                                className="memleket-btn-decision px-3 py-1.5 sm:py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Bu Öneriye Madde Ekle</span>
                              </button>
                            </div>

                            {/* Quick-Add Item Form */}
                            {addingItemFolderId === p.id && (
                              <div className="p-3 sm:p-3.5 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-[var(--color-accent-secondary-text)]">
                                    Yeni Madde Ekle
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setAddingItemFolderId(null)}
                                    className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                {addingItemError && (
                                  <div className="text-xs text-[var(--color-vote-reject-text)]">
                                    {addingItemError}
                                  </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                                  <input
                                    type="number"
                                    min={1}
                                    max={9999}
                                    value={newItemNumber}
                                    onChange={(e) => setNewItemNumber(Number(e.target.value))}
                                    placeholder="No"
                                    className="sm:col-span-2 h-10 sm:h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-mono"
                                  />
                                  <input
                                    type="text"
                                    value={newItemTitle}
                                    onChange={(e) => setNewItemTitle(e.target.value)}
                                    placeholder="Madde başlığı"
                                    className="sm:col-span-7 h-10 sm:h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs"
                                  />
                                  <select
                                    value={newItemStatus}
                                    onChange={(e) =>
                                      setNewItemStatus(e.target.value as ProposalItem['status'])
                                    }
                                    className="sm:col-span-3 h-10 sm:h-8 px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs cursor-pointer"
                                  >
                                    <option value="pending">Onay Kuyruğuna Al</option>
                                    <option value="draft">Taslak Olarak Kaydet</option>
                                  </select>
                                </div>
                                <textarea
                                  rows={3}
                                  value={newItemContent}
                                  onChange={(e) => setNewItemContent(e.target.value)}
                                  placeholder="Resmi madde metnini yazın…"
                                  className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] font-serif-official text-sm"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={addingItemSaving}
                                    onClick={() => handleSubmitQuickAddItem(p.id)}
                                    className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    <span>{addingItemSaving ? 'Ekleniyor…' : 'Maddeyi Kaydet'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAddingItemFolderId(null)}
                                    className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
                                  >
                                    Vazgeç
                                  </button>
                                </div>
                              </div>
                            )}

                            {folderItems.length === 0 ? (
                              <div className="p-5 rounded-lg border border-dashed border-[var(--color-border)] text-center text-xs text-[var(--color-text-muted)]">
                                Bu klasörde henüz madde bulunmuyor.
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {folderItems.map((item) => {
                                  const itemComments = comments.filter((c) => c.itemId === item.id);
                                  const isEditingItem = editingItemId === item.id;
                                  const isCommentsOpen = expandedItemCommentsId === item.id;
                                  const itemBadge = STATUS_BADGE[item.status];
                                  const totalItemVotes =
                                    item.votes.accept + item.votes.reject + item.votes.abstain;

                                  return (
                                    <div
                                      key={item.id}
                                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 space-y-2.5"
                                    >
                                      {isEditingItem ? (
                                        <ItemEditForm
                                          item={item}
                                          proposals={proposals}
                                          onSave={onUpdateItem}
                                          onDelete={onDeleteItem}
                                          onCancel={() => setEditingItemId(null)}
                                        />
                                      ) : (
                                        <>
                                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                                            <div className="min-w-0 space-y-1">
                                              <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]">
                                                  Madde {item.itemNumber}
                                                </span>
                                                <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                                                  {item.title}
                                                </span>
                                                <span
                                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                                                  style={itemBadge.style}
                                                >
                                                  {itemBadge.label}
                                                </span>
                                              </div>
                                              <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2 leading-relaxed">
                                                {item.content}
                                              </p>
                                              <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                                                {totalItemVotes.toLocaleString('tr-TR')} oy ·{' '}
                                                {itemComments.length} görüş/alternatif · {item.submittedBy}
                                              </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() => setEditingItemId(item.id)}
                                                className="px-2.5 py-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-accent-secondary-solid)] inline-flex items-center gap-1 cursor-pointer"
                                              >
                                                <Pencil className="w-3 h-3" />
                                                <span>Düzenle</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedItemCommentsId(
                                                    isCommentsOpen ? null : item.id
                                                  )
                                                }
                                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                                  isCommentsOpen
                                                    ? 'bg-[var(--color-accent-secondary)] border-[var(--color-accent-secondary-border)] text-[var(--color-accent-secondary-text)]'
                                                    : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                                                }`}
                                              >
                                                <MessageSquare className="w-3 h-3" />
                                                <span>Katkılar ({itemComments.length})</span>
                                              </button>
                                            </div>
                                          </div>

                                          {/* Nested Comments / Alternatives inside Item */}
                                          {isCommentsOpen && (
                                            <div className="pt-2.5 border-t border-[var(--color-border)] space-y-2">
                                              {itemComments.length === 0 ? (
                                                <div className="text-[11px] text-[var(--color-text-muted)] py-2">
                                                  Bu maddeye ait görüş veya alternatif taslak henüz yok.
                                                </div>
                                              ) : (
                                                itemComments.map((c) => {
                                                  const cBadge = STATUS_BADGE[c.status];
                                                  return (
                                                    <div
                                                      key={c.id}
                                                      className="p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2"
                                                    >
                                                      {editingNestedCommentId === c.id ? (
                                                        <CommentEditForm
                                                          comment={c}
                                                          showApproveAction={c.status === 'pending'}
                                                          onSave={onUpdateComment}
                                                          onDelete={onDeleteComment}
                                                          onCancel={() =>
                                                            setEditingNestedCommentId(null)
                                                          }
                                                        />
                                                      ) : (
                                                        <>
                                                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                                            <span className="font-semibold text-[var(--color-text-primary)]">
                                                              {c.authorName}
                                                            </span>
                                                            <span className="text-[var(--color-text-muted)]">
                                                              ·{' '}
                                                              {c.type === 'alternative'
                                                                ? 'Alternatif Taslak'
                                                                : 'Görüş'}
                                                            </span>
                                                            <span
                                                              className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                                                              style={cBadge.style}
                                                            >
                                                              {cBadge.label}
                                                            </span>
                                                            <button
                                                              type="button"
                                                              onClick={() =>
                                                                setEditingNestedCommentId(c.id)
                                                              }
                                                              className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent-secondary-text)] hover:underline cursor-pointer"
                                                            >
                                                              <Pencil className="w-3 h-3" />
                                                              <span>Düzenle</span>
                                                            </button>
                                                          </div>
                                                          <p className="text-xs text-[var(--color-text-secondary)]">
                                                            {c.text}
                                                          </p>
                                                          {c.alternativeDraft && (
                                                            <div className="p-2 rounded bg-[var(--color-accent-secondary)]/50 font-serif-official text-xs text-[var(--color-accent-secondary-text)]">
                                                              “{c.alternativeDraft}”
                                                            </div>
                                                          )}
                                                        </>
                                                      )}
                                                    </div>
                                                  );
                                                })
                                              )}
                                            </div>
                                          )}
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SECTION 2B: ALL COMMENTS & ALTERNATIVES MANAGER */}
          {section === 'comments' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading font-bold text-xl text-[var(--color-text-primary)]">
                  Tüm Görüşler &amp; Alternatif Taslaklar ({filteredComments.length})
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Yayında, beklemede veya reddedilmiş tüm yorum ve alternatif metinleri buradan arayıp düzenleyebilirsiniz.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={commentSearch}
                    onChange={(e) => setCommentSearch(e.target.value)}
                    placeholder="Metin, alternatif taslak, yazar veya klasör ara…"
                    className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                  />
                </div>
                <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                  <select
                    value={commentTypeFilter}
                    onChange={(e) =>
                      setCommentTypeFilter(e.target.value as 'all' | 'comment' | 'alternative')
                    }
                    className="w-full sm:w-auto h-10 sm:h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <option value="all">Tüm Türler</option>
                    <option value="comment">Yalnızca Görüşler</option>
                    <option value="alternative">Yalnızca Alternatifler</option>
                  </select>
                  <select
                    value={commentStatusFilter}
                    onChange={(e) => setCommentStatusFilter(e.target.value as StatusFilter)}
                    className="w-full sm:w-auto h-10 sm:h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <option value="all">Tüm Durumlar</option>
                    <option value="approved">Yayında</option>
                    <option value="pending">Onay Bekliyor</option>
                    <option value="rejected">Reddedildi</option>
                  </select>
                </div>
              </div>

              {filteredComments.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-[var(--color-border)] text-center text-xs text-[var(--color-text-muted)]">
                  Filtreye uygun görüş veya alternatif bulunamadı.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredComments.map((c) => {
                    const cBadge = STATUS_BADGE[c.status];
                    return (
                      <div
                        key={c.id}
                        className="p-3.5 sm:p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40 space-y-2.5"
                      >
                        {editingGlobalCommentId === c.id ? (
                          <CommentEditForm
                            comment={c}
                            showApproveAction={c.status === 'pending'}
                            onSave={onUpdateComment}
                            onDelete={onDeleteComment}
                            onCancel={() => setEditingGlobalCommentId(null)}
                          />
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className="px-2 py-0.5 rounded text-[10px] font-bold"
                                style={cBadge.style}
                              >
                                {cBadge.label}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded font-semibold text-[11px]"
                                style={
                                  c.type === 'alternative'
                                    ? {
                                        backgroundColor: 'var(--color-accent-secondary)',
                                        color: 'var(--color-accent-secondary-text)',
                                      }
                                    : {
                                        backgroundColor: 'var(--color-accent)',
                                        color: 'var(--color-accent-text)',
                                      }
                                }
                              >
                                {c.type === 'alternative' ? 'Alternatif Taslak' : 'Görüş'}
                              </span>
                              <span className="font-semibold text-[var(--color-text-primary)]">
                                {c.authorName}
                              </span>
                              <span className="text-[var(--color-text-muted)] truncate max-w-full sm:max-w-[260px]">
                                · {c.proposalTitle} · Madde {c.itemNumber}
                              </span>
                              <span className="ml-auto text-[11px] text-[var(--color-text-muted)]">
                                {c.createdAt}
                              </span>
                            </div>

                            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                              {c.text}
                            </p>

                            {c.alternativeDraft && (
                              <div className="p-3 rounded-lg bg-[var(--color-accent-secondary)] border border-[var(--color-accent-secondary-border)] font-serif-official text-sm text-[var(--color-accent-secondary-text)]">
                                “{c.alternativeDraft}”
                              </div>
                            )}

                            {c.rejectionReason && (
                              <div className="p-2.5 rounded-lg border border-[var(--color-vote-reject)]/25 bg-[var(--color-vote-reject)]/5 text-[11.5px] text-[var(--color-vote-reject-text)]">
                                <span className="font-semibold">Red Gerekçesi:</span> {c.rejectionReason}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingGlobalCommentId(c.id)}
                                className="memleket-btn-institutional px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Düzenle</span>
                              </button>
                              {c.status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => onApproveComment(c.id)}
                                  className="memleket-btn-decision px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Onayla</span>
                                </button>
                              )}
                              {c.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openRejectBox({
                                      kind: 'comment',
                                      id: c.id,
                                      title: `${c.proposalTitle} · Madde ${c.itemNumber}`,
                                      authorName: c.authorName,
                                    })
                                  }
                                  className="memleket-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Reddet</span>
                                </button>
                              )}
                            </div>
                            {renderInlineRejectComposer('comment', c.id)}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: DB-BACKED CONSTANTS & CATEGORIES MANAGEMENT */}
          {section === 'constants' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[var(--color-text-primary)]">
                    Platform Sabitleri &amp; Kategoriler
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Tüm ayarlar tek bir sistem kaydında saklanır — açılışta yalnızca tek okuma ile yüklenir.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftSettings(DEFAULT_APP_SETTINGS);
                      setSettingsFeedback(null);
                    }}
                    className="memleket-btn-outline px-3 h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Varsayılanlar</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={handleSaveConstants}
                    className="memleket-btn-decision px-4 h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingSettings ? 'Kaydediliyor…' : 'Sisteme Kaydet'}</span>
                  </button>
                </div>
              </div>

              {settingsFeedback && (
                <div
                  className="p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 border"
                  style={
                    settingsFeedback.type === 'success'
                      ? {
                          backgroundColor: 'var(--color-accent-secondary)',
                          borderColor: 'var(--color-accent-secondary-border)',
                          color: 'var(--color-accent-secondary-text)',
                        }
                      : {
                          backgroundColor: 'color-mix(in srgb, var(--color-vote-reject) 12%, transparent)',
                          borderColor: 'color-mix(in srgb, var(--color-vote-reject) 32%, transparent)',
                          color: 'var(--color-vote-reject-text)',
                        }
                  }
                >
                  {settingsFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{settingsFeedback.text}</span>
                </div>
              )}

              {/* 1. Categories Management */}
              <div className="p-3.5 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <h3 className="font-heading font-semibold text-sm text-[var(--color-text-primary)]">
                    Öneri Kategorileri ({draftSettings.categories.length})
                  </h3>
                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    Ana ekran filtreleri ve yeni öneri formunda kullanılır
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Yeni kategori adı (Örn: Tarım & Gıda)"
                    className="flex-1 min-w-0 h-10 sm:h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="memleket-btn-primary h-10 sm:h-9 px-3.5 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ekle</span>
                  </button>
                </div>

                <ul className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
                  {draftSettings.categories.map((cat, idx) => (
                    <li
                      key={`${cat}-${idx}`}
                      className="px-3 sm:px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      {editingCategoryIndex === idx ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={editingCategoryValue}
                            onChange={(e) => setEditingCategoryValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitCategoryRename(idx);
                              } else if (e.key === 'Escape') {
                                setEditingCategoryIndex(null);
                              }
                            }}
                            autoFocus
                            className="flex-1 min-w-0 h-9 sm:h-8 px-2.5 rounded-lg border border-[var(--color-accent-secondary-solid)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleCommitCategoryRename(idx)}
                            className="memleket-btn-decision h-9 sm:h-8 px-2.5 text-[11px] cursor-pointer shrink-0"
                          >
                            Tamam
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-mono text-[var(--color-text-muted)] w-5 tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-medium text-[var(--color-text-primary)] truncate">
                            {cat}
                          </span>
                        </div>
                      )}

                      {editingCategoryIndex !== idx && (
                        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveCategory(idx, -1)}
                            disabled={idx === 0}
                            title="Yukarı taşı"
                            className="p-2 sm:p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveCategory(idx, 1)}
                            disabled={idx === draftSettings.categories.length - 1}
                            title="Aşağı taşı"
                            className="p-2 sm:p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategoryIndex(idx);
                              setEditingCategoryValue(cat);
                            }}
                            title="Yeniden adlandır"
                            className="p-2 sm:p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCategory(idx)}
                            title="Kategoriyi sil"
                            className="p-2 sm:p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-vote-reject-text)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              {/* 2. Default Tags Management */}
              <div className="p-3.5 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40 space-y-3">
                <h3 className="font-heading font-semibold text-sm text-[var(--color-text-primary)]">
                  Varsayılan Konu Etiketleri
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Yeni etiket ekle (Örn: Liyakat)"
                    className="flex-1 min-w-0 h-10 sm:h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="memleket-btn-outline h-10 sm:h-9 px-3.5 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ekle</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draftSettings.defaultTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-[var(--color-text-primary)]"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="text-[var(--color-text-muted)] hover:text-[var(--color-vote-reject-text)] cursor-pointer"
                        aria-label={`${tag} etiketini sil`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* 3. Participation & Anti-Spam Constants */}
              <div className="p-4 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40 space-y-4">
                <h3 className="font-heading font-semibold text-sm text-[var(--color-text-primary)]">
                  Katılım ve Anti-Spam Kuralları
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Seviye 2 Cihaz/IP Hesap Kotası
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draftSettings.tier2MaxAccountsPerDevice}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          tier2MaxAccountsPerDevice: Math.max(
                            1,
                            Math.min(10, Number(e.target.value) || 3)
                          ),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Yorum İçin En Düşük Seviye
                    </label>
                    <select
                      value={draftSettings.minTierToComment}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          minTierToComment: Number(e.target.value) as VerificationTier,
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <option value={2}>Seviye 2 (E-posta)</option>
                      <option value={3}>Seviye 3 (Telefon + E-posta)</option>
                      <option value={4}>Seviye 4 (TCKN SHA-256)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Yeni Öneri / Anket / Alternatif Seviyesi
                    </label>
                    <select
                      value={draftSettings.minTierToPropose}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          minTierToPropose: Number(e.target.value) as VerificationTier,
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <option value={2}>Seviye 2 (E-posta Onaylı Üye)</option>
                      <option value={3}>Seviye 3 (Telefon + E-posta)</option>
                      <option value={4}>Seviye 4 (TCKN SHA-256)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Günlük Oy Değiştirme Limiti (Madde Başına)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draftSettings.maxVoteChangesPerDay}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          maxVoteChangesPerDay: Math.max(
                            1,
                            Math.min(10, Number(e.target.value) || 1)
                          ),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Günlük Yorum / Taslak Düzenleme Limiti
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draftSettings.maxCommentEditsPerDay}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          maxCommentEditsPerDay: Math.max(
                            1,
                            Math.min(10, Number(e.target.value) || 1)
                          ),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Aksiyonlar Arası Bekleme (Saniye)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={draftSettings.actionCooldownSeconds}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          actionCooldownSeconds: Math.max(
                            0,
                            Math.min(300, Number(e.target.value) || 0)
                          ),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Günlük Toplam Görüş / Taslak Kotası
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draftSettings.maxDailyCommentsPerUser}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          maxDailyCommentsPerUser: Math.max(
                            1,
                            Math.min(50, Number(e.target.value) || 5)
                          ),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                      Günlük Yeni Klasör / Madde Kotası
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={draftSettings.maxDailyProposalsPerUser}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          maxDailyProposalsPerUser: Math.max(
                            1,
                            Math.min(20, Number(e.target.value) || 2)
                          ),
                        }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2.5 text-xs text-[var(--color-text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.requireAdminModeration}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          requireAdminModeration: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[var(--color-accent-secondary-solid)]"
                    />
                    <span>
                      Metinsel eklemeler ve kullanıcı düzenlemeleri yayınlanmadan önce yönetici onayından geçsin
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs text-[var(--color-text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.blockUrlsInComments}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          blockUrlsInComments: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[var(--color-accent-secondary-solid)]"
                    />
                    <span>
                      Görüş ve alternatif metinlerde harici web bağlantısı (URL / reklam spamı) paylaşımını engelle
                    </span>
                  </label>
                </div>
              </div>

              {/* 4. Platform Copy Constants */}
              <div className="p-4 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/40 space-y-3.5">
                <h3 className="font-heading font-semibold text-sm text-[var(--color-text-primary)]">
                  Platform Metin Sabitleri
                </h3>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    Üst Etiket / Alt Başlık
                  </label>
                  <input
                    type="text"
                    value={draftSettings.platformSubtitle}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        platformSubtitle: e.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    Ana Sayfa Tanıtım Metni
                  </label>
                  <textarea
                    rows={3}
                    value={draftSettings.heroDescription}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        heroDescription: e.target.value,
                      }))
                    }
                    className="w-full p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: SECURITY & ANTI-SPAM AUDIT LOG (LOCAL ONLY, ZERO FIRESTORE COST) */}
          {section === 'security' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading font-bold text-xl text-[var(--color-text-primary)]">
                  Güvenlik, Kademeli Doğrulama ve Anti-Spam Özeti
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Aşağıdaki işlem kayıtları yalnızca tarayıcı önbelleğinde tutulur (ek sunucu maliyeti oluşturmaz). Yöneticiler tüm günlük sınır ve spam kısıtlarından muaftır.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  <div className="text-[var(--color-text-muted)]">Seviye 1 &amp; 2 IP+MAC Kuralı</div>
                  <div className="font-semibold text-[var(--color-text-primary)] mt-1">
                    Misafir 1/1 · E-posta maks. {appSettings.tier2MaxAccountsPerDevice}/{appSettings.tier2MaxAccountsPerDevice}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  <div className="text-[var(--color-text-muted)]">Seviye 3 (Telefon)</div>
                  <div className="font-semibold text-[var(--color-text-primary)] mt-1">
                    Ortak IP+MAC Kısıtı Kalkar
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  <div className="text-[var(--color-text-muted)]">Seviye 4 (TCKN Koruması)</div>
                  <div className="font-semibold text-[var(--color-text-primary)] mt-1">
                    Yalnızca SHA-256 Özet (0 Ham Veri)
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  <div className="text-[var(--color-text-muted)]">Oy &amp; Düzenleme Sınırı</div>
                  <div className="font-semibold text-[var(--color-text-primary)] mt-1">
                    Oy: {appSettings.maxVoteChangesPerDay}/gün · Düzenleme: {appSettings.maxCommentEditsPerDay}/gün
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  <div className="text-[var(--color-text-muted)]">Madde Başına Tekillik</div>
                  <div className="font-semibold text-[var(--color-text-primary)] mt-1">
                    Maks. 1 Görüş + 1 Alternatif Taslak
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  <div className="text-[var(--color-text-muted)]">Flood &amp; Reklam Kalkanı</div>
                  <div className="font-semibold text-[var(--color-text-primary)] mt-1">
                    {appSettings.actionCooldownSeconds}sn bekleme · Günlük {appSettings.maxDailyCommentsPerUser} katkı · {appSettings.blockUrlsInComments ? 'URL Engelli' : 'URL Serbest'}
                  </div>
                </div>
              </div>

              <ul className="space-y-3">
                {securityLogs.map((log) => (
                  <li
                    key={log.id}
                    className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className="px-1.5 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor:
                            log.tier >= 3
                              ? 'var(--color-accent-secondary)'
                              : 'var(--color-accent)',
                          color:
                            log.tier >= 3
                              ? 'var(--color-accent-secondary-text)'
                              : 'var(--color-accent-text)',
                        }}
                      >
                        S{log.tier}
                      </span>
                      <strong className="text-[var(--color-text-primary)]">{log.action}</strong>
                      <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                        {log.ipMasked} · {log.deviceFingerprint}
                      </span>
                      <span className="ml-auto text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        {log.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)]">{log.details}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* SECTION 5: THEME & SYSTEM CONFIG */}
          {section === 'theme' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading font-bold text-xl text-[var(--color-text-primary)]">
                  Tema ve Sistem Yapılandırması
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Tüm uygulama renklerini merkezi <code>src/themeConfig.ts</code> üzerinden anlık özelleştirin.
                </p>
              </div>

              <div className="p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Canlı Renk Paleti Editörü
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Karar Yeşili, Kurum Laciverti, klasör katmanları, zemin ve oylama çubuğu renklerini düzenleyin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenThemeModal}
                  className="memleket-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Tema Editörünü Aç</span>
                </button>
              </div>

              <div className="p-5 rounded-xl border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Yerel Önbelleği Sıfırla
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Tarayıcıda önbelleklenen deneme verilerini başlangıç durumuna döndürür.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetToDefaults}
                  className="memleket-btn-outline px-4 py-2 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Varsayılanlara Dön</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
