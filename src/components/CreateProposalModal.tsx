import React, { useState, useEffect } from 'react';
import { X, PlusCircle, ShieldCheck, ShieldAlert, FileCheck2 } from 'lucide-react';
import { CitizenProfile, VerificationTier } from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';

interface CreateProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  citizen: CitizenProfile;
  categories?: string[];
  defaultTags?: string[];
  minTierToPropose?: VerificationTier;
  onOpenVerification: () => void;
  onSubmitProposal: (data: {
    title: string;
    category: string;
    summary: string;
    description: string;
    tags: string[];
    firstItemTitle: string;
    firstItemContent: string;
  }) => void;
}

export const CreateProposalModal: React.FC<CreateProposalModalProps> = ({
  isOpen,
  onClose,
  citizen,
  categories = DEFAULT_APP_SETTINGS.categories,
  defaultTags = DEFAULT_APP_SETTINGS.defaultTags,
  minTierToPropose = 4,
  onOpenVerification,
  onSubmitProposal,
}) => {
  const safeCategories =
    categories.length > 0 ? categories : DEFAULT_APP_SETTINGS.categories;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(safeCategories[0]);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [firstItemTitle, setFirstItemTitle] = useState('');
  const [firstItemContent, setFirstItemContent] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!safeCategories.includes(category)) {
      setCategory(safeCategories[0]);
    }
  }, [safeCategories, category]);

  if (!isOpen) return null;

  const isAllowedTier = citizen.tier >= minTierToPropose;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAllowedTier) {
      onOpenVerification();
      return;
    }

    if (
      !title.trim() ||
      !summary.trim() ||
      !description.trim() ||
      !firstItemTitle.trim() ||
      !firstItemContent.trim()
    ) {
      setError('Lütfen tüm zorunlu alanları doldurunuz.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 8);

    onSubmitProposal({
      title: title.trim(),
      category,
      summary: summary.trim(),
      description: description.trim(),
      tags: tags.length > 0 ? tags : [defaultTags[0] || 'ToplumsalKatılım'],
      firstItemTitle: firstItemTitle.trim(),
      firstItemContent: firstItemContent.trim(),
    });

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setTitle('');
      setSummary('');
      setDescription('');
      setTagsInput('');
      setFirstItemTitle('');
      setFirstItemContent('');
      onClose();
    }, 1600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent)',
                color: 'var(--color-accent-text)',
              }}
            >
              <PlusCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-semibold text-base sm:text-lg text-[var(--color-text-primary)] truncate">
                Yeni Öneri Klasörü Başlat
              </h3>
              <p className="text-[11px] sm:text-xs text-[var(--color-text-muted)] leading-snug">
                Seviye 4 (TCKN SHA-256) katılımcılar oluşturabilir · Yönetici onaylıdır
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 pb-safe overflow-y-auto flex-1">
          {!isAllowedTier ? (
            <div
              className="p-5 sm:p-6 rounded-xl text-center space-y-3 border"
              style={{
                backgroundColor: 'var(--color-accent)',
                borderColor: 'var(--color-accent-border)',
                color: 'var(--color-accent-text)',
              }}
            >
              <ShieldAlert className="w-8 h-8 mx-auto" />
              <h4 className="font-heading font-semibold text-base">
                Seviye 4 (T.C. Kimlik SHA-256) Doğrulaması Gerekli
              </h4>
              <p className="text-xs max-w-md mx-auto opacity-90 leading-relaxed">
                Yeni öneri klasörü başlatmak için E-posta, Telefon ve T.C. Kimlik (yalnızca SHA-256 özetiyle)
                doğrulamasını tamamlamanız gerekir. Mevcut seviyeniz: <strong>Seviye {citizen.tier}</strong>.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVerification();
                }}
                className="memleket-btn-decision w-full sm:w-auto justify-center px-5 py-2.5 sm:py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Doğrulamayı Seviye 4’e Yükselt</span>
              </button>
            </div>
          ) : submitted ? (
            <div
              className="p-6 rounded-xl text-center space-y-2"
              style={{
                backgroundColor: 'var(--color-accent-secondary)',
                color: 'var(--color-accent-secondary-text)',
              }}
            >
              <FileCheck2 className="w-10 h-10 mx-auto" />
              <h4 className="font-heading font-semibold text-lg">Öneriniz İletildi</h4>
              <p className="text-xs opacity-90">
                Yeni dosya ve 1. maddesi yönetici onayına gönderildi.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  className="p-3 rounded-xl text-xs font-medium"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-vote-reject) 14%, transparent)',
                    color: 'var(--color-vote-reject-text)',
                  }}
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Dosya Başlığı *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Örn: Kamuda Liyakat ve Şeffaf Atama Kanunu"
                    className="w-full px-3 py-2.5 sm:py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Kategori *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 sm:py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-xs font-medium focus:outline-none cursor-pointer"
                  >
                    {safeCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Kısa Özet *
                </label>
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Önerinin amacını 1-2 cümleyle özetleyin…"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Gerekçe ve Açıklama *
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Bu düzenlemeye neden ihtiyaç duyuluyor?"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                  required
                />
              </div>

              <div className="p-3.5 sm:p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] space-y-3">
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Klasörün İlk Maddesi (Madde 01)
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Madde Başlığı *
                  </label>
                  <input
                    type="text"
                    value={firstItemTitle}
                    onChange={(e) => setFirstItemTitle(e.target.value)}
                    placeholder="Örn: Nesnel Sınav ve Liyakat Esası"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Madde Metni *
                  </label>
                  <textarea
                    value={firstItemContent}
                    onChange={(e) => setFirstItemContent(e.target.value)}
                    placeholder="Maddenin yasal fıkra metnini yazın…"
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] font-serif-official text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Konu Etiketleri (Virgülle ayırın)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Liyakat, Şeffaflık, Kamu"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:bg-[var(--color-surface)]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--color-border)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="memleket-btn-outline h-10 sm:h-auto px-4 py-2 text-xs cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="memleket-btn-primary h-10 sm:h-auto justify-center px-5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Onaya Gönder</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
