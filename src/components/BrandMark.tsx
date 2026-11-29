import React from 'react';

interface BrandMarkProps {
  size?: number;
  simplified?: boolean;
  finialColor?: string;
  className?: string;
}

/**
 * demokratiktoplum · Terazi Markı
 * İki kefesiyle eşitliği, dik duruşuyla tarafsızlığı,
 * tepesindeki çekül noktası ile "bir kişi, bir oy" ilkesini simgeler.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 26,
  simplified = false,
  finialColor = 'var(--color-accent-secondary-solid)',
  className = '',
}) => {
  const strokeWidth = simplified ? 2.4 : 2;
  const finialRadius = simplified ? 2 : 1.7;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="4.2" r={finialRadius} stroke="none" style={{ fill: finialColor }} />
      <path d="M16 6.6v18" />
      <path d="M6.5 9.4h19" />
      <path d="M6.5 9.4l-3.1 6.2m3.1-6.2l3.1 6.2" />
      <path d="M2.6 15.6a3.9 3.9 0 0 0 7.8 0" />
      <path d="M25.5 9.4l-3.1 6.2m3.1-6.2l3.1 6.2" />
      <path d="M21.6 15.6a3.9 3.9 0 0 0 7.8 0" />
      <path d="M11 24.6h10" />
      {!simplified && <path d="M13.4 27.6h5.2" />}
    </svg>
  );
};

interface BrandLockupProps {
  small?: boolean;
  className?: string;
}

export const BrandLockup: React.FC<BrandLockupProps> = ({ small = false, className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark
        size={small ? 20 : 25}
        simplified={small}
        className="text-[var(--color-text-primary)] shrink-0"
      />
      <span
        className={`font-heading tracking-tight text-[var(--color-text-primary)] ${
          small ? 'text-sm font-semibold' : 'text-base sm:text-[17px] font-bold'
        }`}
      >
        demokratik
        <em className="not-italic font-medium text-[var(--color-text-muted)]">toplum</em>
      </span>
    </span>
  );
};
