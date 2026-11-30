import React, { useEffect, useState } from 'react';

interface PartyLogoProps {
  logoId?: string;
  logoUrl?: string;
  shortName?: string;
  label?: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | number;
  className?: string;
}

const SIZE_PX: Record<'xs' | 'sm' | 'md' | 'lg', number> = {
  xs: 20,
  sm: 32,
  md: 40,
  lg: 48,
};

function resolveSizePx(size?: string | number): number {
  if (typeof size === 'number' && Number.isFinite(size) && size > 0) {
    return Math.round(size);
  }
  if (typeof size === 'string' && size in SIZE_PX) {
    return SIZE_PX[size as keyof typeof SIZE_PX];
  }
  return SIZE_PX.md;
}

function getMonogram(shortName: string | undefined, label: string): string {
  const source = (shortName || label).trim();
  const compact = source.replace(/\s+Partisi$/i, '').replace(/\s+Parti$/i, '').trim();
  if (compact.length <= 4) return compact.toUpperCase();
  const words = compact.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  return compact.slice(0, 3).toUpperCase();
}

/**
 * Türkiye'deki aktif siyasi partiler için net, dış bağlantısız (kırılmaz) vektörel amblemler
 * ve özel anket şıkları için harici logoUrl + renkli monogram desteği.
 */
export const PartyLogo: React.FC<PartyLogoProps> = ({
  logoId,
  logoUrl,
  shortName,
  label = '',
  color = '#166B45',
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanLogoUrl = (logoUrl || '').trim();
  const displayLabel = label || shortName || '';

  useEffect(() => {
    setImgFailed(false);
  }, [cleanLogoUrl]);

  const px = resolveSizePx(size);
  const radiusClass = px <= 24 ? 'rounded-md' : px <= 34 ? 'rounded-lg' : 'rounded-xl';
  const fontSizePx = px <= 22 ? 7 : px <= 34 ? 9 : px <= 42 ? 10 : 12;
  const sizeStyle: React.CSSProperties = {
    width: `${px}px`,
    height: `${px}px`,
    minWidth: `${px}px`,
    minHeight: `${px}px`,
    fontSize: `${fontSizePx}px`,
  };
  const boxClass = `${radiusClass} shrink-0 flex items-center justify-center overflow-hidden border select-none ${className}`;

  if (cleanLogoUrl && !imgFailed) {
    return (
      <div
        className={`${boxClass} bg-white`}
        style={{ ...sizeStyle, borderColor: 'var(--color-border)' }}
        title={displayLabel}
      >
        <img
          src={cleanLogoUrl}
          alt={displayLabel}
          className="w-full h-full object-contain p-0.5"
          onError={() => setImgFailed(true)}
          loading="lazy"
        />
      </div>
    );
  }

  // Authentic geometric SVG emblems for major & recognizable YSK parties
  switch (logoId) {
    case 'akp':
      // Ampul ve 7 ışık huzmesi (Turuncu / Beyaz)
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#F58220', borderColor: '#D96B0B' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <g stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round">
              <line x1="20" y1="4.5" x2="20" y2="8.5" />
              <line x1="10.5" y1="8" x2="13.2" y2="10.8" />
              <line x1="29.5" y1="8" x2="26.8" y2="10.8" />
              <line x1="6.5" y1="16.5" x2="10.5" y2="16.5" />
              <line x1="29.5" y1="16.5" x2="33.5" y2="16.5" />
              <line x1="10" y1="24.5" x2="12.8" y2="22.5" />
              <line x1="30" y1="24.5" x2="27.2" y2="22.5" />
            </g>
            <path
              d="M20 11.5a7 7 0 0 0-4.2 12.6c.7.6 1.2 1.4 1.3 2.4h5.8c.1-1 .6-1.8 1.3-2.4A7 7 0 0 0 20 11.5Z"
              fill="#FFFFFF"
            />
            <rect x="16.8" y="28.2" width="6.4" height="2" rx="1" fill="#1F2937" />
            <rect x="17.8" y="31.2" width="4.4" height="2" rx="1" fill="#1F2937" />
          </svg>
        </div>
      );

    case 'chp':
      // Altı Ok (Kırmızı zemin üzerinde 6 beyaz ok)
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#E30A17', borderColor: '#B80812' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <g stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <line x1="8" y1="32" x2="16" y2="9" />
              <line x1="8" y1="32" x2="21.5" y2="10" />
              <line x1="8" y1="32" x2="26.5" y2="12.5" />
              <line x1="8" y1="32" x2="30.5" y2="16.5" />
              <line x1="8" y1="32" x2="32.5" y2="21.5" />
              <line x1="8" y1="32" x2="33" y2="27" />
            </g>
            <g fill="#FFFFFF">
              <polygon points="16.4,7 13.8,10.6 17.6,11.2" />
              <polygon points="22.4,8.2 19.2,11.2 22.8,12.5" />
              <polygon points="27.6,11 24.1,13.1 27.2,15.1" />
              <polygon points="31.9,15.3 28.2,16.5 30.8,19.1" />
              <polygon points="34.1,20.9 30.2,21.1 32.1,24.1" />
              <polygon points="34.8,26.9 30.9,26.2 32.1,29.5" />
            </g>
          </svg>
        </div>
      );

    case 'mhp':
      // Üç Hilal (Kırmızı zemin üzerinde 3 beyaz hilal)
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#CC0000', borderColor: '#9E0000' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            {[
              { cx: 13.5, cy: 13.5 },
              { cx: 26.5, cy: 13.5 },
              { cx: 20, cy: 26.2 },
            ].map((c, idx) => (
              <path
                key={idx}
                d={`M ${c.cx + 3.8} ${c.cy - 3.6} A 5.2 5.2 0 1 0 ${c.cx + 3.8} ${c.cy + 3.6} A 3.9 3.9 0 1 1 ${c.cx + 3.8} ${c.cy - 3.6} Z`}
                fill="#FFFFFF"
              />
            ))}
          </svg>
        </div>
      );

    case 'iyi':
      // Turkuaz zemin üzerinde sarı güneş ve IYI vurgusu
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#00A3E0', borderColor: '#0082B3' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <g stroke="#FFD43B" strokeWidth="2.3" strokeLinecap="round">
              <line x1="20" y1="4.5" x2="20" y2="9.5" />
              <line x1="20" y1="30.5" x2="20" y2="35.5" />
              <line x1="4.5" y1="20" x2="9.5" y2="20" />
              <line x1="30.5" y1="20" x2="35.5" y2="20" />
              <line x1="9" y1="9" x2="12.5" y2="12.5" />
              <line x1="27.5" y1="27.5" x2="31" y2="31" />
              <line x1="31" y1="9" x2="27.5" y2="12.5" />
              <line x1="12.5" y1="27.5" x2="9" y2="31" />
            </g>
            <circle cx="20" cy="20" r="7.4" fill="#FFD43B" />
            <text
              x="20"
              y="22.8"
              textAnchor="middle"
              fill="#00668F"
              fontSize="7.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              İYİ
            </text>
          </svg>
        </div>
      );

    case 'dem':
      // Mor zemin üzerinde sarı-yeşil yaşam ağacı / güneş çemberi
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#7B2D8E', borderColor: '#5D1E6D' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <circle cx="20" cy="18" r="9.5" fill="none" stroke="#FACC15" strokeWidth="2.4" strokeDasharray="3.2 2.2" />
            <circle cx="20" cy="18" r="5" fill="#22C55E" />
            <path d="M20 23v9M15 28c2.2-1 3.8-1 5-1s2.8 0 5 1" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      );

    case 'yrp':
      // Bordo-kırmızı zemin üzerinde hilal ve başak
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#9B111E', borderColor: '#780C16' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M25.5 11.5A10 10 0 1 0 25.5 28.5A7.6 7.6 0 1 1 25.5 11.5Z"
              fill="#FFFFFF"
            />
            <path
              d="M25 11v18M25 15l4-2.5M25 19l4.2-2.2M25 23l3.8-2M25 15l-3.5-2.5M25 19l-3.8-2.2"
              stroke="#FCD34D"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case 'zafer':
      // Koyu kırmızı zemin üzerinde meşale ve yıldız
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#A31621', borderColor: '#7A0E17' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M20 6c3.5 3.8 5 6.8 3.6 10.5-.7 1.8-2.1 2.7-3.6 2.7s-2.9-.9-3.6-2.7C15 12.8 16.5 9.8 20 6Z"
              fill="#FDE047"
            />
            <path d="M15.5 21h9l-2 12h-5l-2-12Z" fill="#FFFFFF" />
            <rect x="14.5" y="19.5" width="11" height="2.4" rx="1.2" fill="#FFFFFF" />
          </svg>
        </div>
      );

    case 'anahtar':
      // Lacivert zemin üzerinde altın anahtar amblemi
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#0E4C7A', borderColor: '#093657' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <circle cx="14.5" cy="20" r="6" fill="none" stroke="#FBBF24" strokeWidth="2.8" />
            <path d="M20.5 20h12.5M28 20v4.5M32 20v3.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'tip':
      // Kırmızı zemin üzerinde çark, başak ve yıldız
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#B71C1C', borderColor: '#8E1414' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <circle cx="20" cy="20" r="10.5" fill="none" stroke="#FDE047" strokeWidth="2.4" strokeDasharray="3.8 2.4" />
            <polygon
              points="20,10.5 22.4,17 29.2,17 23.7,21 25.8,27.5 20,23.6 14.2,27.5 16.3,21 10.8,17 17.6,17"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    case 'bbp':
      // Kırmızı zemin üzerinde hilal ve gül
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#D32F2F', borderColor: '#A32020' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M25 10.5A10.2 10.2 0 1 0 25 29.5A7.6 7.6 0 1 1 25 10.5Z"
              fill="#FFFFFF"
            />
            <circle cx="24" cy="20" r="4.3" fill="#FCA5A5" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="24" cy="20" r="1.6" fill="#FFFFFF" />
          </svg>
        </div>
      );

    case 'saadet':
      // Kırmızı zemin üzerinde hilal ve 5 yıldız
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#D91A21', borderColor: '#AA1217' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M25.5 11A9.8 9.8 0 1 0 25.5 29A7.4 7.4 0 1 1 25.5 11Z"
              fill="#FFFFFF"
            />
            <circle cx="23.5" cy="14" r="1.5" fill="#FFFFFF" />
            <circle cx="27.5" cy="16.2" r="1.5" fill="#FFFFFF" />
            <circle cx="29" cy="20" r="1.5" fill="#FFFFFF" />
            <circle cx="27.5" cy="23.8" r="1.5" fill="#FFFFFF" />
            <circle cx="23.5" cy="26" r="1.5" fill="#FFFFFF" />
          </svg>
        </div>
      );

    case 'deva':
      // Mavi zemin üzerinde beyaz su damlası / fidan
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#0069A7', borderColor: '#004E7D' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M20 7C14 14.5 11 19.5 11 24a9 9 0 0 0 18 0c0-4.5-3-9.5-9-17Z"
              fill="#FFFFFF"
            />
            <path
              d="M20 15.5c-2.6 3.5-3.8 6-3.8 8.3a3.8 3.8 0 0 0 7.6 0c0-2.3-1.2-4.8-3.8-8.3Z"
              fill="#0069A7"
            />
          </svg>
        </div>
      );

    case 'gelecek':
      // Yeşil zemin üzerinde beyaz çınar yaprağı
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#2E7D32', borderColor: '#1E5B22' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M20 7l3 7 6.5-2.5-3 6.8 5.5 3.2-6.5 2.5 1 4.5-6.5-2.2-6.5 2.2 1-4.5L8 21.5l5.5-3.2-3-6.8L17 14l3-7Z"
              fill="#FFFFFF"
            />
            <line x1="20" y1="26" x2="20" y2="34" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'hudapar':
      // Yeşil zemin üzerinde açık kitap ve yükselen güneş
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#007A3D', borderColor: '#005A2C' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path d="M12 20a8 8 0 0 1 16 0" fill="#FDE047" />
            <path
              d="M8 22.5c4.5-1.5 8.5-.5 12 1.8 3.5-2.3 7.5-3.3 12-1.8v7c-4.5-1.4-8.5-.3-12 1.8-3.5-2.1-7.5-3.2-12-1.8v-7Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    case 'dsp':
      // Mavi zemin üzerinde beyaz güvercin silueti
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#009FE3', borderColor: '#007AB0' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path
              d="M9 24c4.5-1 7-4 9-9 2.5 3 5.5 4.2 12 3-2.5 3-5.2 4.8-8.2 5.4 3.5 1.2 6.2 3.2 8.2 5.6-6.2-.8-10.2-2.2-13.2-4.6-2.8 2-5.5 2.4-7.8-.4Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    case 'dp':
    case 'dyp':
      // Kırat / Kalkan amblemi
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: color, borderColor: 'rgba(0,0,0,0.22)' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <circle cx="20" cy="20" r="12.5" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.85" />
            <text
              x="20"
              y="24"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {logoId === 'dp' ? 'DP' : 'DYP'}
            </text>
          </svg>
        </div>
      );

    case 'emep':
    case 'tkp':
    case 'tkh':
    case 'hkp':
    case 'vatan':
      // Yıldız + başak / çark amblemi
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: color, borderColor: 'rgba(0,0,0,0.25)' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <polygon
              points="20,6.5 22.8,14.5 31.2,14.5 24.4,19.4 27,27.4 20,22.5 13,27.4 15.6,19.4 8.8,14.5 17.2,14.5"
              fill="#FDE047"
            />
            <text
              x="20"
              y="34.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="7"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              {getMonogram(shortName, label)}
            </text>
          </svg>
        </div>
      );

    case 'sol':
      // Mor zemin üzerinde yıldız
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#6D28D9', borderColor: '#5B21B6' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <polygon
              points="20,7 22.8,15.5 31.8,15.5 24.5,20.8 27.2,29.5 20,24.2 12.8,29.5 15.5,20.8 8.2,15.5 17.2,15.5"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );

    case 'anap':
      // Sarı-altın zemin üzerinde petek / dünya motifi
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#E09F1F', borderColor: '#B57D12' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <polygon points="20,7 30,13 30,27 20,33 10,27 10,13" fill="none" stroke="#141614" strokeWidth="2.3" />
            <text
              x="20"
              y="22.8"
              textAnchor="middle"
              fill="#141614"
              fontSize="7.8"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              ANAP
            </text>
          </svg>
        </div>
      );

    case 'btp':
      // Kırmızı zemin üzerinde hilal-yıldız + BTP
      return (
        <div
          className={boxClass}
          style={{ ...sizeStyle, backgroundColor: '#B71C1C', borderColor: '#8E1414' }}
          title={label}
        >
          <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
            <path d="M22 8.5A8.5 8.5 0 1 0 22 24A6.5 6.5 0 1 1 22 8.5Z" fill="#FFFFFF" />
            <circle cx="24" cy="16.2" r="2.2" fill="#FDE047" />
            <text x="20" y="34" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900" fontFamily="sans-serif">
              BTP
            </text>
          </svg>
        </div>
      );

    default: {
      // Crisp heraldic shield/badge monogram using each party's or option's real brand color
      const monogram = getMonogram(shortName, displayLabel);
      return (
        <div
          className={boxClass}
          style={{
            ...sizeStyle,
            backgroundColor: color,
            borderColor: 'rgba(0,0,0,0.18)',
            color: '#FFFFFF',
          }}
          title={displayLabel}
        >
          <div className="relative w-full h-full flex items-center justify-center">
            {px >= 28 && (
              <span
                className="absolute inset-0.5 rounded-md border border-white/25 pointer-events-none"
                aria-hidden="true"
              />
            )}
            <span className="font-heading font-extrabold tracking-tight leading-none text-white drop-shadow-xs">
              {monogram}
            </span>
          </div>
        </div>
      );
    }
  }
};
