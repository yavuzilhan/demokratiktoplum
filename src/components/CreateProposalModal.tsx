import React, { useState, useEffect } from 'react';
import {
  X,
  PlusCircle,
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  FolderOpen,
  BarChart3,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import { CitizenProfile, ContentKind, VerificationTier } from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';
import { PartyLogo } from './PartyLogo';

export interface CreateProposalSubmission {
  kind: ContentKind;
  title: string;
  category: string;
  summary: string;
  description: string;
  tags: string[];
  /** Öneri seçildiğinde eklenen maddeler */
  articles?: {
    title: string;
    content: string;
  }[];
  /** Anket seçildiğinde eklenen şıklar */
  pollOptions?: {
    label: string;
    shortName?: string;
    logoUrl?: string;
    color?: string;
  }[];
}

interface CreateProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  citizen: CitizenProfile;
  categories?: string[];
  defaultTags?: string[];
  minTierToPropose?: VerificationTier;
  /** Verilirse 1. adımı atlayıp doğrudan seçili türle 2. adımdan açılır */
  initialKind?: ContentKind | null;
  onOpenVerification: () => void;
  onSubmitContent: (
    data: CreateProposalSubmission
  ) => Promise<{ ok: boolean; syncedToDb?: boolean; error?: string }>;
}

interface ContentTypeCardDef {
  kind: ContentKind;
  title: string;
  badge: string;
  description: string;
  highlights: string[];
  icon: React.ReactNode;
}

/**
 * Genişletilebilir içerik türü kataloğu — ileride yeni türler (ör. İmza Kampanyası, Referandum)
 * yalnızca bu listeye eklenerek aynı 2 adımlı sihirbaza dahil edilebilir.
 */
const CONTENT_TYPE_OPTIONS: ContentTypeCardDef[] = [
  {
    kind: 'proposal',
    title: 'Öneri Klasörü',
    badge: 'Madde Madde Oylama',
    description:
      'Kanun, anayasa veya politika tekliflerini maddelere bölerek kamuoyunun kabul/red oylamasına ve alternatif taslaklarına açın.',
    highlights: ['Çoklu madde ekleme', 'Kabul / Red / Çekimser', 'Alternatif metin önerisi'],
    icon: <FolderOpen className="w-5 h-5" />,
  },
  {
    kind: 'poll',
    title: 'Anket',
    badge: 'Çoktan Seçmeli',
    description:
      'Çoktan seçmeli kamuoyu anketi oluşturun; katılımcılar şıklardan birini seçsin, kademeli güven filtresiyle canlı dağılımı görsün.',
    highlights: ['Sınırsız şık ve logo', 'Canlı yüzde dağılımı', '4 kademe güven filtresi'],
    icon: <BarChart3 className="w-5 h-5" />,
  },
];

const OPTION_PALETTE = [
  '#166B45',
  '#1D3F7A',
  '#E30A17',
  '#F58220',
  '#00A3E0',
  '#7B2D8E',
  '#0D9488',
  '#B45309',
  '#4F46E5',
  '#374151',
];

interface DraftArticle {
  id: string;
  title: string;
  content: string;
}

interface DraftPollOption {
  id: string;
  label: string;
  shortName: string;
  logoUrl: string;
  color: string;
}

export const CreateProposalModal: React.FC<CreateProposalModalProps> = ({
  isOpen,
  onClose,
  citizen,
  categories = DEFAULT_APP_SETTINGS.categories,
  defaultTags = DEFAULT_APP_SETTINGS.defaultTags,
  minTierToPropose = 2,
  initialKind = null,
  onOpenVerification,
  onSubmitContent,
}) => {
  const safeCategories =
    categories.length > 0 ? categories : DEFAULT_APP_SETTINGS.categories;

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedKind, setSelectedKind] = useState<ContentKind>('proposal');

  // Shared fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(safeCategories[0]);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Proposal articles (dynamic list)
  const [articles, setArticles] = useState<DraftArticle[]>([
    { id: 'art-1', title: '', content: '' },
  ]);

  // Poll options (dynamic list)
  const [pollOptions, setPollOptions] = useState<DraftPollOption[]>([
    { id: 'opt-1', label: '', shortName: '', logoUrl: '', color: OPTION_PALETTE[0] },
    { id: 'opt-2', label: '', shortName: '', logoUrl: '', color: OPTION_PALETTE[1] },
  ]);
  const [showLogoFields, setShowLogoFields] = useState(false);

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitWarning, setSubmitWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!safeCategories.includes(category)) {
      setCategory(safeCategories[0]);
    }
  }, [safeCategories, category]);

  // Reset wizard cleanly when modal re-opens; jump directly to Step 2 if initialKind is provided
  useEffect(() => {
    if (isOpen) {
      if (initialKind === 'proposal' || initialKind === 'poll') {
        setSelectedKind(initialKind);
        setStep(2);
        if (initialKind === 'poll') {
          const electionCat = safeCategories.find((c) => c.toLowerCase().includes('seçim'));
          if (electionCat) setCategory(electionCat);
        }
      } else {
        setStep(1);
      }
      setError(null);
      setSubmitWarning(null);
      setSubmitting(false);
      setSubmitted(false);
    }
  }, [isOpen, initialKind]);

  if (!isOpen) return null;

  const isAllowedTier = citizen.isAdmin === true || citizen.tier >= minTierToPropose;

  const resetFormState = () => {
    setStep(1);
    setSelectedKind('proposal');
    setTitle('');
    setCategory(safeCategories[0]);
    setSummary('');
    setDescription('');
    setTagsInput('');
    setArticles([{ id: 'art-1', title: '', content: '' }]);
    setPollOptions([
      { id: 'opt-1', label: '', shortName: '', logoUrl: '', color: OPTION_PALETTE[0] },
      { id: 'opt-2', label: '', shortName: '', logoUrl: '', color: OPTION_PALETTE[1] },
    ]);
    setShowLogoFields(false);
    setError(null);
  };

  const handleContinueFromStep1 = () => {
    setError(null);
    if (selectedKind === 'poll') {
      const electionCat = safeCategories.find((c) => c.toLowerCase().includes('seçim'));
      if (electionCat) setCategory(electionCat);
    }
    setStep(2);
  };

  // Article list helpers
  const handleAddArticleRow = () => {
    setArticles((prev) => [
      ...prev,
      { id: `art-${Date.now()}-${prev.length}`, title: '', content: '' },
    ]);
  };

  const handleUpdateArticle = (id: string, field: 'title' | 'content', value: string) => {
    setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  const handleRemoveArticle = (id: string) => {
    if (articles.length <= 1) return;
    setArticles((prev) => prev.filter((a) => a.id !== id));
  };

  // Poll option list helpers
  const handleAddOptionRow = () => {
    setPollOptions((prev) => [
      ...prev,
      {
        id: `opt-${Date.now()}-${prev.length}`,
        label: '',
        shortName: '',
        logoUrl: '',
        color: OPTION_PALETTE[prev.length % OPTION_PALETTE.length],
      },
    ]);
  };

  const handleUpdateOption = (
    id: string,
    field: 'label' | 'shortName' | 'logoUrl' | 'color',
    value: string
  ) => {
    setPollOptions((prev) => prev.map((o) => (o.id === id ? { ...o, [field]: value } : o)));
  };

  const handleRemoveOption = (id: string) => {
    if (pollOptions.length <= 2) return;
    setPollOptions((prev) => prev.filter((o) => o.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitWarning(null);

    if (!isAllowedTier) {
      onOpenVerification();
      return;
    }

    if (title.trim().length < 4 || summary.trim().length < 4) {
      setError('Başlık ve kısa özet en az 4 karakter olmalıdır.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 8);

    let payload: CreateProposalSubmission;

    if (selectedKind === 'proposal') {
      if (!description.trim()) {
        setError('Lütfen önerinin gerekçe ve açıklamasını doldurunuz.');
        return;
      }
      const cleanedArticles = articles
        .map((a) => ({ title: a.title.trim(), content: a.content.trim() }))
        .filter((a) => a.title || a.content);

      if (cleanedArticles.length === 0) {
        setError('En az 1 madde eklemelisiniz.');
        return;
      }

      const invalidArticle = cleanedArticles.find(
        (a) => a.title.length < 3 || a.content.length < 10
      );
      if (invalidArticle) {
        setError('Her maddenin başlığı en az 3, metni en az 10 karakter olmalıdır.');
        return;
      }

      payload = {
        kind: 'proposal',
        title: title.trim(),
        category,
        summary: summary.trim(),
        description: description.trim(),
        tags: tags.length > 0 ? tags : [defaultTags[0] || 'ToplumsalKatılım'],
        articles: cleanedArticles,
      };
    } else {
      const cleanedOptions = pollOptions
        .map((o) => ({
          label: o.label.trim(),
          shortName: o.shortName.trim() || undefined,
          logoUrl: o.logoUrl.trim() || undefined,
          color: o.color,
        }))
        .filter((o) => o.label.length > 0);

      if (cleanedOptions.length < 2) {
        setError('Anket oluşturmak için en az 2 şık girmelisiniz.');
        return;
      }

      if (cleanedOptions.length > 60) {
        setError('Bir ankette en fazla 60 şık bulunabilir.');
        return;
      }

      payload = {
        kind: 'poll',
        title: title.trim(),
        category,
        summary: summary.trim(),
        description: description.trim() || summary.trim(),
        tags: tags.length > 0 ? tags : ['Anket', category.split('&')[0].trim()],
        pollOptions: cleanedOptions,
      };
    }

    setSubmitting(true);
    try {
      const res = await onSubmitContent(payload);
      if (!res.ok) {
        setError(res.error || 'Taslak kaydedilemedi.');
        return;
      }
      if (res.syncedToDb === false && res.error) {
        setSubmitWarning(res.error);
      }
      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        setSubmitWarning(null);
        resetFormState();
        onClose();
      }, 1600);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor:
                  step === 2 && selectedKind === 'poll'
                    ? 'var(--color-accent-secondary)'
                    : 'var(--color-accent)',
                color:
                  step === 2 && selectedKind === 'poll'
                    ? 'var(--color-accent-secondary-text)'
                    : 'var(--color-accent-text)',
              }}
            >
              {step === 2 && selectedKind === 'poll' ? (
                <BarChart3 className="w-5 h-5" />
              ) : (
                <PlusCircle className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-semibold text-base sm:text-lg text-[var(--color-text-primary)] truncate">
                {step === 1
                  ? 'Yeni İçerik Oluştur'
                  : selectedKind === 'poll'
                  ? 'Yeni Anket Oluştur'
                  : 'Yeni Öneri Klasörü Başlat'}
              </h3>
              <p className="text-[11px] sm:text-xs text-[var(--color-text-muted)] leading-snug">
                Adım {step}/2 ·{' '}
                {step === 1
                  ? 'Önce oluşturmak istediğiniz içerik türünü seçin'
                  : selectedKind === 'poll'
                  ? 'Anket bilgilerini ve şıkları tanımlayın'
                  : 'Dosya bilgilerini ve maddeleri tanımlayın'}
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

        {/* 2-Step Progress Strip */}
        {isAllowedTier && !submitted && (
          <div className="grid grid-cols-2 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)]/70 shrink-0 text-[11.5px] font-semibold">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`px-4 py-2.5 flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
                step === 1
                  ? 'border-[var(--color-accent-secondary-solid)] text-[var(--color-text-primary)] bg-[var(--color-surface)]'
                  : 'border-transparent text-[var(--color-accent-secondary-text)]'
              }`}
            >
              <span className="w-5 h-5 rounded-full text-[10px] font-bold inline-flex items-center justify-center bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)]">
                {step === 2 ? <Check className="w-3 h-3" /> : '1'}
              </span>
              <span>1. Tür Seçimi</span>
            </button>
            <div
              className={`px-4 py-2.5 flex items-center justify-center gap-2 border-b-2 ${
                step === 2
                  ? 'border-[var(--color-accent-secondary-solid)] text-[var(--color-text-primary)] bg-[var(--color-surface)]'
                  : 'border-transparent text-[var(--color-text-muted)]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                  step === 2
                    ? 'bg-[var(--color-accent-secondary-solid)] text-white'
                    : 'bg-[var(--color-border)] text-[var(--color-text-muted)]'
                }`}
              >
                2
              </span>
              <span>
                2. {selectedKind === 'poll' ? 'Anket & Şıklar' : 'Öneri & Maddeler'}
              </span>
            </div>
          </div>
        )}

        {/* Modal Body */}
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
                {minTierToPropose === 2
                  ? 'Üyelik ve E-posta Doğrulaması (Seviye 2) Gerekli'
                  : `Seviye ${minTierToPropose} Doğrulaması Gerekli`}
              </h4>
              <p className="text-xs max-w-md mx-auto opacity-90 leading-relaxed">
                {minTierToPropose === 2
                  ? 'Yeni öneri veya anket ekleyebilmek için üye olup e-posta adresinizi doğrulamanız yeterlidir. Eklenen tüm içerikler yönetici onayının ardından yayına alınır.'
                  : `Yeni öneri klasörü veya kamuoyu anketi başlatmak için doğrulamanızı Seviye ${minTierToPropose} düzeyine yükseltmeniz gerekir.`}{' '}
                Mevcut seviyeniz: <strong>Seviye {citizen.tier}</strong>.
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
                <span>
                  {minTierToPropose === 2
                    ? 'Üye Ol / E-postanı Doğrula (Seviye 2)'
                    : `Doğrulamayı Seviye ${minTierToPropose}’e Yükselt`}
                </span>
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
              <h4 className="font-heading font-semibold text-lg">
                {selectedKind === 'poll' ? 'Anket Taslağı Kaydedildi' : 'Öneri Taslağı Kaydedildi'}
              </h4>
              <p className="text-xs opacity-90 max-w-md mx-auto leading-relaxed">
                {selectedKind === 'poll'
                  ? 'Anketiniz taslak olarak veritabanına ve Panelim ekranına kaydedildi. Dilediğiniz gibi düzenleyip "Onaya Gönder" butonuna bastığınızda yönetici onayına iletilecektir.'
                  : 'Öneriniz ve maddeleri taslak olarak veritabanına ve Panelim ekranına kaydedildi. Kontrol edip "Onaya Gönder" butonuna bastığınızda yönetici onayına iletilecektir.'}
              </p>
              {submitWarning && (
                <p className="text-[11px] pt-1 font-semibold opacity-95">
                  Not: {submitWarning}
                </p>
              )}
            </div>
          ) : step === 1 ? (
            /* ================= STEP 1: CONTENT TYPE SELECTOR ================= */
            <div className="space-y-4">
              <div className="space-y-1">
                <h4 className="font-heading font-semibold text-sm sm:text-base text-[var(--color-text-primary)]">
                  Ne oluşturmak istiyorsunuz?
                </h4>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Seçtiğiniz türe göre bir sonraki adımda maddeleri veya anket şıklarını ekleyebilirsiniz.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CONTENT_TYPE_OPTIONS.map((opt) => {
                  const isSelected = selectedKind === opt.kind;
                  return (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => setSelectedKind(opt.kind)}
                      className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-3 ${
                        isSelected
                          ? 'border-[var(--color-accent-secondary-solid)] bg-[var(--color-accent-secondary)]/35 shadow-sm'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 hover:border-[var(--color-border-strong)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={
                            isSelected
                              ? {
                                  backgroundColor: 'var(--color-accent-secondary-solid)',
                                  color: '#FFFFFF',
                                }
                              : {
                                  backgroundColor: 'var(--color-surface)',
                                  color: 'var(--color-text-primary)',
                                  border: '1px solid var(--color-border)',
                                }
                          }
                        >
                          {opt.icon}
                        </div>
                        <span
                          className="text-[10.5px] font-bold px-2 py-0.5 rounded-md"
                          style={
                            isSelected
                              ? {
                                  backgroundColor: 'var(--color-accent-secondary)',
                                  color: 'var(--color-accent-secondary-text)',
                                }
                              : {
                                  backgroundColor: 'var(--color-surface)',
                                  color: 'var(--color-text-muted)',
                                }
                          }
                        >
                          {opt.badge}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="font-heading font-bold text-base text-[var(--color-text-primary)]">
                          {opt.title}
                        </div>
                        <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                          {opt.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[var(--color-border)]/70 flex flex-wrap gap-1.5">
                        {opt.highlights.map((h) => (
                          <span
                            key={h}
                            className="text-[10.5px] font-medium px-2 py-0.5 rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)]"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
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
                  type="button"
                  onClick={handleContinueFromStep1}
                  className="memleket-btn-decision h-10 sm:h-auto justify-center px-5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {selectedKind === 'poll' ? 'Anket Şıklarını Ekle' : 'Öneri Maddelerini Ekle'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* ================= STEP 2: PROPOSAL ARTICLES OR POLL OPTIONS ================= */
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
                    {selectedKind === 'poll' ? 'Anket Başlığı *' : 'Dosya Başlığı *'}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      selectedKind === 'poll'
                        ? 'Örn: Bu Pazar Genel Seçim Olsa Hangi Partiye Oy Verirsiniz?'
                        : 'Örn: Kamuda Liyakat ve Şeffaf Atama Kanunu'
                    }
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
                  {selectedKind === 'poll' ? 'Anket Sorusu / Kısa Açıklama *' : 'Kısa Özet *'}
                </label>
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={
                    selectedKind === 'poll'
                      ? 'Katılımcılara sorulan soruyu veya anketin kapsamını özetleyin…'
                      : 'Önerinin amacını 1-2 cümleyle özetleyin…'
                  }
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  {selectedKind === 'poll'
                    ? 'Detaylı Açıklama (İsteğe Bağlı)'
                    : 'Gerekçe ve Açıklama *'}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    selectedKind === 'poll'
                      ? 'Anket metodolojisi veya ek bilgi notu…'
                      : 'Bu düzenlemeye neden ihtiyaç duyuluyor?'
                  }
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                  required={selectedKind === 'proposal'}
                />
              </div>

              {/* DYNAMIC BUILDER: PROPOSAL ARTICLES OR POLL OPTIONS */}
              {selectedKind === 'proposal' ? (
                <div className="p-3.5 sm:p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--color-text-primary)]">
                        Öneri Maddeleri ({articles.length})
                      </div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        Klasörünüz için bir veya birden fazla madde ekleyebilirsiniz.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddArticleRow}
                      className="memleket-btn-decision px-3 py-1.5 text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Madde Ekle</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {articles.map((art, index) => (
                      <div
                        key={art.id}
                        className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono font-bold text-[var(--color-accent-secondary-text)]">
                            MADDE {String(index + 1).padStart(2, '0')}
                          </span>
                          {articles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveArticle(art.id)}
                              className="text-[11px] font-medium text-[var(--color-vote-reject-text)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Kaldır</span>
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={art.title}
                          onChange={(e) => handleUpdateArticle(art.id, 'title', e.target.value)}
                          placeholder="Madde başlığı (Örn: Nesnel Sınav ve Liyakat Esası)"
                          className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                          required
                        />
                        <textarea
                          value={art.content}
                          onChange={(e) => handleUpdateArticle(art.id, 'content', e.target.value)}
                          placeholder="Maddenin yasal fıkra metnini yazın…"
                          rows={2}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] font-serif-official text-sm text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                          required
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 sm:p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--color-text-primary)]">
                        Anket Şıkları ({pollOptions.length})
                      </div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        En az 2 şık ekleyin; isterseniz her şık için renk ve logo URL’si tanımlayın.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowLogoFields((prev) => !prev)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          showLogoFields
                            ? 'bg-[var(--color-accent-secondary)] border-[var(--color-accent-secondary-border)] text-[var(--color-accent-secondary-text)]'
                            : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text-secondary)]'
                        }`}
                      >
                        <ImageIcon className="w-3 h-3" />
                        <span>Logo &amp; Kısaltma</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddOptionRow}
                        className="memleket-btn-decision px-3 py-1.5 text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Şık Ekle</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {pollOptions.map((opt, index) => (
                      <div
                        key={opt.id}
                        className="p-2.5 sm:p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <PartyLogo
                            label={opt.label || `Şık ${index + 1}`}
                            shortName={opt.shortName || `${index + 1}`}
                            logoUrl={opt.logoUrl || undefined}
                            color={opt.color}
                            size="sm"
                          />
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) => handleUpdateOption(opt.id, 'label', e.target.value)}
                            placeholder={`Seçenek ${index + 1} adı *`}
                            className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs sm:text-sm text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                            required
                          />
                          <input
                            type="color"
                            value={opt.color}
                            onChange={(e) => handleUpdateOption(opt.id, 'color', e.target.value)}
                            title="Şık rengi"
                            aria-label={`Seçenek ${index + 1} rengi`}
                            className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-transparent cursor-pointer shrink-0 p-0.5"
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(opt.id)}
                              className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-vote-reject-text)] hover:bg-[var(--color-vote-reject)]/10 cursor-pointer shrink-0"
                              aria-label="Şıkkı kaldır"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {showLogoFields && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                            <input
                              type="text"
                              value={opt.shortName}
                              onChange={(e) =>
                                handleUpdateOption(opt.id, 'shortName', e.target.value)
                              }
                              placeholder="Kısa ad (Örn: A)"
                              maxLength={24}
                              className="h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
                            />
                            <input
                              type="url"
                              value={opt.logoUrl}
                              onChange={(e) =>
                                handleUpdateOption(opt.id, 'logoUrl', e.target.value)
                              }
                              placeholder="Logo URL (https://… isteğe bağlı)"
                              className="sm:col-span-2 h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)]"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Konu Etiketleri (Virgülle ayırın)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder={
                    selectedKind === 'poll'
                      ? 'Seçim, Anket, Kamuoyu'
                      : 'Liyakat, Şeffaflık, Kamu'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:bg-[var(--color-surface)]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--color-border)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="memleket-btn-outline h-10 sm:h-auto justify-center px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Tür Seçimine Dön</span>
                </button>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="memleket-btn-outline h-10 sm:h-auto px-4 py-2 text-xs cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="memleket-btn-primary h-10 sm:h-auto justify-center px-5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>{submitting ? 'Veritabanına Kaydediliyor…' : 'Taslak Olarak Kaydet'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
