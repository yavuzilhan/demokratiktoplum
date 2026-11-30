import { AppSettings } from '../types';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  categories: [
    'Seçim & Siyaset',
    'Anayasa & Hukuk',
    'Eğitim & Bilim',
    'Dijital Haklar & Teknoloji',
    'Çevre & Kent',
    'Ekonomi & İstihdam',
    'Sağlık & Sosyal Politikalar',
    'Kültür & Sanat',
  ],
  defaultTags: [
    'GenelSeçim',
    'Anayasa',
    'Şeffaflık',
    'Temel Haklar',
    'Demokrasi',
    'ToplumsalKatılım',
  ],
  platformSubtitle: 'Katılımcı Demokrasi Arşivi · 4 Kademeli Güven Protokolü',
  heroDescription:
    'Her öneri dosyası, ilgili kanun ve anayasa maddelerini klasör düzeninde sunar; kamuoyu anketleriyle toplumsal nabzı şeffaf biçimde ölçer. Kademeli doğrulama güvencesiyle oy verebilir ve alternatif metin önerebilirsiniz.',
  featuredProposalId: 'poll-genel-secim-2026',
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
