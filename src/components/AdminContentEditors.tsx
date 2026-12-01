import React, { useState, useMemo } from 'react';
import {
  Check,
  Save,
  Trash2,
  X,
  AlertTriangle,
  Plus,
  ArrowUp,
  ArrowDown,
  Search,
} from 'lucide-react';
import { ItemComment, PollOption, Proposal, ProposalItem } from '../types';
import { PartyLogo } from './PartyLogo';

type SaveResult = Promise<{ ok: boolean; error?: string }>;

// =====================================================================
// 1. PROPOSAL (FOLDER) FULL INLINE EDITOR
// =====================================================================
interface ProposalEditFormProps {
  proposal: Proposal;
  categories: string[];
  showApproveAction?: boolean;
  onSave: (updated: Proposal) => SaveResult;
  onDelete?: (id: string) => SaveResult;
  onCancel: () => void;
}

export const ProposalEditForm: React.FC<ProposalEditFormProps> = ({
  proposal,
  categories,
  showApproveAction = false,
  onSave,
  onDelete,
  onCancel,
}) => {
  const [title, setTitle] = useState(proposal.title);
  const [category, setCategory] = useState(proposal.category);
  const [summary, setSummary] = useState(proposal.summary);
  const [description, setDescription] = useState(proposal.description || '');
  const [tagsText, setTagsText] = useState((proposal.tags || []).join(', '));
  const [authorName, setAuthorName] = useState(proposal.authorName);
  const [createdAt, setCreatedAt] = useState(proposal.createdAt);
  const [status, setStatus] = useState<Proposal['status']>(proposal.status);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPoll = proposal.kind === 'poll';

  const categoryOptions = categories.includes(category)
    ? categories
    : [category, ...categories];

  const buildUpdatedProposal = (overrideStatus?: Proposal['status']): Proposal | null => {
    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanAuthor = authorName.trim();
    if (cleanTitle.length < 4) {
      setError(`${isPoll ? 'Anket' : 'Öneri'} başlığı en az 4 karakter olmalıdır.`);
      return null;
    }
    if (cleanSummary.length < 4) {
      setError('Kısa özet en az 4 karakter olmalıdır.');
      return null;
    }
    if (cleanAuthor.length < 2) {
      setError('Sahip / kurum adı en az 2 karakter olmalıdır.');
      return null;
    }
    const tags = tagsText
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 10);

    const slug = cleanTitle
      .toLowerCase()
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return {
      ...proposal,
      title: cleanTitle,
      slug: slug || proposal.slug,
      category: category.trim() || proposal.category,
      summary: cleanSummary,
      description: description.trim(),
      tags,
      authorName: cleanAuthor,
      createdAt: createdAt.trim() || proposal.createdAt,
      status: overrideStatus ?? status,
    };
  };

  const handleSubmit = async (overrideStatus?: Proposal['status']) => {
    setError(null);
    const updated = buildUpdatedProposal(overrideStatus);
    if (!updated) return;
    setSaving(true);
    try {
      const res = await onSave(updated);
      if (res.ok) {
        onCancel();
      } else {
        setError(res.error || 'Klasör güncellenirken bir hata oluştu.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setSaving(true);
    setError(null);
    try {
      const res = await onDelete(proposal.id);
      if (res.ok) {
        onCancel();
      } else {
        setError(res.error || 'Klasör silinemedi.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-3 sm:p-4 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] space-y-3.5">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent-secondary-text)]">
          {isPoll ? 'Anket Bilgilerini Düzenle' : 'Öneri Bilgilerini Düzenle'}
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          aria-label="Düzenlemeyi kapat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg text-xs flex items-center gap-1.5 bg-[var(--color-vote-reject)]/10 text-[var(--color-vote-reject-text)] border border-[var(--color-vote-reject)]/25">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
          {isPoll ? 'Anket Başlığı / Sorusu' : 'Öneri Başlığı'}
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={220}
          className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Kategori
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Yayın Durumu
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as Proposal['status'])}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
          >
            <option value="approved">Yayında (Onaylı)</option>
            <option value="draft">Taslak</option>
            <option value="pending">Onay Bekliyor</option>
            <option value="archived">Arşivde (Pasif)</option>
            <option value="rejected">Reddedildi</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Tarih
          </label>
          <input
            type="text"
            value={createdAt}
            onChange={(e) => setCreatedAt(e.target.value)}
            placeholder="YYYY-AA-GG"
            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-mono text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
          Kısa Özet
        </label>
        <textarea
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          maxLength={600}
          className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
        />
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
          Detaylı Açıklama / Dosya Gerekçesi
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Etiketler (virgülle ayırın)
          </label>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="Anayasa, Hukuk, Reform"
            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Öneri Sahibi / Kurum Adı
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            maxLength={120}
            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
        <div className="flex flex-wrap items-center gap-2">
          {showApproveAction && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit('approved')}
              className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Kaydediliyor…' : 'Kaydet ve Onayla'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit()}
            className={`${
              showApproveAction ? 'memleket-btn-primary' : 'memleket-btn-decision'
            } px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Kaydediliyor…' : 'Değişiklikleri Kaydet'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
          >
            Vazgeç
          </button>
        </div>

        {onDelete && (
          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--color-vote-reject-text)] hover:bg-[var(--color-vote-reject)]/10 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isPoll ? 'Anketi Sil' : 'Öneriyi Sil'}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--color-vote-reject-text)] font-semibold">
                  {isPoll ? 'Şıklarıyla silinsin mi?' : 'Maddeleriyle silinsin mi?'}
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="px-2.5 py-1.5 sm:py-1 rounded-md bg-[var(--color-vote-reject)] text-white font-semibold cursor-pointer"
                >
                  Evet, Sil
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 sm:py-1 rounded-md border border-[var(--color-border)] text-[var(--color-text-secondary)] cursor-pointer"
                >
                  İptal
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// =====================================================================
// 2. PROPOSAL ITEM (MADDE) FULL INLINE EDITOR
// =====================================================================
interface ItemEditFormProps {
  item: ProposalItem;
  proposals: Proposal[];
  showApproveAction?: boolean;
  onSave: (updated: ProposalItem) => SaveResult;
  onDelete?: (id: string) => SaveResult;
  onCancel: () => void;
}

export const ItemEditForm: React.FC<ItemEditFormProps> = ({
  item,
  proposals,
  showApproveAction = false,
  onSave,
  onDelete,
  onCancel,
}) => {
  const [proposalId, setProposalId] = useState(item.proposalId);
  const [itemNumber, setItemNumber] = useState(item.itemNumber);
  const [title, setTitle] = useState(item.title);
  const [content, setContent] = useState(item.content);
  const [submittedBy, setSubmittedBy] = useState(item.submittedBy);
  const [status, setStatus] = useState<ProposalItem['status']>(item.status);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (overrideStatus?: ProposalItem['status']) => {
    setError(null);
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (cleanTitle.length < 3) {
      setError('Madde başlığı en az 3 karakter olmalıdır.');
      return;
    }
    if (cleanContent.length < 5) {
      setError('Madde metni en az 5 karakter olmalıdır.');
      return;
    }
    const parsedNum = Math.max(1, Math.min(9999, Math.floor(Number(itemNumber) || 1)));

    const updated: ProposalItem = {
      ...item,
      proposalId,
      itemNumber: parsedNum,
      title: cleanTitle,
      content: cleanContent,
      submittedBy: submittedBy.trim() || item.submittedBy,
      status: overrideStatus ?? status,
    };

    setSaving(true);
    try {
      const res = await onSave(updated);
      if (res.ok) {
        onCancel();
      } else {
        setError(res.error || 'Madde güncellenemedi.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setSaving(true);
    setError(null);
    try {
      const res = await onDelete(item.id);
      if (res.ok) {
        onCancel();
      } else {
        setError(res.error || 'Madde silinemedi.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-3 sm:p-4 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent-secondary-text)]">
          Madde {item.itemNumber} · İçerik Düzenle
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          aria-label="Madde düzenlemeyi kapat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg text-xs flex items-center gap-1.5 bg-[var(--color-vote-reject)]/10 text-[var(--color-vote-reject-text)] border border-[var(--color-vote-reject)]/25">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-2 space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Madde No
          </label>
          <input
            type="number"
            min={1}
            max={9999}
            value={itemNumber}
            onChange={(e) => setItemNumber(Number(e.target.value))}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-mono text-[var(--color-text-primary)]"
          />
        </div>

        <div className="sm:col-span-6 space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Madde Başlığı
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={220}
            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
          />
        </div>

        <div className="sm:col-span-4 space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Durum
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ProposalItem['status'])}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
          >
            <option value="approved">Yayında (Onaylı)</option>
            <option value="draft">Taslak</option>
            <option value="pending">Onay Bekliyor</option>
            <option value="archived">Arşivde (Pasif)</option>
            <option value="rejected">Reddedildi</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Bağlı Klasör
          </label>
          <select
            value={proposalId}
            onChange={(e) => setProposalId(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
          >
            {proposals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Öneren / Kaynak
          </label>
          <input
            type="text"
            value={submittedBy}
            onChange={(e) => setSubmittedBy(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
          Resmi Madde Metni
        </label>
        <textarea
          rows={4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={4000}
          className="w-full p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] font-serif-official text-sm text-[var(--color-text-primary)] leading-relaxed focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
        <div className="flex flex-wrap items-center gap-2">
          {showApproveAction && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit('approved')}
              className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Kaydediliyor…' : 'Kaydet ve Onayla'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit()}
            className={`${
              showApproveAction ? 'memleket-btn-primary' : 'memleket-btn-decision'
            } px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Kaydediliyor…' : 'Kaydet'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
          >
            Vazgeç
          </button>
        </div>

        {onDelete && (
          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--color-vote-reject-text)] hover:bg-[var(--color-vote-reject)]/10 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Maddeyi Sil</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--color-vote-reject-text)] font-semibold">
                  Silinsin mi?
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="px-2.5 py-1.5 sm:py-1 rounded-md bg-[var(--color-vote-reject)] text-white font-semibold cursor-pointer"
                >
                  Evet, Sil
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 sm:py-1 rounded-md border border-[var(--color-border)] text-[var(--color-text-secondary)] cursor-pointer"
                >
                  İptal
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// =====================================================================
// 3. COMMENT / ALTERNATIVE DRAFT FULL INLINE EDITOR
// =====================================================================
interface CommentEditFormProps {
  comment: ItemComment;
  showApproveAction?: boolean;
  onSave: (updated: ItemComment) => SaveResult;
  onDelete?: (id: string) => SaveResult;
  onCancel: () => void;
}

export const CommentEditForm: React.FC<CommentEditFormProps> = ({
  comment,
  showApproveAction = false,
  onSave,
  onDelete,
  onCancel,
}) => {
  const [type, setType] = useState<'comment' | 'alternative'>(comment.type);
  const [authorName, setAuthorName] = useState(comment.authorName);
  const [text, setText] = useState(comment.text);
  const [alternativeDraft, setAlternativeDraft] = useState(comment.alternativeDraft || '');
  const [status, setStatus] = useState<ItemComment['status']>(comment.status);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (overrideStatus?: ItemComment['status']) => {
    setError(null);
    const cleanAuthor = authorName.trim();
    const cleanText = text.trim();
    const cleanDraft = alternativeDraft.trim();

    if (cleanAuthor.length < 2) {
      setError('Yazar adı en az 2 karakter olmalıdır.');
      return;
    }
    if (cleanText.length < 2) {
      setError('Görüş / gerekçe metni en az 2 karakter olmalıdır.');
      return;
    }
    if (type === 'alternative' && cleanDraft.length < 5) {
      setError('Alternatif madde taslağı en az 5 karakter olmalıdır.');
      return;
    }

    const updated: ItemComment = {
      ...comment,
      type,
      authorName: cleanAuthor,
      text: cleanText,
      alternativeDraft: type === 'alternative' ? cleanDraft : undefined,
      status: overrideStatus ?? status,
    };

    setSaving(true);
    try {
      const res = await onSave(updated);
      if (res.ok) {
        onCancel();
      } else {
        setError(res.error || 'Katkı güncellenemedi.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setSaving(true);
    setError(null);
    try {
      const res = await onDelete(comment.id);
      if (res.ok) {
        onCancel();
      } else {
        setError(res.error || 'Katkı silinemedi.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-3 sm:p-4 rounded-xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-surface)] space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent-secondary-text)]">
          Görüş / Alternatif Taslak Düzenle
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          aria-label="Yorum düzenlemeyi kapat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg text-xs flex items-center gap-1.5 bg-[var(--color-vote-reject)]/10 text-[var(--color-vote-reject-text)] border border-[var(--color-vote-reject)]/25">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Katkı Türü
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'comment' | 'alternative')}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
          >
            <option value="comment">Görüş / Yorum</option>
            <option value="alternative">Alternatif Madde Taslağı</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Yazar Adı
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            maxLength={120}
            className="w-full h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
            Durum
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ItemComment['status'])}
            className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] cursor-pointer"
          >
            <option value="approved">Yayında (Onaylı)</option>
            <option value="draft">Taslak</option>
            <option value="pending">Onay Bekliyor</option>
            <option value="archived">Arşivde (Pasif)</option>
            <option value="rejected">Reddedildi</option>
          </select>
        </div>
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)]">
          {type === 'alternative' ? 'Değişiklik Gerekçesi / Açıklama' : 'Görüş / Yorum Metni'}
        </label>
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          className="w-full p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] leading-relaxed focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
        />
      </div>

      {type === 'alternative' && (
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-accent-secondary-text)]">
            Önerilen Alternatif Madde Metni
          </label>
          <textarea
            rows={3}
            value={alternativeDraft}
            onChange={(e) => setAlternativeDraft(e.target.value)}
            maxLength={4000}
            className="w-full p-2.5 rounded-lg border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)]/40 font-serif-official text-sm text-[var(--color-text-primary)] leading-relaxed focus:outline-none focus:bg-[var(--color-surface)]"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
        <div className="flex flex-wrap items-center gap-2">
          {showApproveAction && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit('approved')}
              className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Kaydediliyor…' : 'Düzenle ve Onayla'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit()}
            className={`${
              showApproveAction ? 'memleket-btn-primary' : 'memleket-btn-decision'
            } px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Kaydediliyor…' : 'Kaydet'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="memleket-btn-outline px-3 py-1.5 text-xs cursor-pointer"
          >
            Vazgeç
          </button>
        </div>

        {onDelete && (
          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--color-vote-reject-text)] hover:bg-[var(--color-vote-reject)]/10 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sil</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--color-vote-reject-text)] font-semibold">
                  Silinsin mi?
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="px-2.5 py-1.5 sm:py-1 rounded-md bg-[var(--color-vote-reject)] text-white font-semibold cursor-pointer"
                >
                  Evet, Sil
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 sm:py-1 rounded-md border border-[var(--color-border)] text-[var(--color-text-secondary)] cursor-pointer"
                >
                  İptal
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// =====================================================================
// 4. POLL OPTIONS INLINE CMS EDITOR
// =====================================================================
interface PollOptionsEditorProps {
  proposal: Proposal;
  onSave: (updated: Proposal) => SaveResult;
}

const OPTION_PALETTE = [
  '#166B45',
  '#E30A17',
  '#F59E0B',
  '#00AEEF',
  '#7C3AED',
  '#1E3A8A',
  '#D97706',
  '#0F766E',
  '#BE123C',
  '#475569',
];

export const PollOptionsEditor: React.FC<PollOptionsEditorProps> = ({
  proposal,
  onSave,
}) => {
  const [options, setOptions] = useState<PollOption[]>(() => proposal.pollOptions || []);
  const [search, setSearch] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newShortName, setNewShortName] = useState('');
  const [newColor, setNewColor] = useState(
    OPTION_PALETTE[(proposal.pollOptions?.length || 0) % OPTION_PALETTE.length]
  );
  const [newLogoUrl, setNewLogoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLocaleLowerCase('tr-TR');
    return options.filter(
      (opt) =>
        opt.label.toLocaleLowerCase('tr-TR').includes(q) ||
        (opt.shortName || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [options, search]);

  const handleUpdateOption = (id: string, patch: Partial<PollOption>) => {
    setOptions((prev) => prev.map((opt) => (opt.id === id ? { ...opt, ...patch } : opt)));
    setFeedback(null);
  };

  const handleMoveOption = (id: string, direction: -1 | 1) => {
    setOptions((prev) => {
      const idx = prev.findIndex((o) => o.id === id);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setFeedback(null);
  };

  const handleRemoveOption = (id: string) => {
    if (options.length <= 2) {
      setFeedback({ type: 'error', text: 'Bir ankette en az 2 şık bulunmalıdır.' });
      return;
    }
    setOptions((prev) => prev.filter((o) => o.id !== id));
    setFeedback(null);
  };

  const handleAddOption = () => {
    const cleanLabel = newLabel.trim();
    if (cleanLabel.length < 2) {
      setFeedback({ type: 'error', text: 'Yeni şık adı en az 2 karakter olmalıdır.' });
      return;
    }
    if (options.length >= 60) {
      setFeedback({ type: 'error', text: 'Bir ankette en fazla 60 şık bulunabilir.' });
      return;
    }
    const nextOption: PollOption = {
      id: `opt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      label: cleanLabel,
      ...(newShortName.trim() ? { shortName: newShortName.trim() } : {}),
      color: newColor,
      ...(newLogoUrl.trim() ? { logoUrl: newLogoUrl.trim() } : {}),
      votes: 0,
      votesByTier: { tier1: 0, tier2: 0, tier3: 0, tier4: 0 },
    };
    setOptions((prev) => [...prev, nextOption]);
    setNewLabel('');
    setNewShortName('');
    setNewLogoUrl('');
    setNewColor(OPTION_PALETTE[(options.length + 1) % OPTION_PALETTE.length]);
    setFeedback(null);
  };

  const handleSaveAll = async () => {
    if (options.length < 2) {
      setFeedback({ type: 'error', text: 'En az 2 şık gereklidir.' });
      return;
    }
    const cleaned = options.map((opt) => ({
      ...opt,
      label: opt.label.trim() || 'Şık',
      ...(opt.shortName?.trim() ? { shortName: opt.shortName.trim() } : { shortName: undefined }),
      ...(opt.logoUrl?.trim() ? { logoUrl: opt.logoUrl.trim() } : { logoUrl: undefined }),
    }));
    const totalVotes = cleaned.reduce((sum, opt) => sum + opt.votes, 0);
    const maxVotes = cleaned.reduce((max, opt) => Math.max(max, opt.votes), 0);
    const approvalRate = totalVotes > 0 ? Math.round((maxVotes / totalVotes) * 100) : 0;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await onSave({
        ...proposal,
        pollOptions: cleaned,
        itemsCount: cleaned.length,
        totalVotes,
        approvalRate,
      });
      if (res.ok) {
        setFeedback({ type: 'success', text: 'Anket şıkları kaydedildi.' });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Şıklar kaydedilemedi.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          Anket Şıkları ({options.length})
        </span>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Kaydediliyor…' : 'Şıkları Kaydet'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-2.5 rounded-lg text-xs border ${
            feedback.type === 'success'
              ? 'bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)] border-[var(--color-accent-secondary-border)]'
              : 'bg-[var(--color-vote-reject)]/10 text-[var(--color-vote-reject-text)] border-[var(--color-vote-reject)]/25'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Quick Add New Option */}
      <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-2.5">
        <div className="text-[11px] font-bold text-[var(--color-text-secondary)]">
          Yeni Şık / Seçenek Ekle
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Şık adı (ör. Yeni Parti veya Seçenek)"
            className="sm:col-span-5 h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)]"
          />
          <input
            type="text"
            value={newShortName}
            onChange={(e) => setNewShortName(e.target.value)}
            placeholder="Kısa ad (opsiyonel)"
            className="sm:col-span-2 h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)]"
          />
          <input
            type="url"
            value={newLogoUrl}
            onChange={(e) => setNewLogoUrl(e.target.value)}
            placeholder="Logo URL (opsiyonel)"
            className="sm:col-span-3 h-9 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)]"
          />
          <div className="sm:col-span-2 flex items-center gap-1.5">
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              aria-label="Şık rengi"
              className="w-9 h-9 rounded-lg border border-[var(--color-border)] bg-transparent cursor-pointer shrink-0"
            />
            <button
              type="button"
              onClick={handleAddOption}
              className="memleket-btn-institutional flex-1 h-9 px-2.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ekle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search inside options when poll has many options */}
      {options.length > 8 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${options.length} şık içinde ara…`}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-primary)]"
          />
        </div>
      )}

      {/* Options List */}
      <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
        {filteredOptions.map((opt) => (
          <div
            key={opt.id}
            className="px-2.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <PartyLogo
                logoId={opt.logoId}
                logoUrl={opt.logoUrl}
                shortName={opt.shortName}
                label={opt.label}
                color={opt.color || '#166B45'}
                size={30}
              />
              <input
                type="text"
                value={opt.label}
                onChange={(e) => handleUpdateOption(opt.id, { label: e.target.value })}
                aria-label="Şık adı"
                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
              />
              <input
                type="text"
                value={opt.shortName || ''}
                onChange={(e) => handleUpdateOption(opt.id, { shortName: e.target.value })}
                placeholder="Kısa"
                aria-label="Kısa ad"
                className="w-[74px] shrink-0 h-8 px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end shrink-0">
              <input
                type="url"
                value={opt.logoUrl || ''}
                onChange={(e) => handleUpdateOption(opt.id, { logoUrl: e.target.value })}
                placeholder="Logo URL"
                aria-label="Logo URL"
                className="flex-1 sm:flex-initial sm:w-32 h-8 px-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
              />
              <input
                type="color"
                value={opt.color || '#166B45'}
                onChange={(e) => handleUpdateOption(opt.id, { color: e.target.value })}
                aria-label={`${opt.label} rengi`}
                className="w-8 h-8 rounded-md border border-[var(--color-border)] bg-transparent cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono text-[var(--color-text-muted)] w-10 text-right tabular-nums shrink-0">
                {opt.votes} oy
              </span>
              <button
                type="button"
                onClick={() => handleMoveOption(opt.id, -1)}
                title="Yukarı taşı"
                className="p-1.5 rounded-md border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer shrink-0"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleMoveOption(opt.id, 1)}
                title="Aşağı taşı"
                className="p-1.5 rounded-md border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer shrink-0"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleRemoveOption(opt.id)}
                title="Şıkkı sil"
                className="p-1.5 rounded-md border border-[var(--color-border)] text-[var(--color-vote-reject-text)] hover:bg-[var(--color-vote-reject)]/10 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

