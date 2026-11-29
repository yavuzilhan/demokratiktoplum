import React from 'react';
import { ShieldCheck, Layers } from 'lucide-react';
import { TierVoteBreakdown, VerificationTier, VoteTrustFilter } from '../types';
import {
  computeTrustReliabilityScore,
  getTierTotal,
  sumVotesByFilter,
} from '../utils/tcknValidator';

interface VoteTrustChartProps {
  votesByTier: TierVoteBreakdown;
  activeFilter: VoteTrustFilter;
  onChangeFilter: (filter: VoteTrustFilter) => void;
  userVoteTier?: VerificationTier;
}

const FILTER_OPTIONS: { id: VoteTrustFilter; label: string }[] = [
  { id: 'all', label: 'Tüm Oylar' },
  { id: 'tier2plus', label: 'Seviye 2+' },
  { id: 'tier3plus', label: 'Seviye 3+ (Tel)' },
  { id: 'tier4only', label: 'Yalnızca S4 (TCKN)' },
];

const TIER_ROWS: {
  key: keyof TierVoteBreakdown;
  tier: VerificationTier;
  label: string;
  sublabel: string;
  opacity: number;
}[] = [
  { key: 'tier1', tier: 1, label: 'Seviye 1', sublabel: 'Misafir (IP+MAC tekil)', opacity: 0.35 },
  { key: 'tier2', tier: 2, label: 'Seviye 2', sublabel: 'E-posta (IP+MAC max 3)', opacity: 0.58 },
  { key: 'tier3', tier: 3, label: 'Seviye 3', sublabel: 'E-posta + Telefon', opacity: 0.8 },
  { key: 'tier4', tier: 4, label: 'Seviye 4', sublabel: 'E-posta + Tel + TCKN (SHA-256)', opacity: 1 },
];

export const VoteTrustChart: React.FC<VoteTrustChartProps> = ({
  votesByTier,
  activeFilter,
  onChangeFilter,
  userVoteTier,
}) => {
  const trust = computeTrustReliabilityScore(votesByTier);
  const filteredCounts = sumVotesByFilter(votesByTier, activeFilter);
  const filteredTotal =
    filteredCounts.accept + filteredCounts.reject + filteredCounts.abstain;

  const acceptPct =
    filteredTotal > 0 ? Math.round((filteredCounts.accept / filteredTotal) * 100) : 0;
  const abstainPct =
    filteredTotal > 0 ? Math.round((filteredCounts.abstain / filteredTotal) * 100) : 0;
  const rejectPct =
    filteredTotal > 0 ? Math.max(0, 100 - acceptPct - abstainPct) : 0;

  const reliabilityLabel =
    trust.score >= 75
      ? 'Yüksek Güvenilirlik'
      : trust.score >= 50
      ? 'Orta-Yüksek Güvenilirlik'
      : 'Temel Doğrulama Düzeyi';

  return (
    <div className="mt-4 space-y-4">
      {/* Stacked Kabul / Çekimser / Red Bar (filtered) */}
      <div className="space-y-2">
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-[var(--color-surface-subtle)]">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${acceptPct}%`, backgroundColor: 'var(--color-vote-accept)' }}
          />
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${abstainPct}%`, backgroundColor: 'var(--color-vote-abstain)' }}
          />
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${rejectPct}%`, backgroundColor: 'var(--color-vote-reject)' }}
          />
        </div>
        <div className="grid grid-cols-3 gap-1 text-[11px] sm:text-xs text-[var(--color-text-muted)] tabular-nums">
          <span className="flex flex-col sm:block">
            <span>
              Kabul <strong className="text-[var(--color-text-primary)]">%{acceptPct}</strong>
            </span>{' '}
            <span>({filteredCounts.accept.toLocaleString('tr-TR')})</span>
          </span>
          <span className="flex flex-col items-center sm:block text-center">
            <span>
              Çekimser <strong className="text-[var(--color-text-primary)]">%{abstainPct}</strong>
            </span>{' '}
            <span>({filteredCounts.abstain.toLocaleString('tr-TR')})</span>
          </span>
          <span className="flex flex-col items-end sm:block text-right">
            <span>
              Red <strong className="text-[var(--color-text-primary)]">%{rejectPct}</strong>
            </span>{' '}
            <span>({filteredCounts.reject.toLocaleString('tr-TR')})</span>
          </span>
        </div>
      </div>

      {/* Trust & Verification Breakdown Panel */}
      <div className="p-3.5 sm:p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75 space-y-3.5">
        {/* Row 1: Oylama Güvenilirlik Dağılımı */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor: 'var(--color-accent-secondary)',
                color: 'var(--color-accent-secondary-text)',
              }}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[var(--color-text-primary)]">
                Oylama Güvenilirlik Dağılımı
              </div>
              <p className="text-[11.5px] text-[var(--color-text-muted)] tabular-nums mt-0.5 leading-relaxed">
                Oyların <strong className="text-[var(--color-text-secondary)]">%{trust.verifiedSharePct}</strong>’i
                Seviye 3–4 (telefon ve kimlik) doğrulamalı ·{' '}
                <strong className="text-[var(--color-text-secondary)]">%{trust.tcknSharePct}</strong> TCKN (SHA-256)
              </p>
            </div>
          </div>

          <span
            className="self-start text-[11px] font-semibold px-2.5 py-1 rounded-lg tabular-nums whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--color-accent-secondary)',
              color: 'var(--color-accent-secondary-text)',
            }}
          >
            {trust.score}/100 · {reliabilityLabel}
          </span>
        </div>

        {/* Row 2: Interactive Result Filter (dedicated row below) */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]"
          role="group"
          aria-label="Oy güvenilirlik filtresi"
        >
          {FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFilter(opt.id)}
                className={`min-h-[36px] sm:min-h-0 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate text-center ${
                  isActive
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* 4-Tier Visual Composition Bar (1 -> 4) */}
        <div className="space-y-2.5">
          <div className="w-full h-2.5 rounded-full overflow-hidden flex gap-[2px] bg-[var(--color-border)]/40">
            {TIER_ROWS.map((row) => {
              const rowTotal = getTierTotal(votesByTier[row.key]);
              const share = trust.totalVotes > 0 ? (rowTotal / trust.totalVotes) * 100 : 0;
              const isIncluded =
                activeFilter === 'all' ||
                (activeFilter === 'tier2plus' && row.tier >= 2) ||
                (activeFilter === 'tier3plus' && row.tier >= 3) ||
                (activeFilter === 'tier4only' && row.tier === 4);

              return (
                <div
                  key={row.key}
                  style={{
                    width: `${share}%`,
                    backgroundColor:
                      row.tier >= 3
                        ? 'var(--color-accent-secondary-solid)'
                        : 'var(--color-accent-solid)',
                    opacity: isIncluded ? row.opacity : 0.14,
                  }}
                  title={`${row.label} (${row.sublabel}): ${rowTotal.toLocaleString('tr-TR')} oy (%${Math.round(share)})`}
                  className="h-full transition-all duration-500"
                />
              );
            })}
          </div>

          {/* Per-Tier Breakdown Rows (Seviye 1 -> Seviye 4) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            {TIER_ROWS.map((row) => {
              const counts = votesByTier[row.key];
              const rowTotal = getTierTotal(counts);
              const sharePct =
                trust.totalVotes > 0 ? Math.round((rowTotal / trust.totalVotes) * 100) : 0;
              const rowAcceptPct =
                rowTotal > 0 ? Math.round((counts.accept / rowTotal) * 100) : 0;
              const isUserTier = userVoteTier === row.tier;

              return (
                <div
                  key={row.key}
                  className="px-2.5 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{
                        backgroundColor:
                          row.tier >= 3
                            ? 'var(--color-accent-secondary-solid)'
                            : 'var(--color-accent-solid)',
                        opacity: row.opacity,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
                        <span>{row.label}</span>
                        {isUserTier && (
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.2 rounded"
                            style={{
                              backgroundColor: 'var(--color-accent)',
                              color: 'var(--color-accent-text)',
                            }}
                          >
                            Oyunuz
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-[var(--color-text-muted)] truncate">
                        {row.sublabel}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {rowTotal.toLocaleString('tr-TR')}{' '}
                      <span className="text-[11px] font-normal text-[var(--color-text-muted)]">
                        (%{sharePct})
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--color-text-muted)]">
                      Kabul %{rowAcceptPct}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)]">
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>
            Doğrulama seviyenizi yükselttiğinizde daha önce kullandığınız tüm oylar otomatik olarak yeni güven sınıfınıza taşınır.
          </span>
        </div>
      </div>
    </div>
  );
};
