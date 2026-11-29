import React, { useState, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Plus,
  Sun,
  Moon,
  SlidersHorizontal,
  User,
  CheckCircle2,
  Clock,
  CircleDashed,
  ArrowUpRight,
  LogIn,
  LogOut,
  Fingerprint,
} from 'lucide-react';
import { CitizenProfile, VerificationTier } from '../types';
import { ThemeColors } from '../themeConfig';
import { BrandLockup } from './BrandMark';
import { TIER_META, maskIP } from '../utils/tcknValidator';

interface HeaderProps {
  citizen: CitizenProfile;
  activeTheme: ThemeColors;
  onToggleTheme: () => void;
  onOpenVerification: (options?: {
    step?: VerificationTier;
    authMode?: 'login' | 'register';
  }) => void;
  onOpenCreateProposal: () => void;
  onSignOut: () => void;
  pendingCount: number;
  isAdminView: boolean;
  onToggleAdminView: () => void;
  onGoHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  citizen,
  activeTheme,
  onToggleTheme,
  onOpenVerification,
  onOpenCreateProposal,
  onSignOut,
  pendingCount,
  isAdminView,
  onToggleAdminView,
  onGoHome,
}) => {
  const isDark = activeTheme.mode === 'dark';
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isProfileOpen]);

  const tierMeta = TIER_META[citizen.tier];
  const isSignedIn = Boolean(citizen.uid || citizen.tier >= 2);
  const isEmailPending = Boolean(citizen.uid && !citizen.emailVerified);
  const isAdmin = citizen.isAdmin === true;

  const initials =
    citizen.fullName && citizen.fullName !== 'Misafir Katılımcı'
      ? citizen.fullName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() || '')
          .join('')
      : '';

  const providerLabel =
    citizen.authProvider === 'google'
      ? 'Google'
      : citizen.authProvider === 'apple'
      ? 'Apple'
      : citizen.authProvider === 'email'
      ? 'E-posta'
      : 'Misafir';

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-7 h-14 sm:h-[62px] flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center cursor-pointer focus:outline-none group min-w-0 shrink-0"
          aria-label="demokratiktoplum ana sayfa"
        >
          <BrandLockup />
        </button>

        {/* Navigation Links + Prominent Green Profile Icon at Far Right */}
        <nav className="flex items-center gap-1 sm:gap-1.5 shrink-0" aria-label="Ana menü">
          <button
            type="button"
            onClick={onGoHome}
            className={`hidden md:inline-flex items-center px-3 py-1.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              !isAdminView
                ? 'text-[var(--color-text-primary)] font-semibold'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-surface-subtle)]'
            }`}
          >
            Dosyalar
          </button>

          <span className="hidden md:block w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

          {/* Theme Mode Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
            title={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
            className="inline-flex items-center justify-center gap-1.5 min-w-[40px] h-10 sm:h-9 sm:min-w-0 px-2.5 rounded-lg text-[13px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden lg:inline">{isDark ? 'Açık' : 'Koyu'}</span>
          </button>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={onOpenCreateProposal}
            aria-label="Yeni Öneri Başlat"
            title="Yeni Öneri Başlat"
            className="memleket-btn-primary ml-0.5 sm:ml-1 w-10 h-10 sm:w-auto sm:h-9 sm:px-3.5 text-[13.5px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Yeni Öneri</span>
          </button>

          {/* Far-Right Prominent Green Profile Icon & Popover Card */}
          <div className="relative ml-1 sm:ml-2" ref={profileRef}>
            <button
              type="button"
              onClick={() => setIsProfileOpen((prev) => !prev)}
              aria-expanded={isProfileOpen}
              aria-haspopup="dialog"
              aria-label={`Kullanıcı profili — ${citizen.fullName} (${tierMeta.shortLabel})`}
              title={`${citizen.fullName} · ${tierMeta.shortLabel}`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer shadow-sm hover:brightness-110 hover:scale-[1.03] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--color-accent-secondary-solid)]"
              style={{
                backgroundColor: 'var(--color-accent-secondary-solid)',
                color: '#FFFFFF',
                boxShadow: '0 2px 10px -2px color-mix(in srgb, var(--color-accent-secondary-solid) 55%, transparent)',
              }}
            >
              {initials ? (
                <span className="text-[12.5px] font-extrabold tracking-tight text-white">
                  {initials}
                </span>
              ) : (
                <User className="w-[18px] h-[18px] text-white stroke-[2.25]" />
              )}

              {/* High-Contrast Tier Badge */}
              <span
                className="absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-extrabold flex items-center justify-center border-2 border-[var(--color-bg)] tabular-nums shadow-xs"
                style={{
                  backgroundColor: isDark ? '#F5F6F3' : '#121614',
                  color: isDark ? '#121614' : '#FFFFFF',
                }}
              >
                S{citizen.tier}
              </span>
            </button>

            {/* Popover User Info Card */}
            {isProfileOpen && (
              <div
                role="dialog"
                aria-label="Kullanıcı bilgileri ve doğrulama durumu"
                className="absolute right-0 top-[calc(100%+10px)] w-[min(332px,calc(100vw-24px))] max-h-[calc(100dvh-76px)] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl z-50"
              >
                {/* Top Identity Summary */}
                <div className="p-4 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-sm text-white shadow-xs"
                      style={{
                        backgroundColor: 'var(--color-accent-secondary-solid)',
                      }}
                    >
                      {initials ? initials : <User className="w-4 h-4 text-white" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-heading font-semibold text-sm text-[var(--color-text-primary)] truncate">
                          {citizen.fullName}
                        </span>
                        {isAdmin && (
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: '#121614',
                              color: '#FFFFFF',
                            }}
                          >
                            Yönetici
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">
                        {citizen.email || 'Misafir oturumu (kayıtsız)'}
                      </div>
                      <div className="flex items-center gap-1.5 mt-2">
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md"
                          style={
                            citizen.tier >= 3
                              ? {
                                  backgroundColor: 'var(--color-accent-secondary)',
                                  color: 'var(--color-accent-secondary-text)',
                                }
                              : citizen.tier === 2
                              ? {
                                  backgroundColor: 'var(--color-accent)',
                                  color: 'var(--color-accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--color-surface)',
                                  color: 'var(--color-text-secondary)',
                                  border: '1px solid var(--color-border)',
                                }
                          }
                        >
                          {citizen.tier >= 3 ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <ShieldAlert className="w-3 h-3" />
                          )}
                          <span>{tierMeta.shortLabel}</span>
                        </span>
                        <span className="text-[11px] text-[var(--color-text-muted)]">
                          · {providerLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 4-Step Verification Progress Bar */}
                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[var(--color-text-secondary)]">
                        Doğrulama Düzeyi
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                        {citizen.tier} / 4
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([1, 2, 3, 4] as const).map((level) => {
                        const active = citizen.tier >= level;
                        return (
                          <div
                            key={level}
                            className="h-1.5 rounded-full transition-colors"
                            style={{
                              backgroundColor: active
                                ? level >= 3
                                  ? 'var(--color-accent-secondary-solid)'
                                  : 'var(--color-accent-solid)'
                                : 'var(--color-border)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Verification Checklist */}
                <div className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-secondary)]">E-posta Doğrulaması</span>
                    {citizen.emailVerified ? (
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--color-accent-secondary-text)' }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Doğrulandı
                      </span>
                    ) : isEmailPending ? (
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--color-accent-text)' }}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        Onay Bekliyor
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                        <CircleDashed className="w-3.5 h-3.5" />
                        Tamamlanmadı
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-secondary)]">Telefon (SMS)</span>
                    {citizen.phoneVerified ? (
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--color-accent-secondary-text)' }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {citizen.phoneMasked || 'Doğrulandı'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                        <CircleDashed className="w-3.5 h-3.5" />
                        Tamamlanmadı
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-secondary)]">T.C. Kimlik (SHA-256)</span>
                    {citizen.tcknVerified ? (
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--color-accent-secondary-text)' }}
                      >
                        <Fingerprint className="w-3.5 h-3.5" />
                        Doğrulandı
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                        <CircleDashed className="w-3.5 h-3.5" />
                        Tamamlanmadı
                      </span>
                    )}
                  </div>

                  {/* Anti-Spam Session Metadata */}
                  <div className="pt-2.5 mt-1 border-t border-[var(--color-border)] flex items-center justify-between text-[11px] font-mono text-[var(--color-text-muted)]">
                    <span>IP: {maskIP(citizen.ip)}</span>
                    <span className="truncate max-w-[130px]" title={citizen.deviceFingerprint}>
                      {citizen.deviceFingerprint}
                    </span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2">
                  {!isSignedIn ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        onOpenVerification({ step: 2, authMode: 'login' });
                      }}
                      className="memleket-btn-decision w-full h-10 sm:h-9 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Giriş Yap</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileOpen(false);
                          onOpenVerification(
                            isEmailPending ? { step: 2, authMode: 'login' } : undefined
                          );
                        }}
                        className="memleket-btn-decision flex-1 h-10 sm:h-9 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>
                          {citizen.tier < 4
                            ? isEmailPending
                              ? 'E-postayı Doğrula'
                              : 'Doğrulamayı Yükselt'
                            : 'Doğrulama Detayları'}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileOpen(false);
                          onSignOut();
                        }}
                        title="Oturumu Kapat"
                        className="h-10 sm:h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-vote-reject-text)] hover:border-[var(--color-vote-reject)]/40 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Çıkış</span>
                      </button>
                    </div>
                  )}

                  {/* Bottom Dark Admin Link — Strictly visible ONLY when Firestore users/{uid}.admin === true */}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        onToggleAdminView();
                      }}
                      className="w-full h-10 sm:h-9 px-3.5 rounded-lg flex items-center justify-between text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                      style={{
                        backgroundColor: isDark ? '#0B0E0D' : '#141918',
                        color: '#F5F6F3',
                        border: isDark ? '1px solid var(--color-border)' : '1px solid #141918',
                      }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>{isAdminView ? 'Yönetim Panelinden Çık' : 'Yönetim Paneli'}</span>
                      </span>
                      {pendingCount > 0 && (
                        <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-white/15 text-white text-[10.5px] font-bold inline-flex items-center justify-center tabular-nums">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};
