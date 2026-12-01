import React, { useState } from 'react';
import { ShieldCheck, Layers, ChevronDown } from 'lucide-react';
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
  tier2MaxAccountsPerDevice?: number;
}

const FILTER_OPTIONS: { id: VoteTrustFilter; label: string }[] = [
  { id: 'all', label: 'Tüm Oylar' },
  { id: 'tier2plus', label: 'Seviye 2+' },
  { id: 'tier3plus', label: 'Seviye 3+ (Tel)' },
  { id: 'tier4only', label: 'Yalnızca S4' },
];

export const VoteTrustChart: React.FC<VoteTrustChartProps> = ({
  votesByTier,
  activeFilter,
  onChangeFilter,
  userVoteTier,
  tier2MaxAccountsPerDevice = 3,
}) => {
  const tierRows: {
    key: keyof TierVoteBreakdown;
    tier: VerificationTier;
    label: string;
    sublabel: string;
    opacity: number;
  }[] = [
    { key: 'tier1', tier: 1, label: 'Seviye 1', sublabel: 'Misafir (IP+MAC tekil)', opacity: 0.35 },
    {
      key: 'tier2',
      tier: 2,
      label: 'Seviye 2',
      sublabel: `E-posta (IP+MAC max ${tier2MaxAccountsPerDevice})`,
      opacity: 0.58,
    },
    { key: 'tier3', tier: 3, label: 'Seviye 3', sublabel: 'E-posta + Telefon', opacity: 0.8 },
    { key: 'tier4', tier: 4, label: 'Seviye 4', sublabel: 'E-posta + Tel + TCKN', opacity: 1 },
  ];
  // Default collapsed on narrow mobile screens for clean visual focus; toggleable everywhere
  const [isDetailsOpen, setIsDetailsOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );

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
      ? 'Yüksek Güven'
      : trust.score >= 50
      ? 'Orta-Yüksek Güven'
      : 'Temel Doğrulama';

  return (
    <div className="mt-3.5 space-y-3">
      {/* Compact Stacked Kabul / Çekimser / Red Progress Bar */}
      <div className="space-y-2">
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-[var(--color-border)]/50">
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

      {/* Collapsible Trust & Verification Breakdown Accordion */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setIsDetailsOpen((prev) => !prev)}
          aria-expanded={isDetailsOpen}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--color-surface-subtle)]/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--color-accent-secondary-solid)' }}
            />
            <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
              Seviye ve Güven Dağılımı
            </span>
            <span
              className="text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0"
              style={{ color: 'var(--color-accent-secondary-text)' }}
            >
              · {trust.score}/100
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-text-muted)] shrink-0">
            <span className="hidden sm:inline">
              {isDetailsOpen ? 'Gizle' : 'Detayları Gör'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isDetailsOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {isDetailsOpen && (
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/65 space-y-3">
            {/* Summary Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--color-text-muted)] tabular-nums">
              <span>
                Oyların <strong className="text-[var(--color-text-primary)]">%{trust.verifiedSharePct}</strong>’i
                Seviye 3–4 doğrulanmış ·{' '}
                <strong className="text-[var(--color-text-primary)]">%{trust.tcknSharePct}</strong> TCKN
              </span>
              <span
                className="font-semibold"
                style={{ color: 'var(--color-accent-secondary-text)' }}
              >
                {reliabilityLabel}
              </span>
            </div>

            {/* Interactive Result Filter */}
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
                    className={`min-h-[34px] sm:min-h-0 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap truncate text-center ${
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

            {/* 4-Tier Composition Bar */}
            <div className="w-full h-2 rounded-full overflow-hidden flex gap-[2px] bg-[var(--color-border)]/40">
              {tierRows.map((row) => {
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

            {/* Per-Tier Breakdown Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {tierRows.map((row) => {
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

            <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)]">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>
                Doğrulama seviyenizi yükselttiğinizde önceki oylarınız otomatik olarak yeni güven sınıfınıza taşınır.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
