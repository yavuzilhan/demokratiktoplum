import React, { useState, useEffect } from 'react';
import { X, Palette, Check, Code2, Copy, Sun, Moon } from 'lucide-react';
import { ThemeColors, DARK_THEME, LIGHT_THEME, applyThemeToDOM } from '../themeConfig';

interface ThemeConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTheme: ThemeColors;
  onSelectTheme: (theme: ThemeColors) => void;
}

export const ThemeConfigModal: React.FC<ThemeConfigModalProps> = ({
  isOpen,
  onClose,
  activeTheme,
  onSelectTheme,
}) => {
  const [themeDraft, setThemeDraft] = useState<ThemeColors>(activeTheme);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setThemeDraft(activeTheme);
  }, [activeTheme, isOpen]);

  if (!isOpen) return null;

  const updateColor = (key: keyof ThemeColors, value: string) => {
    const updated = { ...themeDraft, [key]: value };
    setThemeDraft(updated);
    applyThemeToDOM(updated);
  };

  const handleApply = () => {
    onSelectTheme(themeDraft);
    applyThemeToDOM(themeDraft);
    onClose();
  };

  const handleReset = (preset: ThemeColors) => {
    setThemeDraft(preset);
    applyThemeToDOM(preset);
  };

  const handleCopyCode = () => {
    const code = `export const CUSTOM_THEME: ThemeColors = ${JSON.stringify(themeDraft, null, 2)};`;
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/55 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-2xl sm:rounded-2xl shadow-2xl p-4 sm:p-6 max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 pb-3.5 sm:pb-4 mb-3.5 sm:mb-4 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-text)' }}
            >
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-semibold text-base sm:text-lg text-[var(--color-text-primary)] truncate">
                Tema ve Renk Konfigürasyonu
              </h3>
              <p className="text-[11px] sm:text-xs text-[var(--color-text-muted)] leading-snug">
                Karar Yeşili, Kurum Laciverti, klasör katmanları, zemin ve oylama renklerini anlık düzenleyin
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

        <div className="overflow-y-auto pr-1 sm:pr-2 space-y-5 sm:space-y-6 flex-1">
          <div className="p-3.5 bg-[var(--color-surface-subtle)] rounded-xl flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-[var(--color-text-primary)]">
              Hazır Arşiv Şablonu Yükle
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleReset(LIGHT_THEME)}
                className="px-3 py-1.5 rounded-lg bg-[#F7F7F4] text-[#141614] border border-[#E5E5DD] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Açık Arşiv</span>
              </button>
              <button
                type="button"
                onClick={() => handleReset(DARK_THEME)}
                className="px-3 py-1.5 rounded-lg bg-[#0F1210] text-[#ECEFEA] border border-[#262C27] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Koyu Arşiv</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[var(--color-text-secondary)]">
              1. Zemin ve Yüzey Renkleri
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ColorField label="Sayfa Zemini" desc="background" value={themeDraft.background} onChange={(v) => updateColor('background', v)} />
              <ColorField label="Kart & Panel" desc="surface" value={themeDraft.surface} onChange={(v) => updateColor('surface', v)} />
              <ColorField label="İkincil Alan" desc="surfaceSubtle" value={themeDraft.surfaceSubtle} onChange={(v) => updateColor('surfaceSubtle', v)} />
              <ColorField label="Arama Kutusu" desc="searchBg" value={themeDraft.searchBg} onChange={(v) => updateColor('searchBg', v)} />
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[var(--color-text-secondary)]">
              2. Ana Eylem Butonu ve Kenarlıklar
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ColorField label="Ana Buton" desc="primary" value={themeDraft.primary} onChange={(v) => updateColor('primary', v)} />
              <ColorField label="Ana Buton Hover" desc="primaryHover" value={themeDraft.primaryHover} onChange={(v) => updateColor('primaryHover', v)} />
              <ColorField label="Buton Metni" desc="primaryText" value={themeDraft.primaryText} onChange={(v) => updateColor('primaryText', v)} />
              <ColorField label="Kenarlık" desc="border" value={themeDraft.border} onChange={(v) => updateColor('border', v)} />
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[var(--color-text-secondary)]">
              3. İki Aksan Rengi (Karar Yeşili &amp; Kurum Laciverti)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ColorField label="Karar Yeşili (Ana)" desc="accentSecondarySolid" value={themeDraft.accentSecondarySolid} onChange={(v) => updateColor('accentSecondarySolid', v)} />
              <ColorField label="Karar Yeşili Zemin" desc="accentSecondary" value={themeDraft.accentSecondary} onChange={(v) => updateColor('accentSecondary', v)} />
              <ColorField label="Kurum Laciverti (Ana)" desc="accentSolid" value={themeDraft.accentSolid} onChange={(v) => updateColor('accentSolid', v)} />
              <ColorField label="Kurum Laciverti Zemin" desc="accent" value={themeDraft.accent} onChange={(v) => updateColor('accent', v)} />
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[var(--color-text-secondary)]">
              4. Klasör İkonu Katmanları
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ColorField label="Klasör Arka & Sekme" desc="folderBack" value={themeDraft.folderBack} onChange={(v) => updateColor('folderBack', v)} />
              <ColorField label="Klasör Ön Kapağı" desc="folderFront" value={themeDraft.folderFront} onChange={(v) => updateColor('folderFront', v)} />
              <ColorField label="İçindeki Belgeler" desc="folderPaper" value={themeDraft.folderPaper} onChange={(v) => updateColor('folderPaper', v)} />
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[var(--color-text-secondary)]">
              5. Tipografi &amp; Oylama Renkleri
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <ColorField label="Ana Başlık" desc="textPrimary" value={themeDraft.textPrimary} onChange={(v) => updateColor('textPrimary', v)} />
              <ColorField label="Gövde Metni" desc="textSecondary" value={themeDraft.textSecondary} onChange={(v) => updateColor('textSecondary', v)} />
              <ColorField label="Sessiz Meta" desc="textMuted" value={themeDraft.textMuted} onChange={(v) => updateColor('textMuted', v)} />
              <ColorField label="Kabul Rengi" desc="voteAccept" value={themeDraft.voteAccept} onChange={(v) => updateColor('voteAccept', v)} />
              <ColorField label="Çekimser Rengi" desc="voteAbstain" value={themeDraft.voteAbstain} onChange={(v) => updateColor('voteAbstain', v)} />
              <ColorField label="Red Rengi" desc="voteReject" value={themeDraft.voteReject} onChange={(v) => updateColor('voteReject', v)} />
            </div>
          </div>

          <div className="p-3 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-xl text-[11px] font-mono space-y-2">
            <div className="flex items-center justify-between text-[var(--color-text-secondary)] pb-1 border-b border-[var(--color-border)]">
              <span className="flex items-center gap-1.5 font-sans font-medium">
                <Code2 className="w-3.5 h-3.5" />
                src/themeConfig.ts Çıktısı
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1 text-[10px] font-sans font-medium bg-[var(--color-surface)] border border-[var(--color-border)] px-2 py-0.5 rounded cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            <pre className="overflow-x-auto text-[10px] text-[var(--color-text-secondary)] py-1 max-h-28">
              {JSON.stringify(themeDraft, null, 2)}
            </pre>
          </div>
        </div>

        <div className="mt-4 pt-3.5 sm:pt-4 pb-safe border-t border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleReset(activeTheme)}
            className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
          >
            Geri Al
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="memleket-btn-outline px-3.5 sm:px-4 py-2 text-xs cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="memleket-btn-primary px-4 sm:px-5 py-2 text-xs cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Kaydet ve Uygula</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ColorFieldProps {
  label: string;
  desc: string;
  value: string;
  onChange: (val: string) => void;
}

const ColorField: React.FC<ColorFieldProps> = ({ label, desc, value, onChange }) => {
  const isHex = value.startsWith('#');
  const safeHex = isHex ? value.substring(0, 7) : '#166B45';

  return (
    <div className="p-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] space-y-1.5">
      <label className="block text-[11px] font-medium text-[var(--color-text-primary)] truncate">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded-lg border border-[var(--color-border)] cursor-pointer p-0 shrink-0 bg-transparent"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2 py-1 text-[11px] font-mono rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)]"
        />
      </div>
      <div className="text-[10px] text-[var(--color-text-muted)] font-mono truncate">{desc}</div>
    </div>
  );
};
