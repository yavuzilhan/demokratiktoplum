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
  FolderOpen,
  LayoutDashboard,
  X,
  ChevronDown,
} from 'lucide-react';
import { CitizenProfile, VerificationTier } from '../types';
import { ThemeColors } from '../themeConfig';
import { BrandLockup, BrandMark } from './BrandMark';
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
  userDraftCount: number;
  isAdminView: boolean;
  isUserPanelView: boolean;
  isDetailView?: boolean;
  onToggleAdminView: () => void;
  onToggleUserPanel: () => void;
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
  userDraftCount,
  isAdminView,
  isUserPanelView,
  isDetailView = false,
  onToggleAdminView,
  onToggleUserPanel,
  onGoHome,
}) => {
  const isDark = activeTheme.mode === 'dark';
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showTechMeta, setShowTechMeta] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileOpen) {
      setShowTechMeta(false);
      return;
    }

    const handleClickOutside = (e: MouseEvent) => {
      // Desktop popover click-outside handler
      if (
        window.innerWidth >= 768 &&
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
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

  const handleGoHomeAndScroll = () => {
    setIsProfileOpen(false);
    onGoHome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderProfileCardContent = (isMobileSheet = false) => (
    <>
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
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

              {isMobileSheet && (
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(false)}
                  aria-label="Profil menüsünü kapat"
                  className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface)] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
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
              <span className="text-[11px] text-[var(--color-text-muted)]">· {providerLabel}</span>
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

        {/* Collapsible Technical Session Metadata */}
        <div className="pt-2 mt-1 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={() => setShowTechMeta((prev) => !prev)}
            className="w-full flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] py-1 cursor-pointer"
          >
            <span>Oturum Teknik Bilgisi</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showTechMeta ? 'rotate-180' : ''}`}
            />
          </button>
          {showTechMeta && (
            <div className="mt-1.5 grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[10.5px] font-mono text-[var(--color-text-muted)]">
              <div className="min-w-0">
                <div className="font-sans text-[10px] opacity-75">IP</div>
                <div className="text-[var(--color-text-primary)] truncate">{maskIP(citizen.ip)}</div>
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[10px] opacity-75">Cihaz</div>
                <div
                  className="text-[var(--color-text-primary)] truncate"
                  title={citizen.deviceFingerprint}
                >
                  {citizen.deviceFingerprint}
                </div>
              </div>
            </div>
          )}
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
            className="memleket-btn-decision w-full h-11 md:h-9 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
              className="memleket-btn-decision flex-1 h-11 md:h-9 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
              className="h-11 md:h-9 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-vote-reject-text)] hover:border-[var(--color-vote-reject)]/40 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Çıkış</span>
            </button>
          </div>
        )}

        {/* User Personal Panel Link — Available to ALL signed-in users (including admins) */}
        {isSignedIn && (
          <button
            type="button"
            onClick={() => {
              setIsProfileOpen(false);
              onToggleUserPanel();
            }}
            className="w-full h-11 md:h-9 px-3.5 rounded-lg flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer border"
            style={{
              backgroundColor: isUserPanelView
                ? 'var(--color-accent-secondary)'
                : 'var(--color-surface)',
              borderColor: isUserPanelView
                ? 'var(--color-accent-secondary-border)'
                : 'var(--color-border-strong)',
              color: isUserPanelView
                ? 'var(--color-accent-secondary-text)'
                : 'var(--color-text-primary)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>{isUserPanelView ? 'Panelimden Çık' : 'Panelim (Taslaklarım & Gönderilerim)'}</span>
            </span>
            {userDraftCount > 0 && (
              <span
                className="min-w-[20px] h-[20px] px-1.5 rounded-full text-[10.5px] font-bold inline-flex items-center justify-center tabular-nums"
                style={{
                  backgroundColor: 'var(--color-accent-secondary-solid)',
                  color: '#FFFFFF',
                }}
              >
                {userDraftCount}
              </span>
            )}
          </button>
        )}

        {/* Bottom Dark Admin Link — Strictly visible ONLY when users/{uid}.admin === true */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setIsProfileOpen(false);
              onToggleAdminView();
            }}
            className="w-full h-11 md:h-9 px-3.5 rounded-lg flex items-center justify-between text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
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
    </>
  );

  return (
    <>
      {/* ============ MOBILE TOP BRAND BAR (< md, wordmark-only & centered) ============ */}
      <header
        className={`md:hidden ${
          isDetailView ? 'relative' : 'sticky top-0'
        } z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/90 backdrop-blur-md`}
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="h-12 px-4 flex items-center justify-center">
          <button
            type="button"
            onClick={handleGoHomeAndScroll}
            className="inline-flex items-center justify-center py-1 px-2 cursor-pointer focus:outline-none active:opacity-80 transition-opacity"
            aria-label="demokratiktoplum ana sayfa"
          >
            <span className="font-heading text-[17px] tracking-tight font-bold text-[var(--color-text-primary)] select-none">
              demokratik
              <em className="not-italic font-medium text-[var(--color-text-muted)]">toplum</em>
            </span>
          </button>
        </div>
      </header>

      {/* ============ DESKTOP TOP EDITORIAL HEADER (md+) ============ */}
      <header className="hidden md:block sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg)]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-7 h-[62px] flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={handleGoHomeAndScroll}
            className="flex items-center cursor-pointer focus:outline-none group min-w-0 shrink-0"
            aria-label="demokratiktoplum ana sayfa"
          >
            <BrandLockup />
          </button>

          {/* Navigation Links + Prominent Green Profile Icon at Far Right */}
          <nav className="flex items-center gap-1.5 shrink-0" aria-label="Ana menü">
            <button
              type="button"
              onClick={handleGoHomeAndScroll}
              className={`inline-flex items-center px-3 py-1.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                !isAdminView && !isUserPanelView
                  ? 'text-[var(--color-text-primary)] font-semibold'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-surface-subtle)]'
              }`}
            >
              Dosyalar
            </button>

            {isSignedIn && (
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  onToggleUserPanel();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isUserPanelView
                    ? 'bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)] font-semibold'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-surface-subtle)]'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Panelim</span>
                {userDraftCount > 0 && (
                  <span
                    className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums"
                    style={{
                      backgroundColor: 'var(--color-accent-secondary-solid)',
                      color: '#FFFFFF',
                    }}
                  >
                    {userDraftCount}
                  </span>
                )}
              </button>
            )}

            <span className="w-px h-5 bg-[var(--color-border)] mx-1" aria-hidden="true" />

            {/* Theme Mode Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
              title={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg text-[13px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden lg:inline">{isDark ? 'Açık' : 'Koyu'}</span>
            </button>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={onOpenCreateProposal}
              aria-label="Yeni Öneri veya Anket Başlat"
              title="Yeni Öneri veya Anket Başlat"
              className="memleket-btn-primary ml-1 h-9 px-3.5 text-[13.5px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Yeni Ekle</span>
            </button>

            {/* Far-Right Prominent Green Profile Icon & Desktop Popover Card */}
            <div className="relative ml-2" ref={profileRef}>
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
                  boxShadow:
                    '0 2px 10px -2px color-mix(in srgb, var(--color-accent-secondary-solid) 55%, transparent)',
                }}
              >
                {initials ? (
                  <span className="text-[12.5px] font-extrabold tracking-tight text-white">
                    {initials}
                  </span>
                ) : (
                  <User className="w-[18px] h-[18px] text-white stroke-[2.25]" />
                )}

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

              {isProfileOpen && (
                <div
                  role="dialog"
                  aria-label="Kullanıcı bilgileri ve doğrulama durumu"
                  className="absolute right-0 top-[calc(100%+10px)] w-[332px] max-h-[calc(100dvh-76px)] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl z-50"
                >
                  {renderProfileCardContent(false)}
                </div>
              )}
            </div>
          </nav>
        </div>
      </header>

      {/* ============ MOBILE NATIVE FIXED BOTTOM NAVIGATION BAR WITH CONCAVE CENTER NOTCH (< md) ============ */}
      <nav
        aria-label="Mobil uygulama alt menüsü"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none"
      >
        <div className="relative pointer-events-auto drop-shadow-[0_-6px_18px_rgba(0,0,0,0.09)]">
          {/* Elevated Full-Circle Black Brand Button seated inside the concave cradle */}
          <button
            type="button"
            onClick={handleGoHomeAndScroll}
            aria-label="demokratiktoplum ana sayfa"
            className="absolute left-1/2 -translate-x-1/2 -top-[26px] z-20 w-14 h-14 rounded-full flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            style={{
              backgroundColor: '#111312',
              color: '#FFFFFF',
              border: '1.5px solid #3C423F',
              boxShadow: '0 8px 22px -4px rgba(0, 0, 0, 0.55)',
            }}
          >
            <BrandMark
              size={25}
              simplified={true}
              finialColor="#5CC08D"
            />
          </button>

          {/* 3-Piece Seamless Notched Bar Background (Füme / Smoked Charcoal, zero SVG distortion) */}
          <div className="relative h-[64px] flex items-stretch">
            <div
              className="flex-1 border-t"
              style={{ backgroundColor: '#2A2E2C', borderColor: '#3C423F' }}
            />
            <svg
              width="116"
              height="64"
              viewBox="0 0 116 64"
              fill="none"
              aria-hidden="true"
              className="w-[116px] h-[64px] shrink-0 block"
            >
              <path
                d="M 0,0.5 L 10,0.5 C 19,0.5 22.5,3.5 26,13.5 A 34 34 0 0 0 90 13.5 C 93.5,3.5 97,0.5 106,0.5 L 116,0.5 L 116,64 L 0,64 Z"
                fill="#2A2E2C"
              />
              <path
                d="M 0,0.5 L 10,0.5 C 19,0.5 22.5,3.5 26,13.5 A 34 34 0 0 0 90 13.5 C 93.5,3.5 97,0.5 106,0.5 L 116,0.5"
                stroke="#3C423F"
                strokeWidth="1"
              />
            </svg>
            <div
              className="flex-1 border-t"
              style={{ backgroundColor: '#2A2E2C', borderColor: '#3C423F' }}
            />

            {/* Foreground Interactive 5-Slot Grid */}
            <div className="absolute inset-0 grid grid-cols-5 items-center px-1 max-w-lg mx-auto">
              {/* Slot 1: Klasörler */}
              <button
                type="button"
                onClick={handleGoHomeAndScroll}
                className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-xl transition-colors cursor-pointer ${
                  !isAdminView && !isProfileOpen ? 'text-white' : 'text-white/80'
                }`}
                aria-label="Klasörler"
              >
                <FolderOpen
                  className={`w-[21px] h-[21px] ${
                    !isAdminView && !isDetailView && !isProfileOpen
                      ? 'stroke-[2.3] text-[#6FD9A4]'
                      : 'stroke-[1.9] text-white'
                  }`}
                />
                <span className="text-[10px] font-semibold tracking-tight leading-none text-white">
                  Klasörler
                </span>
              </button>

              {/* Slot 2: Yeni Ekle */}
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  onOpenCreateProposal();
                }}
                className="flex flex-col items-center justify-center gap-0.5 h-full rounded-xl text-white/90 hover:text-white active:scale-95 transition-transform cursor-pointer"
                aria-label="Yeni Öneri veya Anket Ekle"
              >
                <Plus className="w-[21px] h-[21px] stroke-[2.2]" />
                <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap text-white">
                  Yeni Ekle
                </span>
              </button>

              {/* Slot 3: Spacer beneath the elevated circular center brand button */}
              <div aria-hidden="true" />

              {/* Slot 4: Tema */}
              <button
                type="button"
                onClick={onToggleTheme}
                className="flex flex-col items-center justify-center gap-0.5 h-full rounded-xl text-white/90 hover:text-white active:scale-95 transition-transform cursor-pointer"
                aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
              >
                {isDark ? (
                  <Sun className="w-[21px] h-[21px] stroke-[2]" />
                ) : (
                  <Moon className="w-[21px] h-[21px] stroke-[2]" />
                )}
                <span className="text-[10px] font-semibold tracking-tight leading-none text-white">
                  {isDark ? 'Açık' : 'Koyu'}
                </span>
              </button>

              {/* Slot 5: Profil */}
              <button
                type="button"
                onClick={() => setIsProfileOpen((prev) => !prev)}
                aria-expanded={isProfileOpen}
                aria-haspopup="dialog"
                aria-label={`Profil — ${citizen.fullName}`}
                className="flex flex-col items-center justify-center gap-0.5 h-full rounded-xl cursor-pointer active:scale-95 transition-transform"
              >
                <span
                  className="relative w-7 h-7 rounded-full flex items-center justify-center shadow-xs"
                  style={{
                    backgroundColor: '#166B45',
                    color: '#FFFFFF',
                  }}
                >
                  {initials ? (
                    <span className="text-[10px] font-extrabold leading-none text-white">
                      {initials}
                    </span>
                  ) : (
                    <User className="w-3.5 h-3.5 text-white stroke-[2.3]" />
                  )}
                  <span
                    className="absolute -bottom-1 -right-1.5 min-w-[15px] h-[15px] px-0.5 rounded-full text-[8.5px] font-extrabold flex items-center justify-center border border-[#2A2E2C] tabular-nums"
                    style={{
                      backgroundColor: '#111312',
                      color: '#FFFFFF',
                    }}
                  >
                    S{citizen.tier}
                  </span>
                </span>
                <span
                  className={`text-[10px] font-semibold tracking-tight leading-none ${
                    isProfileOpen || isAdminView || isUserPanelView
                      ? 'text-[#6FD9A4]'
                      : 'text-white'
                  }`}
                >
                  Profil
                </span>
              </button>
            </div>
          </div>

          {/* Seamless Safe-Area Bottom Fill for iPhone Home Indicator */}
          <div
            style={{
              backgroundColor: '#2A2E2C',
              height: 'env(safe-area-inset-bottom, 0px)',
            }}
          />
        </div>
      </nav>

      {/* ============ MOBILE PROFILE BOTTOM SHEET (< md) ============ */}
      {isProfileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
          onClick={() => setIsProfileOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Kullanıcı profili ve hesap menüsü"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl border-t border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl max-h-[85dvh] overflow-y-auto pb-safe"
          >
            {/* Grab Handle */}
            <div className="pt-2.5 pb-1.5 flex justify-center bg-[var(--color-surface-subtle)]/75 rounded-t-3xl">
              <span className="w-10 h-1 rounded-full bg-[var(--color-border-strong)]" />
            </div>
            {renderProfileCardContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
