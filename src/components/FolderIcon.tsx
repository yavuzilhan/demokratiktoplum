import React from 'react';

interface FolderIconProps {
  itemsCount?: number;
  isOpen?: boolean;
  size?: 'md' | 'lg';
}

export const FolderIcon: React.FC<FolderIconProps> = ({
  itemsCount = 2,
  isOpen = false,
  size = 'md',
}) => {
  const hasMultipleSheets = itemsCount > 1;
  const hasRichStack = itemsCount >= 4;
  const dimClass = size === 'lg' ? 'w-14 h-12' : 'w-13 h-11';

  return (
    <div
      className={`relative ${dimClass} shrink-0 select-none`}
      aria-hidden="true"
    >
      {/* Folder Top Tab */}
      <div
        className="absolute top-0 left-0 w-5 h-2.5 rounded-t-[6px] transition-colors duration-200"
        style={{ backgroundColor: 'var(--color-folder-back)' }}
      />

      {/* Folder Back Plate */}
      <div
        className="absolute inset-x-0 top-1.5 bottom-0 rounded-[9px] transition-colors duration-200"
        style={{ backgroundColor: 'var(--color-folder-back)' }}
      />

      {/* Inner File Sheet 3 (Deepest - for rich folders) */}
      {hasRichStack && (
        <div
          className={`absolute left-2.5 right-2.5 top-1 bottom-2.5 rounded-[4px] border border-black/10 dark:border-white/10 shadow-2xs transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen
              ? '-translate-y-2 -rotate-6'
              : 'rotate-[-3deg] group-hover:-translate-y-2 group-hover:-rotate-6'
          }`}
          style={{ backgroundColor: 'var(--color-folder-paper)', opacity: 0.85 }}
        />
      )}

      {/* Inner File Sheet 2 (Middle) */}
      {hasMultipleSheets && (
        <div
          className={`absolute left-2 right-2 top-1.5 bottom-2 rounded-[4px] border border-black/10 dark:border-white/10 shadow-2xs transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen
              ? '-translate-y-1.5 rotate-3'
              : 'rotate-[2deg] group-hover:-translate-y-1.5 group-hover:rotate-4'
          }`}
          style={{ backgroundColor: 'var(--color-folder-paper)', opacity: 0.94 }}
        />
      )}

      {/* Inner Primary File Sheet (With miniature document lines & subtle Karar Yeşili accent mark) */}
      <div
        className={`absolute left-1.5 right-1.5 top-2 bottom-1.5 rounded-[5px] border border-black/10 dark:border-white/15 shadow-xs px-1.5 pt-1.5 flex flex-col gap-1 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? '-translate-y-2.5 -rotate-1'
            : 'group-hover:-translate-y-2.5 group-hover:-rotate-2'
        }`}
        style={{ backgroundColor: 'var(--color-folder-paper)' }}
      >
        <div
          className="w-4/5 h-[2px] rounded-full opacity-55"
          style={{ backgroundColor: 'var(--color-accent-solid)' }}
        />
        <div className="w-3/5 h-[2px] rounded-full bg-black/20 dark:bg-black/30" />
      </div>

      {/* Folder Front Cover Flap */}
      <div
        className={`absolute inset-x-0 top-4 bottom-0 rounded-[9px] border-t border-white/70 dark:border-white/15 shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] origin-bottom flex items-center justify-center ${
          isOpen ? 'scale-y-[0.86]' : 'group-hover:scale-y-[0.88]'
        }`}
        style={{ backgroundColor: 'var(--color-folder-front)' }}
      >
        <div className="w-5 h-[2px] rounded-full bg-black/15 dark:bg-white/20 -mt-1" />
      </div>
    </div>
  );
};
