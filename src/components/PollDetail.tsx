import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Vote,
  AlertCircle,
} from 'lucide-react';
import {
  CitizenProfile,
  PollOption,
  Proposal,
  VoteRecord,
  VoteTrustFilter,
} from '../types';
import { PartyLogo } from './PartyLogo';
import { TIER_META } from '../utils/tcknValidator';

interface PollDetailProps {
  poll: Proposal;
  citizen: CitizenProfile;
  userVote?: VoteRecord;
  onBack: () => void;
  onVotePoll: (
    proposalId: string,
    optionId: string
  ) => Promise<{ ok: boolean; warning?: string }>;
  onOpenVerification: () => void;
}

const TRUST_FILTERS: { key: VoteTrustFilter; label: string; shortLabel: string }[] = [
  { key: 'all', label: 'Tüm Oylar (S1–S4)', shortLabel: 'Tümü' },
  { key: 'tier2plus', label: 'Seviye 2+ (Üyeler)', shortLabel: 'S2+' },
  { key: 'tier3plus', label: 'Seviye 3+ (Tel+Mail)', shortLabel: 'S3+' },
  { key: 'tier4only', label: 'Yalnızca S4 (TCKN)', shortLabel: 'S4' },
];

function getOptionVotesByFilter(opt: PollOption, filter: VoteTrustFilter): number {
  const t = opt.votesByTier || { tier1: 0, tier2: 0, tier3: 0, tier4: 0 };
  if (filter === 'tier4only') return t.tier4;
  if (filter === 'tier3plus') return t.tier3 + t.tier4;
  if (filter === 'tier2plus') return t.tier2 + t.tier3 + t.tier4;
  const tierSum = t.tier1 + t.tier2 + t.tier3 + t.tier4;
  return tierSum > 0 ? tierSum : opt.votes || 0;
}

export const PollDetail: React.FC<PollDetailProps> = ({
  poll,
  citizen,
  userVote,
  onBack,
  onVotePoll,
  onOpenVerification,
}) => {
  const [trustFilter, setTrustFilter] = useState<VoteTrustFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'votes' | 'alpha'>('votes');
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [showTrustDetails, setShowTrustDetails] = useState(false);

  const options = Array.isArray(poll?.pollOptions) ? poll.pollOptions : [];

  // Aggregate tier counts across all options
  const tierTotals = useMemo(() => {
    return options.reduce(
      (acc, opt) => {
        const t = opt.votesByTier || { tier1: 0, tier2: 0, tier3: 0, tier4: 0 };
        acc.tier1 += t.tier1;
        acc.tier2 += t.tier2;
        acc.tier3 += t.tier3;
        acc.tier4 += t.tier4;
        return acc;
      },
      { tier1: 0, tier2: 0, tier3: 0, tier4: 0 }
    );
  }, [options]);

  const totalFilteredVotes = useMemo(() => {
    return options.reduce((sum, opt) => sum + getOptionVotesByFilter(opt, trustFilter), 0);
  }, [options, trustFilter]);

  const verifiedSharePct = useMemo(() => {
    const all = tierTotals.tier1 + tierTotals.tier2 + tierTotals.tier3 + tierTotals.tier4;
    if (all === 0) return 100;
    return Math.round(((tierTotals.tier3 + tierTotals.tier4) / all) * 100);
  }, [tierTotals]);

  const userSelectedOption = useMemo(() => {
    if (!userVote?.pollOptionId) return null;
    return options.find((o) => o.id === userVote.pollOptionId) || null;
  }, [options, userVote]);

  const displayedOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = options.map((opt) => {
      const count = getOptionVotesByFilter(opt, trustFilter);
      const pct = totalFilteredVotes > 0 ? (count / totalFilteredVotes) * 100 : 0;
      return { opt, count, pct };
    });

    const filtered = q
      ? list.filter(
          ({ opt }) =>
            opt.label.toLowerCase().includes(q) ||
            (opt.shortName || '').toLowerCase().includes(q)
        )
      : list;

    return [...filtered].sort((a, b) => {
      if (sortMode === 'votes' && a.count !== b.count) {
        return b.count - a.count;
      }
      return a.opt.label.localeCompare(b.opt.label, 'tr');
    });
  }, [options, trustFilter, totalFilteredVotes, searchQuery, sortMode]);

  const topThreeOptions = useMemo(() => {
    if (totalFilteredVotes === 0) return [];
    return [...options]
      .map((opt) => {
        const count = getOptionVotesByFilter(opt, trustFilter);
        return {
          opt,
          count,
          pct: totalFilteredVotes > 0 ? (count / totalFilteredVotes) * 100 : 0,
        };
      })
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }, [options, trustFilter, totalFilteredVotes]);

  const handleCastVote = async (optionId: string) => {
    setWarningMessage(null);
    setVotingOptionId(optionId);
    try {
      const res = await onVotePoll(poll.id, optionId);
      if (!res.ok && res.warning) {
        setWarningMessage(res.warning);
      }
    } finally {
      setVotingOptionId(null);
    }
  };

  if (!poll) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-7 py-3 sm:py-8 space-y-4 sm:space-y-6">
      {/* Sticky Top Back Bar on Mobile */}
      <div className="sticky top-0 z-30 -mx-4 px-4 py-2.5 bg-[var(--color-bg)]/95 backdrop-blur-md border-b border-[var(--color-border)] md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:border-b-0 flex items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-accent-secondary-text)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Arşive Dön</span>
        </button>

        <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-[var(--color-text-muted)] tabular-nums">
          <span>{options.length} Şık</span>
          <span>·</span>
          <span className="text-[var(--color-text-primary)]">
            {totalFilteredVotes.toLocaleString('tr-TR')} Oy
          </span>
        </div>
      </div>

      {/* Poll Header Card */}
      <div className="rounded-2xl border border-[var(--color-border-strong)]/70 bg-[var(--color-surface)] overflow-hidden shadow-xs">
        <div
          className="p-4 sm:p-6 space-y-3"
          style={{
            background:
              'linear-gradient(135deg, color-mix(in srgb, var(--color-accent-secondary) 55%, var(--color-surface)) 0%, var(--color-surface) 68%)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-bold uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--color-accent-secondary-solid)',
                color: '#FFFFFF',
              }}
            >
              <BarChart3 className="w-3 h-3" />
              <span>Anket</span>
            </span>
            <span
              className="font-semibold"
              style={{ color: 'var(--color-accent-text)' }}
            >
              {poll.category}
            </span>
            <span className="text-[var(--color-border-strong)]">·</span>
            <span className="text-[var(--color-text-muted)]">{poll.createdAt}</span>
            <span className="text-[var(--color-border-strong)]">·</span>
            <span
              className="inline-flex items-center gap-1 font-semibold tabular-nums"
              style={{ color: 'var(--color-accent-secondary-text)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>%{verifiedSharePct} Doğrulanmış</span>
            </span>
          </div>

          <h1 className="font-heading font-bold text-xl sm:text-3xl text-[var(--color-text-primary)] leading-tight">
            {poll.title}
          </h1>

          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-3xl">
            {poll.description || poll.summary}
          </p>

          {/* Top 3 Live Leading Snapshot (only when votes exist) */}
          {topThreeOptions.length > 0 && (
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {topThreeOptions.map(({ opt, count, pct }, idx) => (
                <div
                  key={opt.id}
                  className="p-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/90 flex items-center gap-2.5"
                >
                  <span className="text-[11px] font-mono font-bold text-[var(--color-text-muted)] w-4 text-center shrink-0">
                    #{idx + 1}
                  </span>
                  <PartyLogo
                    logoId={opt.logoId}
                    logoUrl={opt.logoUrl}
                    shortName={opt.shortName}
                    label={opt.label}
                    color={opt.color}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--color-text-primary)] truncate">
                      {opt.shortName || opt.label}
                    </div>
                    <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                      %{pct.toFixed(1)} · {count.toLocaleString('tr-TR')} oy
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* User Vote Status Bar */}
        <div className="px-4 sm:px-6 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          {userSelectedOption ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--color-accent-secondary-solid)' }}
              />
              <span className="text-[var(--color-text-secondary)] leading-snug">
                Mevcut tercihiniz:{' '}
                <strong className="text-[var(--color-text-primary)]">
                  {userSelectedOption.label}
                </strong>{' '}
                ({(TIER_META[userVote?.tier || citizen.tier] || TIER_META[1]).shortLabel})
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
              <Vote className="w-4 h-4 shrink-0 text-[var(--color-accent-secondary-text)]" />
              <span>
                Henüz oy kullanmadınız. Aşağıdaki listeden bir seçenek seçerek oyunuzu{' '}
                <strong>Seviye {citizen.tier}</strong> sınıfında kaydedebilirsiniz.
              </span>
            </div>
          )}

          {citizen.tier < 4 && (
            <button
              type="button"
              onClick={onOpenVerification}
              className="text-xs font-semibold text-[var(--color-accent-secondary-text)] hover:underline underline-offset-4 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Oy güvenini Seviye 4’e yükselt →
            </button>
          )}
        </div>
      </div>

      {/* Warning banner (e.g. daily vote change limit) */}
      {warningMessage && (
        <div
          className="p-3.5 rounded-xl border text-xs font-medium flex items-start gap-2.5"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-vote-reject) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--color-vote-reject) 30%, transparent)',
            color: 'var(--color-vote-reject-text)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{warningMessage}</span>
        </div>
      )}

      {/* Trust Filter + Search & Sort Controls */}
      <div className="memleket-card p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
            {TRUST_FILTERS.map((tf) => {
              const active = trustFilter === tf.key;
              return (
                <button
                  key={tf.key}
                  type="button"
                  onClick={() => setTrustFilter(tf.key)}
                  className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer text-center ${
                    active
                      ? 'bg-[var(--color-surface)] text-[var(--color-accent-secondary-text)] shadow-2xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  <span className="sm:hidden">{tf.shortLabel}</span>
                  <span className="hidden sm:inline">{tf.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Parti veya seçenek ara…"
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setSortMode((prev) => (prev === 'votes' ? 'alpha' : 'votes'))}
              className="h-9 px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11.5px] font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0 hover:border-[var(--color-accent-secondary-solid)] transition-colors"
              title="Sıralamayı değiştir"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              <span>{sortMode === 'votes' ? 'Oy Sırası' : 'A–Z'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Options Voting List */}
      <div className="space-y-2.5">
        {displayedOptions.length === 0 ? (
          <div className="memleket-card p-8 text-center text-xs text-[var(--color-text-muted)]">
            Aramanızla eşleşen seçenek bulunamadı.
          </div>
        ) : (
          displayedOptions.map(({ opt, count, pct }) => {
            const isSelected = userVote?.pollOptionId === opt.id;
            const isBusy = votingOptionId === opt.id;
            const barColor = opt.color || 'var(--color-accent-secondary-solid)';

            return (
              <div
                key={opt.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isSelected
                    ? 'border-[var(--color-accent-secondary-solid)] bg-[var(--color-accent-secondary)]/30 shadow-xs'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <div className="p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
                  {/* Party / Option Emblem */}
                  <PartyLogo
                    logoId={opt.logoId}
                    logoUrl={opt.logoUrl}
                    shortName={opt.shortName}
                    label={opt.label}
                    color={opt.color}
                    size="md"
                  />

                  {/* Option Name + Live Bar */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2 flex-wrap">
                        <span className="font-heading font-semibold text-[13.5px] sm:text-[15px] text-[var(--color-text-primary)] leading-snug">
                          {opt.label}
                        </span>
                        {opt.shortName && opt.shortName.toLowerCase() !== opt.label.toLowerCase() && (
                          <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-[var(--color-text-secondary)] shrink-0">
                            {opt.shortName}
                          </span>
                        )}
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <span className="font-heading font-bold text-sm sm:text-base text-[var(--color-text-primary)]">
                          %{pct.toFixed(1)}
                        </span>
                        <span className="hidden sm:inline text-[11px] text-[var(--color-text-muted)] ml-1.5">
                          ({count.toLocaleString('tr-TR')} oy)
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full h-2 rounded-full bg-[var(--color-surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(count > 0 ? 1.5 : 0, pct))}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>

                    <div className="sm:hidden text-[11px] text-[var(--color-text-muted)] tabular-nums">
                      {count.toLocaleString('tr-TR')} oy
                    </div>
                  </div>

                  {/* Vote CTA */}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleCastVote(opt.id)}
                    className={`shrink-0 h-9 sm:h-10 px-3 sm:px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 ${
                      isSelected
                        ? 'bg-[var(--color-accent-secondary-solid)] text-white'
                        : 'border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] hover:bg-[var(--color-accent-secondary-solid)] hover:text-white hover:border-transparent'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Seçiminiz</span>
                      </>
                    ) : (
                      <span>{isBusy ? '…' : userSelectedOption ? 'Değiştir' : 'Oy Ver'}</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Collapsible Tier Distribution Footer */}
      <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTrustDetails((prev) => !prev)}
          aria-expanded={showTrustDetails}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
          style={{
            backgroundColor:
              'color-mix(in srgb, var(--color-text-primary) 7%, var(--color-surface))',
          }}
        >
          <span>Kademeli Doğrulama Oy Dağılımı (S1–S4)</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              showTrustDetails ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showTrustDetails && (
          <div className="p-4 border-t border-[var(--color-border)] grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
            {(
              [
                { label: 'S1 · Misafir', count: tierTotals.tier1 },
                { label: 'S2 · E-posta', count: tierTotals.tier2 },
                { label: 'S3 · Tel + Mail', count: tierTotals.tier3 },
                { label: 'S4 · TCKN SHA-256', count: tierTotals.tier4 },
              ] as const
            ).map((row) => (
              <div
                key={row.label}
                className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/60"
              >
                <div className="text-[11px] text-[var(--color-text-muted)]">{row.label}</div>
                <div className="font-heading font-bold text-base text-[var(--color-text-primary)] mt-0.5">
                  {row.count.toLocaleString('tr-TR')} oy
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
