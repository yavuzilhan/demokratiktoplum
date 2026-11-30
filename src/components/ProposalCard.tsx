import React from 'react';
import { BarChart3, ChevronRight, ShieldCheck } from 'lucide-react';
import { Proposal } from '../types';
import { FolderIcon } from './FolderIcon';

interface ProposalCardProps {
  proposal: Proposal;
  verifiedSharePct?: number;
  onSelect: (proposal: Proposal) => void;
}

export const ProposalCard: React.FC<ProposalCardProps> = ({
  proposal,
  verifiedSharePct = 75,
  onSelect,
}) => {
  const isPoll = proposal.kind === 'poll';
  const pollOptions = proposal.pollOptions || [];
  const leadingOption = isPoll
    ? [...pollOptions].sort((a, b) => b.votes - a.votes)[0]
    : undefined;
  const leadingPct =
    isPoll && leadingOption && proposal.totalVotes > 0
      ? Math.round((leadingOption.votes / proposal.totalVotes) * 100)
      : 0;

  const approval = proposal.approvalRate;
  const reject = Math.max(0, Math.round((100 - approval) * 0.4));
  const abstain = Math.max(0, 100 - approval - reject);

  return (
    <button
      type="button"
      onClick={() => onSelect(proposal)}
      className="group memleket-card w-full text-left px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 hover:-translate-y-[1px] hover:border-[var(--color-accent-secondary-border)] hover:shadow-md transition-all duration-200 cursor-pointer"
    >
      {/* Left: Folder or Poll Icon + Metadata */}
      <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
        <div className="pt-0.5 sm:pt-0 shrink-0">
          {isPoll ? (
            <div
              className="w-12 h-11 rounded-xl flex flex-col items-center justify-center border shadow-2xs"
              style={{
                backgroundColor: 'var(--color-accent-secondary)',
                borderColor: 'var(--color-accent-secondary-border)',
                color: 'var(--color-accent-secondary-text)',
              }}
            >
              <BarChart3 className="w-5 h-5" />
            </div>
          ) : (
            <FolderIcon itemsCount={proposal.itemsCount} />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] sm:text-xs">
            {isPoll && (
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--color-accent-secondary-solid)',
                  color: '#FFFFFF',
                }}
              >
                Anket
              </span>
            )}
            <span
              className="font-semibold"
              style={{ color: 'var(--color-accent-text)' }}
            >
              {proposal.category}
            </span>
            <span className="text-[var(--color-border-strong)]">·</span>
            <span className="text-[var(--color-text-muted)] tabular-nums">
              {isPoll ? `${pollOptions.length || proposal.itemsCount} Şık` : `${proposal.itemsCount} Madde`}
            </span>
            <span className="text-[var(--color-border-strong)]">·</span>
            <span className="text-[var(--color-text-muted)] tabular-nums">
              {proposal.totalVotes.toLocaleString('tr-TR')} Oy
            </span>
            <span className="text-[var(--color-border-strong)]">·</span>
            <span
              className="inline-flex items-center gap-1 font-medium tabular-nums"
              style={{ color: 'var(--color-accent-secondary-text)' }}
              title="Seviye 3 ve Seviye 4 doğrulanmış kullanıcı oylarının oranı"
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>%{verifiedSharePct} Doğrulanmış</span>
            </span>
            {proposal.status === 'pending' && (
              <>
                <span className="text-[var(--color-border-strong)]">·</span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  Onay Bekliyor
                </span>
              </>
            )}
          </div>

          <h3 className="font-heading font-semibold text-[15.5px] sm:text-[17px] text-[var(--color-text-primary)] leading-snug group-hover:text-[var(--color-accent-text)] transition-colors">
            {proposal.title}
          </h3>

          <p className="text-[13px] sm:text-[13.5px] text-[var(--color-text-muted)] line-clamp-2 sm:line-clamp-1 leading-relaxed">
            {proposal.summary}
          </p>
        </div>
      </div>

      {/* Right: Poll Leading Option OR Proposal Approval Distribution + CTA */}
      <div className="flex items-center justify-between lg:justify-end gap-4 sm:gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--color-border)] lg:pl-6 shrink-0">
        {isPoll ? (
          <div className="flex-1 max-w-[190px] sm:w-44 sm:flex-initial space-y-1.5">
            {proposal.totalVotes > 0 && leadingOption ? (
              <>
                <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span className="text-[var(--color-text-muted)] truncate">
                    Önde: <strong className="text-[var(--color-text-primary)]">{leadingOption.shortName || leadingOption.label}</strong>
                  </span>
                  <span className="font-bold text-sm text-[var(--color-text-primary)] shrink-0">
                    %{leadingPct}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--color-surface-subtle)]">
                  <div
                    className="h-full transition-all duration-500 rounded-full"
                    style={{
                      width: `${Math.max(4, leadingPct)}%`,
                      backgroundColor: leadingOption.color || 'var(--color-accent-secondary-solid)',
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[var(--color-accent-secondary-text)]">
                  Canlı Oylama Açık
                </div>
                <div className="text-[11px] text-[var(--color-text-muted)]">
                  İlk oyu siz kullanın
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 max-w-[180px] sm:w-44 sm:flex-initial space-y-1.5">
            <div className="flex items-baseline justify-between text-xs tabular-nums">
              <span className="text-[var(--color-text-muted)]">Kabul</span>
              <span className="font-bold text-sm text-[var(--color-text-primary)]">
                %{approval}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-[var(--color-surface-subtle)]">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${approval}%`, backgroundColor: 'var(--color-vote-accept)' }}
              />
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${abstain}%`, backgroundColor: 'var(--color-vote-abstain)' }}
              />
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${reject}%`, backgroundColor: 'var(--color-vote-reject)' }}
              />
            </div>
          </div>
        )}

        <div className="inline-flex items-center gap-1 text-[13px] sm:text-[13.5px] font-semibold text-[var(--color-text-muted)] group-hover:text-[var(--color-accent-secondary-text)] transition-colors whitespace-nowrap shrink-0">
          <span>{isPoll ? 'Anketi Aç' : 'Klasörü Aç'}</span>
          <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </div>
      </div>
    </button>
  );
};
