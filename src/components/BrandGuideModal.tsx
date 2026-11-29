import React from 'react';
import { X } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface BrandGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BrandGuideModal: React.FC<BrandGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const swatches = [
    { name: 'Karar Yeşili', token: '#166B45 · 1. Aksan', bg: '#166B45' },
    { name: 'Kurum Laciverti', token: '#1D3F7A · 2. Aksan', bg: '#1D3F7A' },
    { name: 'Mürekkep', token: '#141614 · Ana Metin', bg: '#141614' },
    { name: 'Arşiv Kâğıdı', token: '#F7F7F4 · Zemin', bg: '#F7F7F4', border: true },
    { name: 'Red Oyu', token: '#AC2F3E · Kısıtlı', bg: '#AC2F3E' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-guide-title"
    >
      <div className="relative w-full max-w-3xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[94dvh] sm:max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={22} className="text-[var(--color-text-primary)] shrink-0" />
            <h2 id="brand-guide-title" className="font-heading font-semibold text-base text-[var(--color-text-primary)] truncate">
              Marka ve Tasarım Rehberi
            </h2>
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

        {/* Body */}
        <div className="p-4 sm:p-6 pb-safe overflow-y-auto space-y-6 sm:space-y-7">
          {/* Lockup */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-24 h-24 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] flex items-center justify-center shrink-0">
              <BrandMark size={64} className="text-[var(--color-text-primary)]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-heading text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
                demokratik<em className="not-italic font-medium text-[var(--color-text-muted)]">toplum</em>
              </h3>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                Markanın kalbi <strong className="text-[var(--color-text-primary)]">terazi</strong>: iki kefesiyle eşitliği,
                dik duruşuyla tarafsızlığı, tepesindeki tek çekül noktası ile{' '}
                <strong className="text-[var(--color-text-primary)]">bir kişi, bir oy</strong> ilkesini anlatır.
                Gövde mürekkep, çekül noktası kararın yeşilidir.
              </p>
            </div>
          </div>

          {/* 4 Usage Surfaces */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
              1 · Kullanım Yüzeyleri
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E5E5DD] bg-[#FFFFFF] text-[#141614] py-6 flex flex-col items-center gap-3">
                <BrandMark size={40} finialColor="#166B45" />
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Açık Zemin</span>
              </div>
              <div className="rounded-xl bg-[#141614] text-[#ECEFEA] py-6 flex flex-col items-center gap-3">
                <BrandMark size={40} finialColor="#5CC08D" />
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Koyu Zemin</span>
              </div>
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)] py-6 flex flex-col items-center gap-3">
                <BrandMark size={40} finialColor="currentColor" />
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-65">Tek Renk</span>
              </div>
              <div className="rounded-xl bg-[#166B45] text-white py-6 flex flex-col items-center gap-3">
                <BrandMark size={40} finialColor="#FFFFFF" />
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Karar Yeşili</span>
              </div>
            </div>
          </div>

          {/* Geometry */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
              2 · Konstrüksiyon &amp; İlkeler
            </h4>
            <div className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-secondary)] space-y-1.5 leading-relaxed">
              <p>• <strong className="text-[var(--color-text-primary)]">Denge kirişi</strong> 32×32 birimlik karelajda merkez ekseninden türetilir; iki kefe eşit uzaklıktadır.</p>
              <p>• <strong className="text-[var(--color-text-primary)]">Çekül noktası</strong> tepededir ve karar yeşilini taşır: her yurttaşın tekil ve eşit oyu.</p>
              <p>• <strong className="text-[var(--color-text-primary)]">Kaide</strong> iki kademelidir; 24 px altında sadeleşerek tek taban çizgisine iner.</p>
            </div>
          </div>

          {/* 2-Accent Palette */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
              3 · İki Disiplinli Aksan Paleti
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {swatches.map((s) => (
                <div key={s.name} className="rounded-xl border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface)]">
                  <div
                    className={`h-14 ${s.border ? 'border-b border-[var(--color-border)]' : ''}`}
                    style={{ backgroundColor: s.bg }}
                  />
                  <div className="p-2.5">
                    <div className="text-xs font-semibold text-[var(--color-text-primary)]">{s.name}</div>
                    <div className="text-[10px] font-mono text-[var(--color-text-muted)] mt-0.5">{s.token}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
