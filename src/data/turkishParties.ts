import { PollOption, Proposal } from '../types';

export interface TurkishPartyDefinition {
  id: string;
  logoId: string;
  label: string;
  shortName: string;
  color: string;
}

/**
 * YSK'nın Resmî Gazete kararlarına göre Türkiye'de seçime katılma yeterliliğine sahip
 * 41 aktif siyasi parti (alfabetik sırada).
 */
export const YSK_ACTIVE_PARTIES: TurkishPartyDefinition[] = [
  { id: 'party-abp', logoId: 'abp', label: 'Adalet Birlik Partisi', shortName: 'AB Parti', color: '#1E4E79' },
  { id: 'party-ap', logoId: 'ap', label: 'Adalet Partisi', shortName: 'AP', color: '#C62828' },
  { id: 'party-akp', logoId: 'akp', label: 'Adalet ve Kalkınma Partisi', shortName: 'AK Parti', color: '#F58220' },
  { id: 'party-anadolu', logoId: 'anadolu', label: 'Anadolu Birliği Partisi', shortName: 'Anadolu Birliği', color: '#0F6B5B' },
  { id: 'party-anahtar', logoId: 'anahtar', label: 'Anahtar Parti', shortName: 'A Parti', color: '#0E4C7A' },
  { id: 'party-anap', logoId: 'anap', label: 'Anavatan Partisi', shortName: 'ANAP', color: '#E09F1F' },
  { id: 'party-anayol', logoId: 'anayol', label: 'Ana Yol Partisi', shortName: 'Ana Yol', color: '#2B5B84' },
  { id: 'party-btp', logoId: 'btp', label: 'Bağımsız Türkiye Partisi', shortName: 'BTP', color: '#B71C1C' },
  { id: 'party-bbp', logoId: 'bbp', label: 'Büyük Birlik Partisi', shortName: 'BBP', color: '#D32F2F' },
  { id: 'party-chp', logoId: 'chp', label: 'Cumhuriyet Halk Partisi', shortName: 'CHP', color: '#E30A17' },
  { id: 'party-deva', logoId: 'deva', label: 'Demokrasi ve Atılım Partisi', shortName: 'DEVA', color: '#0069A7' },
  { id: 'party-dsp', logoId: 'dsp', label: 'Demokratik Sol Parti', shortName: 'DSP', color: '#009FE3' },
  { id: 'party-dp', logoId: 'dp', label: 'Demokrat Parti', shortName: 'DP', color: '#C8102E' },
  { id: 'party-dyp', logoId: 'dyp', label: 'Doğru Yol Partisi', shortName: 'DYP', color: '#1D4E89' },
  { id: 'party-emep', logoId: 'emep', label: 'Emek Partisi', shortName: 'EMEP', color: '#C91D22' },
  { id: 'party-gelecek', logoId: 'gelecek', label: 'Gelecek Partisi', shortName: 'Gelecek', color: '#2E7D32' },
  { id: 'party-genc', logoId: 'genc', label: 'Genç Parti', shortName: 'Genç Parti', color: '#D61F26' },
  { id: 'party-gbp', logoId: 'gbp', label: 'Güç Birliği Partisi', shortName: 'GBP', color: '#1B365D' },
  { id: 'party-hakpar', logoId: 'hakpar', label: 'Hak ve Özgürlükler Partisi', shortName: 'HAK-PAR', color: '#D97706' },
  { id: 'party-hkp', logoId: 'hkp', label: 'Halkın Kurtuluş Partisi', shortName: 'HKP', color: '#B91C1C' },
  { id: 'party-dem', logoId: 'dem', label: 'Halkların Eşitlik ve Demokrasi Partisi', shortName: 'DEM Parti', color: '#7B2D8E' },
  { id: 'party-hudapar', logoId: 'hudapar', label: 'Hür Dava Partisi', shortName: 'HÜDA PAR', color: '#007A3D' },
  { id: 'party-iyi', logoId: 'iyi', label: 'İYİ Parti', shortName: 'İYİ Parti', color: '#00A3E0' },
  { id: 'party-msp', logoId: 'msp', label: 'Merkez Sağ Parti', shortName: 'Merkez Sağ', color: '#1E3A8A' },
  { id: 'party-mp', logoId: 'mp', label: 'Millet Partisi', shortName: 'MP', color: '#2563EB' },
  { id: 'party-mhp', logoId: 'mhp', label: 'Milliyetçi Hareket Partisi', shortName: 'MHP', color: '#CC0000' },
  { id: 'party-myp', logoId: 'myp', label: 'Milli Yol Partisi', shortName: 'Milli Yol', color: '#0284C7' },
  { id: 'party-ocak', logoId: 'ocak', label: 'Ocak Partisi', shortName: 'Ocak', color: '#7F1D1D' },
  { id: 'party-saadet', logoId: 'saadet', label: 'Saadet Partisi', shortName: 'Saadet', color: '#D91A21' },
  { id: 'party-sol', logoId: 'sol', label: 'Sol Parti', shortName: 'SOL Parti', color: '#6D28D9' },
  { id: 'party-tek', logoId: 'tek', label: 'Teknoloji Kalkınma Partisi', shortName: 'TEK Parti', color: '#0D9488' },
  { id: 'party-tip', logoId: 'tip', label: 'Türkiye İşçi Partisi', shortName: 'TİP', color: '#B71C1C' },
  { id: 'party-tittifak', logoId: 'tittifak', label: 'Türkiye İttifakı Partisi', shortName: 'Türkiye İttifakı', color: '#991B1B' },
  { id: 'party-tkh', logoId: 'tkh', label: 'Türkiye Komünist Hareketi', shortName: 'TKH', color: '#DC2626' },
  { id: 'party-tkp', logoId: 'tkp', label: 'Türkiye Komünist Partisi', shortName: 'TKP', color: '#B91C1C' },
  { id: 'party-vatan', logoId: 'vatan', label: 'Vatan Partisi', shortName: 'Vatan', color: '#C8102E' },
  { id: 'party-yrp', logoId: 'yrp', label: 'Yeniden Refah Partisi', shortName: 'YRP', color: '#9B111E' },
  { id: 'party-yenilik', logoId: 'yenilik', label: 'Yenilik Partisi', shortName: 'Yenilik', color: '#0369A1' },
  { id: 'party-ytp', logoId: 'ytp', label: 'Yeni Türkiye Partisi', shortName: 'YTP', color: '#155E75' },
  { id: 'party-ymp', logoId: 'ymp', label: 'Yerli ve Milli Parti', shortName: 'YMP', color: '#166534' },
  { id: 'party-zafer', logoId: 'zafer', label: 'Zafer Partisi', shortName: 'Zafer', color: '#A31621' },
];

export const INITIAL_ELECTION_POLL_ID = 'poll-genel-secim-2026';

export function buildGeneralElectionPollOptions(): PollOption[] {
  return YSK_ACTIVE_PARTIES.map((party) => ({
    id: party.id,
    label: party.label,
    shortName: party.shortName,
    logoId: party.logoId,
    color: party.color,
    votes: 0,
    votesByTier: { tier1: 0, tier2: 0, tier3: 0, tier4: 0 },
  }));
}

export const INITIAL_ELECTION_POLL: Proposal = {
  id: INITIAL_ELECTION_POLL_ID,
  kind: 'poll',
  title: 'Türkiye Genel Seçim Anketi (YSK Aktif 41 Siyasi Parti)',
  slug: 'turkiye-genel-secim-anketi-ysk-aktif-partiler',
  category: 'Seçim & Siyaset',
  summary:
    'Bu pazar genel seçim olsa oyunuzu hangi siyasi partiye verirsiniz? YSK kararlarına göre seçime katılma yeterliliğine sahip aktif 41 siyasi partinin tamamı logolarıyla ve 4 kademeli doğrulama filtresiyle yer almaktadır.',
  description:
    'Bu anket, Yüksek Seçim Kurulu (YSK) tarafından Türkiye genelinde seçime katılma yeterliliğine sahip olduğu ilan edilen 41 siyasi partinin tamamını eşit ve tarafsız biçimde alfabetik sırayla içerir. Tüm vatandaşlar oylarını kullanabilir; sonuçları tüm oylar veya yalnızca T.C. Kimlik (Seviye 4) doğrulanmış oylar kırılımında canlı olarak inceleyebilir.',
  authorName: 'Demokratik Toplum Seçim Masası',
  authorTier: 4,
  isAuthorVerified: true,
  createdAt: '2026-03-05',
  status: 'approved',
  tags: ['GenelSeçim', 'YSK', 'Anket', 'SiyasiPartiler'],
  totalVotes: 0,
  approvalRate: 0,
  itemsCount: YSK_ACTIVE_PARTIES.length,
  pollOptions: buildGeneralElectionPollOptions(),
};
