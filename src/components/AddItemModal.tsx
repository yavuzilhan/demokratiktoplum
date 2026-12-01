import React, { useState } from 'react';
import { X, PlusCircle, FileCheck2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Proposal, CitizenProfile, VerificationTier } from '../types';

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: Proposal;
  citizen: CitizenProfile;
  minTierToPropose?: VerificationTier;
  onOpenVerification: () => void;
  onAddItem: (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
  }) => void;
}

export const AddItemModal: React.FC<AddItemModalProps> = ({
  isOpen,
  onClose,
  proposal,
  citizen,
  minTierToPropose = 2,
  onOpenVerification,
  onAddItem,
}) => {
  const [itemNumber, setItemNumber] = useState<number>(proposal.itemsCount + 1);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const isAllowedTier = citizen.isAdmin === true || citizen.tier >= minTierToPropose;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAllowedTier) {
      onOpenVerification();
      return;
    }
    if (!title.trim() || !content.trim()) return;

    onAddItem({
      proposalId: proposal.id,
      itemNumber,
      title: title.trim(),
      content: content.trim(),
    });

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setTitle('');
      setContent('');
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent)',
                color: 'var(--color-accent-text)',
              }}
            >
              <PlusCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)] truncate">
                Klasöre Yeni Madde Ekle
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                {proposal.title}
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
              className="p-5 rounded-xl text-center space-y-3 border"
              style={{
                backgroundColor: 'var(--color-accent)',
                borderColor: 'var(--color-accent-border)',
                color: 'var(--color-accent-text)',
              }}
            >
              <ShieldAlert className="w-7 h-7 mx-auto" />
              <h4 className="font-heading font-semibold text-sm">
                Seviye {minTierToPropose} Doğrulaması Gerekli
              </h4>
              <p className="text-xs opacity-90">
                {minTierToPropose === 2
                  ? 'Bir klasöre yeni madde önermek için üye olup e-posta adresinizi doğrulamanız (Seviye 2) yeterlidir.'
                  : `Bir klasöre yeni madde önermek için Seviye ${minTierToPropose} doğrulaması gereklidir.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVerification();
                }}
                className="memleket-btn-decision w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Seviye {minTierToPropose}’ye Yükselt</span>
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
              <FileCheck2 className="w-9 h-9 mx-auto" />
              <h4 className="font-heading font-semibold text-base">Madde Teklifiniz Alındı</h4>
              <p className="text-xs opacity-90">
                Madde teklifiniz yönetici onayının ardından klasöre eklenecektir.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                <div className="col-span-1 space-y-1">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Madde No
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={itemNumber}
                    onChange={(e) => setItemNumber(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2.5 sm:py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm font-medium text-center tabular-nums"
                    required
                  />
                </div>

                <div className="col-span-2 sm:col-span-3 space-y-1">
                  <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    Madde Başlığı *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Örn: Kamuda Şeffaf Veri Paylaşımı"
                    className="w-full px-3 py-2.5 sm:py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Madde Metni *
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Maddenin bağlayıcı metnini yazın…"
                  rows={4}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] font-serif-official text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                  required
                />
              </div>

              <div className="text-[11px] text-[var(--color-text-muted)]">
                Yeni maddeler yönetici onayından sonra oylamaya açılır.
              </div>

              <div className="pt-2 border-t border-[var(--color-border)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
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
