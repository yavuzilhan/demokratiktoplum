/**
 * DEMOKRATİK TOPLUM - MERKEZİ TEMA VE RENK YAPILANDIRMASI (src/themeConfig.ts)
 *
 * Editoryal Arşiv Tasarım Sistemi (2 Disiplinli Aksan):
 * - Sıcak kâğıt (#F7F7F4) / koyu orman grafit (#0F1210) zemin
 * - 1. Aksan — Karar Yeşili (#166B45 / #5CC08D): Kabul oyu, doğrulama, karar
 * - 2. Aksan — Kurum Laciverti (#1D3F7A / #8FB0E8): Klasörler, kurumsal gezinme, bilgi
 * - Red oyu için yalnızca kısıtlı bordomsu kırmızı (#AC2F3E / #E5808E)
 */

export interface ThemeColors {
  id: string;
  name: string;
  mode: 'light' | 'dark';

  // 1. Ana Eylem Butonu (Mürekkep)
  primary: string;
  primaryHover: string;
  primaryLight: string;
  primaryText: string;

  // 2. İki Disiplinli Aksan Rengi
  // Kurum Laciverti (Klasörler, sol panel, sekme odakları, kurumsal aksan)
  accent: string;
  accentHover: string;
  accentText: string;
  accentBorder: string;
  accentSolid: string;

  // Karar Yeşili (Onay, kabul oyu, doğrulama, çekül noktası)
  accentSecondary: string;
  accentSecondaryText: string;
  accentSecondaryBorder: string;
  accentSecondarySolid: string;

  // 3. Klasör İkonu Katman Renkleri
  folderBack: string;
  folderFront: string;
  folderPaper: string;

  // 4. Zemin ve Yüzey Renkleri
  background: string;
  surface: string;
  surfaceSubtle: string;
  searchBg: string;

  // 5. Kenarlıklar
  border: string;
  borderStrong: string;

  // 6. Tipografi
  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  // 7. Oylama Renkleri
  voteAccept: string;
  voteAcceptText: string;
  voteReject: string;
  voteRejectText: string;
  voteAbstain: string;
  voteAbstainText: string;
}

// 1. AÇIK ARŞİV TEMASI (Sıcak Kâğıt + Karar Yeşili & Kurum Laciverti)
export const LIGHT_THEME: ThemeColors = {
  id: 'theme-light',
  name: 'Açık Arşiv (Karar Yeşili & Kurum Laciverti)',
  mode: 'light',

  primary: '#141614',
  primaryHover: '#000000',
  primaryLight: '#F2F2EC',
  primaryText: '#F7F7F4',

  // Kurum Laciverti (2. Aksan — Klasör / Kurum / Bilgi)
  accent: '#E7ECF5',
  accentHover: '#D8E2F2',
  accentText: '#122A54',
  accentBorder: '#C3CEE2',
  accentSolid: '#1D3F7A',

  // Karar Yeşili (1. Aksan — Karar / Oy / Doğrulama)
  accentSecondary: '#E4EFE7',
  accentSecondaryText: '#0D4A2F',
  accentSecondaryBorder: '#BFDDC9',
  accentSecondarySolid: '#166B45',

  // Klasör İkonu Katmanları (Kurum Laciverti tonlamasıyla sıcak arşiv uyumu)
  folderBack: '#B8C8E0',
  folderFront: '#DCE5F4',
  folderPaper: '#FFFFFF',

  // Zeminler (Sıcak kâğıt dokusu)
  background: '#F7F7F4',
  surface: '#FFFFFF',
  surfaceSubtle: '#F2F2EC',
  searchBg: '#FFFFFF',

  // Kenarlıklar
  border: '#E5E5DD',
  borderStrong: '#CBCBC0',

  // Tipografi
  textPrimary: '#141614',
  textSecondary: '#575C55',
  textMuted: '#858A82',

  // Oylama Renkleri
  voteAccept: '#166B45',
  voteAcceptText: '#0D4A2F',
  voteReject: '#AC2F3E',
  voteRejectText: '#8E1F2D',
  voteAbstain: '#D6D8D0',
  voteAbstainText: '#494E48',
};

// 2. KOYU ARŞİV TEMASI (Derin Mürekkep + Aydınlık Yeşil & Kurum Laciverti)
export const DARK_THEME: ThemeColors = {
  id: 'theme-dark',
  name: 'Koyu Arşiv (Karar Yeşili & Kurum Laciverti)',
  mode: 'dark',

  primary: '#ECEFEA',
  primaryHover: '#FFFFFF',
  primaryLight: '#222823',
  primaryText: '#0F1210',

  // Kurum Laciverti (Koyu tema)
  accent: 'rgba(143, 176, 232, 0.14)',
  accentHover: 'rgba(143, 176, 232, 0.22)',
  accentText: '#B9CDF2',
  accentBorder: 'rgba(143, 176, 232, 0.34)',
  accentSolid: '#8FB0E8',

  // Karar Yeşili (Koyu tema)
  accentSecondary: 'rgba(92, 192, 141, 0.14)',
  accentSecondaryText: '#8FDDB4',
  accentSecondaryBorder: 'rgba(92, 192, 141, 0.32)',
  accentSecondarySolid: '#5CC08D',

  // Klasör İkonu Katmanları
  folderBack: '#273854',
  folderFront: '#344A6E',
  folderPaper: '#ECEFEA',

  // Zeminler
  background: '#0F1210',
  surface: '#161A17',
  surfaceSubtle: '#1E241F',
  searchBg: '#161A17',

  // Kenarlıklar
  border: '#262C27',
  borderStrong: '#38403A',

  // Tipografi
  textPrimary: '#ECEFEA',
  textSecondary: '#A6ADA4',
  textMuted: '#767D76',

  // Oylama Renkleri
  voteAccept: '#5CC08D',
  voteAcceptText: '#8FDDB4',
  voteReject: '#E5808E',
  voteRejectText: '#F4B0BA',
  voteAbstain: '#39403A',
  voteAbstainText: '#D2D7D0',
};

export const DEFAULT_THEME: ThemeColors = LIGHT_THEME;

export const THEME_PRESETS: ThemeColors[] = [LIGHT_THEME, DARK_THEME];

/**
 * CSS Değişkenlerini DOM root'una uygular.
 */
export function applyThemeToDOM(theme: ThemeColors) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.dataset.theme = theme.mode;
  if (theme.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--color-primary', theme.primary);
  root.style.setProperty('--color-primary-hover', theme.primaryHover);
  root.style.setProperty('--color-primary-light', theme.primaryLight);
  root.style.setProperty('--color-primary-text', theme.primaryText);

  root.style.setProperty('--color-accent', theme.accent);
  root.style.setProperty('--color-accent-hover', theme.accentHover);
  root.style.setProperty('--color-accent-text', theme.accentText);
  root.style.setProperty('--color-accent-border', theme.accentBorder);
  root.style.setProperty('--color-accent-solid', theme.accentSolid);

  root.style.setProperty('--color-accent-secondary', theme.accentSecondary);
  root.style.setProperty('--color-accent-secondary-text', theme.accentSecondaryText);
  root.style.setProperty('--color-accent-secondary-border', theme.accentSecondaryBorder);
  root.style.setProperty('--color-accent-secondary-solid', theme.accentSecondarySolid);

  root.style.setProperty('--color-folder-back', theme.folderBack);
  root.style.setProperty('--color-folder-front', theme.folderFront);
  root.style.setProperty('--color-folder-paper', theme.folderPaper);

  root.style.setProperty('--color-bg', theme.background);
  root.style.setProperty('--color-surface', theme.surface);
  root.style.setProperty('--color-surface-subtle', theme.surfaceSubtle);
  root.style.setProperty('--color-search-bg', theme.searchBg);

  root.style.setProperty('--color-border', theme.border);
  root.style.setProperty('--color-border-strong', theme.borderStrong);

  root.style.setProperty('--color-text-primary', theme.textPrimary);
  root.style.setProperty('--color-text-secondary', theme.textSecondary);
  root.style.setProperty('--color-text-muted', theme.textMuted);

  root.style.setProperty('--color-vote-accept', theme.voteAccept);
  root.style.setProperty('--color-vote-accept-text', theme.voteAcceptText);
  root.style.setProperty('--color-vote-reject', theme.voteReject);
  root.style.setProperty('--color-vote-reject-text', theme.voteRejectText);
  root.style.setProperty('--color-vote-abstain', theme.voteAbstain);
  root.style.setProperty('--color-vote-abstain-text', theme.voteAbstainText);
}
