import React from 'react';
import { ChevronRight, ShieldCheck } from 'lucide-react';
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
  const approval = proposal.approvalRate;
  const reject = Math.max(0, Math.round((100 - approval) * 0.4));
  const abstain = Math.max(0, 100 - approval - reject);

  return (
    <button
      type="button"
      onClick={() => onSelect(proposal)}
      className="group memleket-card w-full text-left px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 hover:-translate-y-[1px] hover:border-[var(--color-accent-secondary-border)] hover:shadow-md transition-all duration-200 cursor-pointer"
    >
      {/* Left: Animated Layered Folder Icon + Metadata */}
      <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
        <div className="pt-0.5 sm:pt-0 shrink-0">
          <FolderIcon itemsCount={proposal.itemsCount} />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] sm:text-xs">
            <span
              className="font-semibold"
              style={{ color: 'var(--color-accent-text)' }}
            >
              {proposal.category}
            </span>
            <span className="text-[var(--color-border-strong)]">·</span>
            <span className="text-[var(--color-text-muted)] tabular-nums">
              {proposal.itemsCount} Madde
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

      {/* Right: Stacked Approval Distribution & Folder CTA */}
      <div className="flex items-center justify-between lg:justify-end gap-4 sm:gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--color-border)] lg:pl-6 shrink-0">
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

        <div className="inline-flex items-center gap-1 text-[13px] sm:text-[13.5px] font-semibold text-[var(--color-text-muted)] group-hover:text-[var(--color-accent-secondary-text)] transition-colors whitespace-nowrap shrink-0">
          <span>Klasörü Aç</span>
          <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </div>
      </div>
    </button>
  );
};
