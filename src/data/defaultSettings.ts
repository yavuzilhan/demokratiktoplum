import { AppSettings } from '../types';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  categories: [
    'Anayasa & Hukuk',
    'Eğitim & Bilim',
    'Dijital Haklar & Teknoloji',
    'Çevre & Kent',
    'Ekonomi & İstihdam',
    'Sağlık & Sosyal Politikalar',
    'Kültür & Sanat',
  ],
  defaultTags: [
    'Anayasa',
    'Şeffaflık',
    'Temel Haklar',
    'Demokrasi',
    'ToplumsalKatılım',
  ],
  platformSubtitle: 'Katılımcı Demokrasi Arşivi · 4 Kademeli Güven Protokolü',
  heroDescription:
    'Her öneri dosyası, ilgili kanun ve anayasa maddelerini klasör düzeninde sunar. Bir klasörü açarak maddeleri inceleyebilir, kademeli doğrulama güvencesiyle oy verebilir ve alternatif metin önerebilirsiniz.',
  tier2MaxAccountsPerDevice: 3,
  minTierToComment: 3,
  minTierToPropose: 4,
  requireAdminModeration: true,
  maxVoteChangesPerDay: 1,
  maxCommentEditsPerDay: 1,
  maxDailyCommentsPerUser: 5,
  maxDailyProposalsPerUser: 2,
  actionCooldownSeconds: 15,
  blockUrlsInComments: true,
  updatedAt: '2026-03-01T00:00:00.000Z',
};
