import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudUpload,
  ExternalLink,
  FileEdit,
  FileText,
  FolderOpen,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AppSettings,
  CitizenProfile,
  ContentKind,
  ItemComment,
  ModerationStatus,
  Proposal,
  ProposalItem,
} from '../types';
import { FolderIcon } from './FolderIcon';
import { PollOptionsEditor } from './AdminContentEditors';

type AsyncActionResult = Promise<{ ok: boolean; error?: string }>;

interface UserPanelProps {
  citizen: CitizenProfile;
  proposals: Proposal[];
  items: ProposalItem[];
  comments: ItemComment[];
  appSettings: AppSettings;
  unsyncedProposalIds?: string[];
  onBackHome: () => void;
  onOpenAdminPanel?: () => void;
  onOpenCreateContent: (initialKind?: ContentKind) => void;
  onSelectProposal: (proposalId: string) => void;
  onUpdateOwnProposal: (updated: Proposal) => AsyncActionResult;
  onSubmitProposalForApproval: (proposalId: string) => AsyncActionResult;
  onWithdrawProposalToDraft: (proposalId: string) => AsyncActionResult;
  onRequestArchiveProposal: (proposalId: string, reason: string) => AsyncActionResult;
  onCancelArchiveRequest: (proposalId: string) => AsyncActionResult;
  onRetrySyncProposal?: (proposalId: string) => AsyncActionResult;
  onDeleteOwnProposal: (proposalId: string) => AsyncActionResult;
  onAddOwnDraftItem: (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
  }) => AsyncActionResult;
  onUpdateOwnItem: (updated: ProposalItem) => AsyncActionResult;
  onDeleteOwnItem: (itemId: string) => AsyncActionResult;
}

const USER_STATUS_BADGE: Record<
  ModerationStatus,
  { label: string; style: React.CSSProperties }
> = {
  draft: {
    label: 'Taslak',
    style: {
      backgroundColor: 'var(--color-surface-subtle)',
      color: 'var(--color-text-primary)',
      border: '1px solid var(--color-border-strong)',
    },
  },
  pending: {
    label: 'Onay Bekliyor',
    style: {
      backgroundColor: 'var(--color-accent)',
      color: 'var(--color-accent-text)',
    },
  },
  approved: {
    label: 'Yayında',
    style: {
      backgroundColor: 'var(--color-accent-secondary)',
      color: 'var(--color-accent-secondary-text)',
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

const ARCHIVE_REASON_PRESETS = [
  'Anket / öneri süresi tamamlandı, oylamanın kapanmasını istiyorum.',
  'Gündem veya yasal durum değiştiği için geçerliliğini yitirdi.',
  'İçerikte kapsamlı değişiklik gerektiği için pasife alınmasını talep ediyorum.',
];

export const UserPanel: React.FC<UserPanelProps> = ({
  citizen,
  proposals,
  items,
  comments,
  appSettings,
  unsyncedProposalIds = [],
  onBackHome,
  onOpenAdminPanel,
  onOpenCreateContent,
  onSelectProposal,
  onUpdateOwnProposal,
  onSubmitProposalForApproval,
  onWithdrawProposalToDraft,
  onRequestArchiveProposal,
  onCancelArchiveRequest,
  onRetrySyncProposal,
  onDeleteOwnProposal,
  onAddOwnDraftItem,
  onUpdateOwnItem,
  onDeleteOwnItem,
}) => {
  const [activeTab, setActiveTab] = useState<'contents' | 'contributions'>('contents');
  const [statusFilter, setStatusFilter] = useState<'all' | ModerationStatus>('all');
  const [kindFilter, setKindFilter] = useState<'all' | ContentKind>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline edit state for user's own draft/rejected proposals & polls
  const [editingProposalId, setEditingProposalId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTagsText, setEditTagsText] = useState('');
  const [savingProposalId, setSavingProposalId] = useState<string | null>(null);
  const [actionProposalId, setActionProposalId] = useState<string | null>(null);
  const [confirmDeleteProposalId, setConfirmDeleteProposalId] = useState<string | null>(null);

  // Archive request composer for user's own live ('approved') proposals & polls
  const [archivingProposalId, setArchivingProposalId] = useState<string | null>(null);
  const [archiveReasonInput, setArchiveReasonInput] = useState('');

  // Expanded articles/options drawer
  const [expandedProposalId, setExpandedProposalId] = useState<string | null>(null);

  // Inline draft article editing & adding
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemNumber, setEditItemNumber] = useState<number>(1);
  const [editItemTitle, setEditItemTitle] = useState('');
  const [editItemContent, setEditItemContent] = useState('');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  const [addingItemForProposalId, setAddingItemForProposalId] = useState<string | null>(null);
  const [newItemNumber, setNewItemNumber] = useState<number>(1);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemContent, setNewItemContent] = useState('');
  const [addingItemSaving, setAddingItemSaving] = useState(false);

  const myUid = citizen.uid;

  const myProposals = useMemo(() => {
    if (!myUid) return [];
    return proposals.filter((p) => p.authorUid === myUid);
  }, [proposals, myUid]);

  const myProposalIds = useMemo(() => new Set(myProposals.map((p) => p.id)), [myProposals]);

  // Items submitted by user on OTHER proposals (their own proposals' items are managed inside the proposal card)
  const myExternalItems = useMemo(() => {
    if (!myUid) return [];
    return items.filter((it) => it.submitterUid === myUid && !myProposalIds.has(it.proposalId));
  }, [items, myUid, myProposalIds]);

  const myComments = useMemo(() => {
    if (!myUid) return [];
    return comments.filter((c) => c.authorUid === myUid);
  }, [comments, myUid]);

  const counts = useMemo(() => {
    return {
      draft: myProposals.filter((p) => p.status === 'draft').length,
      pending: myProposals.filter((p) => p.status === 'pending').length,
      approved: myProposals.filter((p) => p.status === 'approved').length,
      archived: myProposals.filter((p) => p.status === 'archived').length,
      rejected: myProposals.filter((p) => p.status === 'rejected').length,
    };
  }, [myProposals]);

  const filteredMyProposals = useMemo(() => {
    return myProposals.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      const pKind: ContentKind = p.kind === 'poll' ? 'poll' : 'proposal';
      if (kindFilter !== 'all' && pKind !== kindFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [myProposals, statusFilter, kindFilter, searchQuery]);

  const startEditProposal = (p: Proposal) => {
    setEditingProposalId(p.id);
    setEditTitle(p.title);
    setEditCategory(p.category);
    setEditSummary(p.summary);
    setEditDescription(p.description || '');
    setEditTagsText((p.tags || []).join(', '));
  };

  const handleSaveProposalEdit = async (e: React.FormEvent, p: Proposal) => {
    e.preventDefault();
    if (editTitle.trim().length < 4 || editSummary.trim().length < 4) return;
    setSavingProposalId(p.id);
    try {
      const tags = editTagsText
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean)
        .slice(0, 8);
      const res = await onUpdateOwnProposal({
        ...p,
        title: editTitle.trim(),
        category: editCategory || p.category,
        summary: editSummary.trim(),
        description: editDescription.trim() || editSummary.trim(),
        tags: tags.length > 0 ? tags : p.tags,
      });
      if (res.ok) {
        setEditingProposalId(null);
      }
    } finally {
      setSavingProposalId(null);
    }
  };

  const handleSubmitForApprovalClick = async (proposalId: string) => {
    setActionProposalId(proposalId);
    try {
      await onSubmitProposalForApproval(proposalId);
      setEditingProposalId(null);
    } finally {
      setActionProposalId(null);
    }
  };

  const handleWithdrawClick = async (proposalId: string) => {
    setActionProposalId(proposalId);
    try {
      await onWithdrawProposalToDraft(proposalId);
    } finally {
      setActionProposalId(null);
    }
  };

  const handleDeleteClick = async (proposalId: string) => {
    setActionProposalId(proposalId);
    try {
      await onDeleteOwnProposal(proposalId);
      setConfirmDeleteProposalId(null);
    } finally {
      setActionProposalId(null);
    }
  };

  const handleSubmitArchiveRequest = async (e: React.FormEvent, proposalId: string) => {
    e.preventDefault();
    const cleanReason = archiveReasonInput.trim();
    if (cleanReason.length < 5) return;
    setActionProposalId(proposalId);
    try {
      const res = await onRequestArchiveProposal(proposalId, cleanReason);
      if (res.ok) {
        setArchivingProposalId(null);
        setArchiveReasonInput('');
      }
    } finally {
      setActionProposalId(null);
    }
  };

  const handleCancelArchiveRequestClick = async (proposalId: string) => {
    setActionProposalId(proposalId);
    try {
      await onCancelArchiveRequest(proposalId);
    } finally {
      setActionProposalId(null);
    }
  };

  const handleRetrySyncClick = async (proposalId: string) => {
    if (!onRetrySyncProposal) return;
    setActionProposalId(proposalId);
    try {
      await onRetrySyncProposal(proposalId);
    } finally {
      setActionProposalId(null);
    }
  };

  const startEditItem = (item: ProposalItem) => {
    setEditingItemId(item.id);
    setEditItemNumber(item.itemNumber);
    setEditItemTitle(item.title);
    setEditItemContent(item.content);
  };

  const handleSaveItemEdit = async (e: React.FormEvent, item: ProposalItem) => {
    e.preventDefault();
    if (editItemTitle.trim().length < 3 || editItemContent.trim().length < 5) return;
    setSavingItemId(item.id);
    try {
      const res = await onUpdateOwnItem({
        ...item,
        itemNumber: Math.max(1, editItemNumber),
        title: editItemTitle.trim(),
        content: editItemContent.trim(),
      });
      if (res.ok) {
        setEditingItemId(null);
      }
    } finally {
      setSavingItemId(null);
    }
  };

  const handleAddDraftItemSubmit = async (e: React.FormEvent, proposalId: string) => {
    e.preventDefault();
    if (newItemTitle.trim().length < 3 || newItemContent.trim().length < 10) return;
    setAddingItemSaving(true);
    try {
      const res = await onAddOwnDraftItem({
        proposalId,
        itemNumber: Math.max(1, newItemNumber),
        title: newItemTitle.trim(),
        content: newItemContent.trim(),
      });
      if (res.ok) {
        setAddingItemForProposalId(null);
        setNewItemTitle('');
        setNewItemContent('');
      }
    } finally {
      setAddingItemSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-7 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-accent-text)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ana Sayfa</span>
            </button>
            <span>/</span>
            <span className="font-semibold text-[var(--color-text-primary)]">Panelim</span>
          </div>
          <h1 className="font-heading font-bold text-2xl sm:text-3xl text-[var(--color-text-primary)]">
            Panelim · Gönderilerim ve Taslaklarım
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
            Oluşturduğunuz anket ve öneriler önce taslak olarak kaydedilir. Hazır olduğunda onaya gönderin; yönetici onayının ardından yayına alınır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenCreateContent('poll')}
            className="memleket-btn-decision h-9 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Anket Ekle</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCreateContent('proposal')}
            className="memleket-btn-primary h-9 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Öneri Ekle</span>
          </button>
          {citizen.isAdmin === true && onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="memleket-btn-outline h-9 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Yönetim Paneli</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip (Interactive Status Filters) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
        {(
          [
            {
              key: 'draft',
              label: 'Taslak',
              count: counts.draft,
              icon: <FileEdit className="w-4 h-4" />,
              hint: 'Henüz onaya gönderilmedi',
            },
            {
              key: 'pending',
              label: 'Onay Bekliyor',
              count: counts.pending,
              icon: <Clock className="w-4 h-4" />,
              hint: 'Yönetici incelemesinde',
            },
            {
              key: 'approved',
              label: 'Yayında',
              count: counts.approved,
              icon: <CheckCircle2 className="w-4 h-4" />,
              hint: 'Kamuoyu oylamasına açık',
            },
            {
              key: 'archived',
              label: 'Arşivde',
              count: counts.archived,
              icon: <Archive className="w-4 h-4" />,
              hint: 'Pasif duruma alındı',
            },
            {
              key: 'rejected',
              label: 'Reddedildi',
              count: counts.rejected,
              icon: <XCircle className="w-4 h-4" />,
              hint: 'Düzenleyip gönderilebilir',
            },
          ] as const
        ).map((card) => {
          const isActive = activeTab === 'contents' && statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setActiveTab('contents');
                setStatusFilter(isActive ? 'all' : card.key);
              }}
              className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                isActive
                  ? 'border-[var(--color-accent-secondary-solid)] bg-[var(--color-accent-secondary)]/30 shadow-xs'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between text-[var(--color-text-muted)]">
                <span className="text-[11px] font-bold uppercase tracking-wider">{card.label}</span>
                {card.icon}
              </div>
              <div className="font-heading font-bold text-2xl text-[var(--color-text-primary)] tabular-nums">
                {card.count}
              </div>
              <div className="text-[11px] text-[var(--color-text-muted)] truncate">{card.hint}</div>
            </button>
          );
        })}
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
        <div className="inline-flex items-center p-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <button
            type="button"
            onClick={() => setActiveTab('contents')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'contents'
                ? 'bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)]'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Önerilerim ve Anketlerim ({myProposals.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('contributions')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'contributions'
                ? 'bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)]'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Maddelerim &amp; Katkılarım ({myExternalItems.length + myComments.length})</span>
          </button>
        </div>

        {activeTab === 'contents' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Gönderilerimde ara…"
                className="h-8 pl-8 pr-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
              />
            </div>

            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | ContentKind)}
              aria-label="Türe göre filtrele"
              className="h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text-primary)] cursor-pointer"
            >
              <option value="all">Tüm Türler</option>
              <option value="proposal">Öneriler</option>
              <option value="poll">Anketler</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ModerationStatus)}
              aria-label="Duruma göre filtrele"
              className="h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text-primary)] cursor-pointer"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="draft">Taslak</option>
              <option value="pending">Onay Bekliyor</option>
              <option value="approved">Yayında</option>
              <option value="archived">Arşivde (Pasif)</option>
              <option value="rejected">Reddedildi</option>
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: MY PROPOSALS & POLLS */}
      {activeTab === 'contents' && (
        <div className="space-y-3.5">
          {filteredMyProposals.length === 0 ? (
            <div className="memleket-card p-8 sm:p-12 text-center space-y-3">
              <FolderOpen className="w-8 h-8 mx-auto text-[var(--color-text-muted)]" />
              <div className="space-y-1">
                <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                  {myProposals.length === 0
                    ? 'Henüz oluşturduğunuz bir öneri veya anket yok'
                    : 'Seçili filtreye uygun gönderi bulunamadı'}
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto">
                  {myProposals.length === 0
                    ? 'İlk taslağınızı oluşturun, maddeleri veya şıkları dilediğiniz gibi düzenleyip yönetici onayına gönderin.'
                    : 'Farklı bir durum filtresi seçebilir veya arama metnini temizleyebilirsiniz.'}
                </p>
              </div>
              {myProposals.length === 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenCreateContent('poll')}
                    className="memleket-btn-decision px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>İlk Anketini Oluştur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCreateContent('proposal')}
                    className="memleket-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>İlk Önerini Oluştur</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            filteredMyProposals.map((p) => {
              const isPoll = p.kind === 'poll';
              const badge = USER_STATUS_BADGE[p.status];
              const canEdit = p.status === 'draft' || p.status === 'rejected';
              const childItems = items
                .filter((i) => i.proposalId === p.id)
                .sort((a, b) => a.itemNumber - b.itemNumber);
              const pollOptionsCount = p.pollOptions?.length || p.itemsCount || 0;
              const isEditing = editingProposalId === p.id;
              const isExpanded = expandedProposalId === p.id;
              const isBusy = actionProposalId === p.id;

              return (
                <div
                  key={p.id}
                  className="memleket-card p-4 sm:p-5 space-y-3.5"
                >
                  {/* Card Top Row */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="pt-0.5 shrink-0">
                        {isPoll ? (
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center border"
                            style={{
                              backgroundColor: 'var(--color-accent-secondary)',
                              borderColor: 'var(--color-accent-secondary-border)',
                              color: 'var(--color-accent-secondary-text)',
                            }}
                          >
                            <BarChart3 className="w-4 h-4" />
                          </div>
                        ) : (
                          <FolderIcon itemsCount={childItems.length || p.itemsCount} size="sm" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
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
                          <span
                            className="px-2 py-0.5 rounded text-[10.5px] font-bold"
                            style={badge.style}
                          >
                            {badge.label}
                          </span>
                          {p.status === 'approved' && p.archiveRequested && (
                            <span
                              className="px-2 py-0.5 rounded text-[10.5px] font-bold inline-flex items-center gap-1"
                              style={{
                                backgroundColor: 'var(--color-accent)',
                                color: 'var(--color-accent-text)',
                              }}
                            >
                              <Archive className="w-3 h-3" />
                              Arşiv Talebi Bekliyor
                            </span>
                          )}
                          <span className="text-[11px] text-[var(--color-text-muted)]">
                            {p.category} · {p.createdAt}
                          </span>
                        </div>

                        <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)] leading-snug">
                          {p.title}
                        </h3>
                        <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                          {p.summary}
                        </p>

                        <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                          {isPoll
                            ? `${pollOptionsCount} Şık`
                            : `${childItems.length} Madde`}
                          {(p.status === 'approved' || p.status === 'archived') && (
                            <> · {p.totalVotes.toLocaleString('tr-TR')} Oy</>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {unsyncedProposalIds.includes(p.id) && onRetrySyncProposal && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRetrySyncClick(p.id)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-[var(--color-accent-border)] bg-[var(--color-accent)] text-[var(--color-accent-text)] cursor-pointer disabled:opacity-50"
                        >
                          <CloudUpload className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Aktarılıyor…' : 'Veritabanına Kaydet'}</span>
                        </button>
                      )}

                      {canEdit && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSubmitForApprovalClick(p.id)}
                            className="memleket-btn-decision px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {isBusy
                                ? 'Gönderiliyor…'
                                : p.status === 'rejected'
                                ? 'Tekrar Onaya Gönder'
                                : 'Onaya Gönder'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingProposalId(null) : startEditProposal(p)
                            }
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:border-[var(--color-accent-secondary-solid)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Düzenle</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedProposalId(isExpanded ? null : p.id)
                            }
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:border-[var(--color-accent-secondary-solid)] cursor-pointer"
                          >
                            {isPoll ? (
                              <BarChart3 className="w-3.5 h-3.5" />
                            ) : (
                              <FileText className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isPoll
                                ? `Şıklar (${pollOptionsCount})`
                                : `Maddeler (${childItems.length})`}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {confirmDeleteProposalId === p.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteClick(p.id)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#B42318] text-white cursor-pointer"
                              >
                                Silmeyi Onayla
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProposalId(null)}
                                className="px-2 py-1.5 rounded-lg text-xs border border-[var(--color-border)] cursor-pointer"
                              >
                                İptal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProposalId(p.id)}
                              title="Taslağı sil"
                              className="p-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-vote-reject-text)] hover:border-[var(--color-vote-reject)]/50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}

                      {p.status === 'pending' && (
                        <>
                          <span className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--color-accent)]/60 text-[var(--color-accent-text)] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>Yönetici onayında</span>
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleWithdrawClick(p.id)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Taslağa Çek</span>
                          </button>
                        </>
                      )}

                      {p.status === 'approved' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectProposal(p.id)}
                            className="memleket-btn-institutional px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Canlı Görüntüle</span>
                          </button>

                          {p.archiveRequested ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCancelArchiveRequestClick(p.id)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'İptal Ediliyor…' : 'Arşiv Talebini İptal Et'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (archivingProposalId === p.id) {
                                  setArchivingProposalId(null);
                                  setArchiveReasonInput('');
                                } else {
                                  setArchivingProposalId(p.id);
                                  setArchiveReasonInput('');
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>Arşive Almayı Talep Et</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Pending Archive Request Notice */}
                  {p.status === 'approved' && p.archiveRequested && (
                    <div
                      className="p-3 rounded-xl border text-xs space-y-0.5"
                      style={{
                        backgroundColor: 'var(--color-accent)',
                        borderColor: 'var(--color-accent-border)',
                        color: 'var(--color-accent-text)',
                      }}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <Archive className="w-3.5 h-3.5 shrink-0" />
                        <span>Arşive (Pasif Duruma) Alma Talebi Yönetici Onayında</span>
                      </div>
                      {p.archiveRequestReason && (
                        <p className="opacity-90 leading-relaxed">
                          Gerekçeniz: “{p.archiveRequestReason}”
                        </p>
                      )}
                    </div>
                  )}

                  {/* Inline Archive Request Composer (Approved only) */}
                  {p.status === 'approved' && !p.archiveRequested && archivingProposalId === p.id && (
                    <form
                      onSubmit={(e) => handleSubmitArchiveRequest(e, p.id)}
                      className="p-3.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)]/70 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-text-primary)]">
                          <Archive className="w-3.5 h-3.5" />
                          <span>Yayından Kaldırma / Arşive Alma Talebi</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setArchivingProposalId(null);
                            setArchiveReasonInput('');
                          }}
                          className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                        >
                          Kapat
                        </button>
                      </div>
                      <p className="text-[11.5px] text-[var(--color-text-secondary)] leading-relaxed">
                        Talebiniz yönetici onayına iletilecektir. Onaylandığında gönderi silinmez, <strong>Arşivde (Pasif)</strong> durumuna alınır ve yeni oylamaya kapanır.
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ARCHIVE_REASON_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setArchiveReasonInput(preset)}
                            className={`px-2 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                              archiveReasonInput === preset
                                ? 'border-[var(--color-accent-secondary-solid)] bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)] font-semibold'
                                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        required
                        minLength={5}
                        maxLength={900}
                        value={archiveReasonInput}
                        onChange={(e) => setArchiveReasonInput(e.target.value)}
                        placeholder="Arşive alınma gerekçenizi kısaca yazın (en az 5 karakter)…"
                        className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setArchivingProposalId(null);
                            setArchiveReasonInput('');
                          }}
                          className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="submit"
                          disabled={isBusy || archiveReasonInput.trim().length < 5}
                          className="memleket-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Gönderiliyor…' : 'Arşiv Talebini Gönder'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Archived (Passive) Notice */}
                  {p.status === 'archived' && (
                    <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/70 text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
                      <Archive className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-muted)]" />
                      <span>
                        Bu gönderi yönetici onayıyla arşive (pasif duruma) alınmıştır; artık ana listede görünmez ve yeni oylamaya kapalıdır.
                      </span>
                    </div>
                  )}

                  {/* Rejection Reason Callout */}
                  {p.status === 'rejected' && p.rejectionReason && (
                    <div className="p-3 rounded-xl border border-[var(--color-vote-reject)]/35 bg-[var(--color-vote-reject)]/6 text-xs text-[var(--color-vote-reject-text)] space-y-0.5">
                      <div className="font-bold">Yönetici Red Gerekçesi</div>
                      <p className="leading-relaxed">{p.rejectionReason}</p>
                    </div>
                  )}

                  {/* Inline Edit Form (Draft / Rejected only — never allows status override to approved) */}
                  {canEdit && isEditing && (
                    <form
                      onSubmit={(e) => handleSaveProposalEdit(e, p)}
                      className="p-4 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)]/60 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2 space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                            Başlık *
                          </label>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            required
                            minLength={4}
                            maxLength={220}
                            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                            Kategori
                          </label>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] cursor-pointer"
                          >
                            {(appSettings.categories.includes(editCategory)
                              ? appSettings.categories
                              : [editCategory, ...appSettings.categories]
                            ).map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                          Kısa Özet *
                        </label>
                        <textarea
                          rows={2}
                          value={editSummary}
                          onChange={(e) => setEditSummary(e.target.value)}
                          required
                          minLength={4}
                          maxLength={600}
                          className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                          Detaylı Açıklama
                        </label>
                        <textarea
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
                          Etiketler (virgülle ayırın)
                        </label>
                        <input
                          type="text"
                          value={editTagsText}
                          onChange={(e) => setEditTagsText(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingProposalId(null)}
                          className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="submit"
                          disabled={savingProposalId === p.id}
                          className="memleket-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingProposalId === p.id ? 'Kaydediliyor…' : 'Taslağı Güncelle'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Expandable Articles or Poll Options Editor (Draft / Rejected) */}
                  {canEdit && isExpanded && (
                    <div className="pt-2 border-t border-[var(--color-border)] space-y-3">
                      {isPoll ? (
                        <PollOptionsEditor
                          proposal={p}
                          onSave={onUpdateOwnProposal}
                        />
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--color-text-primary)]">
                              Taslak Maddeleri ({childItems.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingItemForProposalId(
                                  addingItemForProposalId === p.id ? null : p.id
                                );
                                setNewItemNumber(childItems.length + 1);
                                setNewItemTitle('');
                                setNewItemContent('');
                              }}
                              className="memleket-btn-decision px-2.5 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Madde Ekle</span>
                            </button>
                          </div>

                          {addingItemForProposalId === p.id && (
                            <form
                              onSubmit={(e) => handleAddDraftItemSubmit(e, p.id)}
                              className="p-3 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)]/20 space-y-2.5"
                            >
                              <div className="grid grid-cols-4 gap-2">
                                <input
                                  type="number"
                                  min={1}
                                  value={newItemNumber}
                                  onChange={(e) => setNewItemNumber(Number(e.target.value) || 1)}
                                  className="col-span-1 h-8 px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-center font-mono"
                                  required
                                />
                                <input
                                  type="text"
                                  value={newItemTitle}
                                  onChange={(e) => setNewItemTitle(e.target.value)}
                                  placeholder="Madde başlığı *"
                                  className="col-span-3 h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs"
                                  required
                                  minLength={3}
                                />
                              </div>
                              <textarea
                                rows={2}
                                value={newItemContent}
                                onChange={(e) => setNewItemContent(e.target.value)}
                                placeholder="Madde metnini yazın (en az 10 karakter) *"
                                className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] font-serif-official text-xs"
                                required
                                minLength={10}
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setAddingItemForProposalId(null)}
                                  className="memleket-btn-outline px-2.5 py-1 text-[11px] cursor-pointer"
                                >
                                  İptal
                                </button>
                                <button
                                  type="submit"
                                  disabled={addingItemSaving}
                                  className="memleket-btn-primary px-3 py-1 text-[11px] cursor-pointer"
                                >
                                  {addingItemSaving ? 'Ekleniyor…' : 'Maddeyi Kaydet'}
                                </button>
                              </div>
                            </form>
                          )}

                          {childItems.length === 0 ? (
                            <div className="p-4 rounded-xl border border-dashed border-[var(--color-border)] text-center text-xs text-[var(--color-text-muted)]">
                              Bu öneride henüz madde yok. Onaya göndermeden önce en az 1 madde ekleyin.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {childItems.map((item) => (
                                <div
                                  key={item.id}
                                  className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2"
                                >
                                  {editingItemId === item.id ? (
                                    <form
                                      onSubmit={(e) => handleSaveItemEdit(e, item)}
                                      className="space-y-2"
                                    >
                                      <div className="grid grid-cols-4 gap-2">
                                        <input
                                          type="number"
                                          min={1}
                                          value={editItemNumber}
                                          onChange={(e) =>
                                            setEditItemNumber(Number(e.target.value) || 1)
                                          }
                                          className="col-span-1 h-8 px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-center font-mono"
                                          required
                                        />
                                        <input
                                          type="text"
                                          value={editItemTitle}
                                          onChange={(e) => setEditItemTitle(e.target.value)}
                                          className="col-span-3 h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs"
                                          required
                                          minLength={3}
                                        />
                                      </div>
                                      <textarea
                                        rows={2}
                                        value={editItemContent}
                                        onChange={(e) => setEditItemContent(e.target.value)}
                                        className="w-full p-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] font-serif-official text-xs"
                                        required
                                        minLength={5}
                                      />
                                      <div className="flex justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingItemId(null)}
                                          className="memleket-btn-outline px-2.5 py-1 text-[11px] cursor-pointer"
                                        >
                                          İptal
                                        </button>
                                        <button
                                          type="submit"
                                          disabled={savingItemId === item.id}
                                          className="memleket-btn-primary px-3 py-1 text-[11px] cursor-pointer"
                                        >
                                          {savingItemId === item.id ? 'Kaydediliyor…' : 'Kaydet'}
                                        </button>
                                      </div>
                                    </form>
                                  ) : (
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="space-y-1 min-w-0">
                                        <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                                          <span className="font-mono text-[var(--color-accent-secondary-text)] mr-1.5">
                                            MADDE {String(item.itemNumber).padStart(2, '0')}
                                          </span>
                                          {item.title}
                                        </div>
                                        <p className="font-serif-official text-xs text-[var(--color-text-secondary)] leading-relaxed">
                                          {item.content}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => startEditItem(item)}
                                          className="p-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                                          title="Maddeyi düzenle"
                                        >
                                          <Pencil className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onDeleteOwnItem(item.id)}
                                          className="p-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-vote-reject-text)] cursor-pointer"
                                          title="Maddeyi sil"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: MY EXTERNAL ITEMS & COMMENTS/ALTERNATIVES */}
      {activeTab === 'contributions' && (
        <div className="space-y-4">
          {myExternalItems.length === 0 && myComments.length === 0 ? (
            <div className="memleket-card p-8 sm:p-12 text-center space-y-2">
              <MessageSquare className="w-8 h-8 mx-auto text-[var(--color-text-muted)]" />
              <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                Henüz madde teklifi veya yorum katkınız yok
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto">
                Yayındaki öneri dosyalarına yeni madde, görüş veya alternatif taslak eklediğinizde durumlarını ve onay sonuçlarını buradan takip edebilirsiniz.
              </p>
            </div>
          ) : (
            <>
              {myExternalItems.map((item) => {
                const badge = USER_STATUS_BADGE[item.status];
                const parent = proposals.find((p) => p.id === item.proposalId);
                return (
                  <div key={item.id} className="memleket-card p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-bold"
                        style={badge.style}
                      >
                        {badge.label}
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        Madde Teklifi · Madde {item.itemNumber}
                      </span>
                      {parent && (
                        <span className="text-[var(--color-text-muted)] truncate">
                          · {parent.title}
                        </span>
                      )}
                      <span className="ml-auto text-[11px] text-[var(--color-text-muted)]">
                        {item.createdAt}
                      </span>
                    </div>
                    <div className="font-heading font-semibold text-sm text-[var(--color-text-primary)]">
                      {item.title}
                    </div>
                    <p className="font-serif-official text-xs text-[var(--color-text-secondary)] leading-relaxed">
                      “{item.content}”
                    </p>
                    {item.status === 'rejected' && item.rejectionReason && (
                      <div className="p-2.5 rounded-lg border border-[var(--color-vote-reject)]/30 bg-[var(--color-vote-reject)]/6 text-xs text-[var(--color-vote-reject-text)]">
                        <span className="font-bold">Red Gerekçesi:</span> {item.rejectionReason}
                      </div>
                    )}
                  </div>
                );
              })}

              {myComments.map((c) => {
                const badge = USER_STATUS_BADGE[c.status];
                return (
                  <div key={c.id} className="memleket-card p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-bold"
                        style={badge.style}
                      >
                        {badge.label}
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {c.type === 'alternative' ? 'Alternatif Madde Taslağı' : 'Görüş / Yorum'}
                      </span>
                      <span className="text-[var(--color-text-muted)] truncate">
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
                      <div className="p-2.5 rounded-lg bg-[var(--color-accent-secondary)]/50 border border-[var(--color-accent-secondary-border)] font-serif-official text-xs text-[var(--color-accent-secondary-text)]">
                        “{c.alternativeDraft}”
                      </div>
                    )}
                    {c.status === 'rejected' && c.rejectionReason && (
                      <div className="p-2.5 rounded-lg border border-[var(--color-vote-reject)]/30 bg-[var(--color-vote-reject)]/6 text-xs text-[var(--color-vote-reject-text)]">
                        <span className="font-bold">Red Gerekçesi:</span> {c.rejectionReason}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
};
