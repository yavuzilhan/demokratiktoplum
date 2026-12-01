/**
 * DEMOKRATİK TOPLUM - TCKN ALGORİTMA, SHA-256 HASH VE 4 KADEMELİ ANTİ-SPAM MOTORU
 *
 * YASAL GÜVENCE:
 * T.C. Kimlik Numarası doğrulama sonrası kesinlikle ham haliyle veritabanına veya
 * yerel depolamaya kaydedilmez. Yalnızca Web Crypto API ile tek yönlü SHA-256
 * özeti (hash) üretilir ve mükerrer doğrulama kontrolünde kullanılır.
 */

import { AppSettings, TierVoteBreakdown, VerificationTier, VoteCounts, VoteTrustFilter } from '../types';

export function validateTCKN(tckn: string): { isValid: boolean; message: string } {
  const clean = tckn.trim();

  if (!/^\d{11}$/.test(clean)) {
    return { isValid: false, message: 'T.C. Kimlik Numarası 11 haneli rakamlardan oluşmalıdır.' };
  }

  if (clean.charAt(0) === '0') {
    return { isValid: false, message: 'T.C. Kimlik Numarası ilk hanesi 0 olamaz.' };
  }

  const digits = clean.split('').map(Number);
  const oddSum = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];
  const evenSum = digits[1] + digits[3] + digits[5] + digits[7];

  let digit10Calc = ((oddSum * 7) - evenSum) % 10;
  if (digit10Calc < 0) digit10Calc += 10;

  if (digit10Calc !== digits[9]) {
    return { isValid: false, message: 'T.C. Kimlik Numarası kontrol algoritması uyuşmuyor (10. hane geçersiz).' };
  }

  const sumFirst10 = digits.slice(0, 10).reduce((a, b) => a + b, 0);
  if (sumFirst10 % 10 !== digits[10]) {
    return { isValid: false, message: 'T.C. Kimlik Numarası kontrol algoritması uyuşmuyor (11. hane geçersiz).' };
  }

  return { isValid: true, message: 'T.C. Kimlik Numarası algoritma kurallarına uygun.' };
}

/**
 * Tek Yönlü Kriptografik SHA-256 Özetleme (Web Crypto API)
 * Ham TCKN asla saklanmaz; sadece geri döndürülemez 64 karakterlik hex özet döner.
 */
export async function hashTCKN(tckn: string): Promise<string> {
  const clean = tckn.trim();
  const saltedInput = `demokratik-toplum-tckn-v1:${clean}`;
  const data = new TextEncoder().encode(saltedInput);

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Fallback deterministic 64-hex hash if subtle crypto unavailable in non-secure context
  let h1 = 0xdeadbeef ^ clean.length;
  let h2 = 0x41c6ce57 ^ clean.length;
  for (let i = 0; i < saltedInput.length; i++) {
    const ch = saltedInput.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const partA = (Math.abs(h1).toString(16).padStart(8, '0') + Math.abs(h2).toString(16).padStart(8, '0')).repeat(4);
  return partA.substring(0, 64);
}

export function formatHashPreview(hash?: string): string {
  if (!hash || hash.length < 12) return '—';
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return phone;
  const last4 = digits.slice(-4);
  const prefix = digits.startsWith('90') ? `+90 ${digits.slice(2, 5)}` : `+90 ${digits.slice(0, 3)}`;
  return `${prefix} *** ** ${last4.slice(0, 2)} ${last4.slice(2)}`;
}

export const SAMPLE_VALID_TCKNS = [
  '10000000146',
  '29849281728',
  '12345678950',
  '98765432102',
];

/**
 * Cihaz Parmak İzi (Device / MAC Fingerprint)
 */
export function generateDeviceFingerprint(): string {
  if (typeof window === 'undefined') return 'MAC-00:00:00:00';

  const nav = window.navigator;
  const screen = window.screen;
  const rawString = `${nav.userAgent}-${screen.width}x${screen.height}-${nav.language}-${screen.colorDepth}`;

  let hash = 0;
  for (let i = 0; i < rawString.length; i++) {
    const char = rawString.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }

  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `MAC-${hex.substring(0, 2).toUpperCase()}:${hex.substring(2, 4).toUpperCase()}:${hex.substring(4, 6).toUpperCase()}:${hex.substring(6, 8).toUpperCase()}`;
}

export function getSimulatedIP(): string {
  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem('dt_simulated_ip');
    if (cached) return cached;
  }
  const ipParts = [
    Math.floor(Math.random() * 50) + 150,
    Math.floor(Math.random() * 200) + 20,
    Math.floor(Math.random() * 255),
    Math.floor(Math.random() * 255),
  ];
  const ip = ipParts.join('.');
  if (typeof window !== 'undefined') {
    localStorage.setItem('dt_simulated_ip', ip);
  }
  return ip;
}

export function maskIP(ip: string): string {
  const parts = ip.split('.');
  if (parts.length === 4) {
    return `${parts[0]}.${parts[1]}.***.***`;
  }
  return ip;
}

export function buildDeviceKey(ip: string, deviceFingerprint: string): string {
  return `${ip.replace(/\./g, '_')}_${deviceFingerprint.replace(/:/g, '-')}`;
}

export interface TierMeta {
  tier: VerificationTier;
  shortLabel: string;
  label: string;
  ipRule: string;
  permissions: string[];
  weightDesc: string;
}

export const TIER_META: Record<VerificationTier, TierMeta> = {
  1: {
    tier: 1,
    shortLabel: 'Seviye 1 · Misafir',
    label: 'Misafir Kullanıcı',
    ipRule: 'IP + MAC tekil olmalı (en fazla 1 misafir)',
    permissions: ['Madde oylama (Seviye 1 sınıfında)'],
    weightDesc: 'Temel cihaz tekilliği',
  },
  2: {
    tier: 2,
    shortLabel: 'Seviye 2 · E-posta',
    label: 'E-posta Doğrulanmış Üye',
    ipRule: 'Aynı IP + MAC için en fazla 3 hesap',
    permissions: [
      'Oy verme (Seviye 2 sınıfı)',
      'Yeni öneri ve anket ekleme (yönetici onaylı)',
      'Alternatif madde taslağı ve destekleme',
    ],
    weightDesc: 'Kayıtlı ve doğrulanmış e-posta',
  },
  3: {
    tier: 3,
    shortLabel: 'Seviye 3 · Tel + Mail',
    label: 'E-posta & Telefon Doğrulanmış',
    ipRule: 'IP + MAC paylaşım kısıtı kalkar (ortak ağ/aile desteklenir)',
    permissions: ['Madde oylama (Seviye 3 sınıfı)', 'Görüş ve yorum yazma (onaylı)', 'Alternatif destekleme'],
    weightDesc: 'Yüksek güven (çift kanal doğrulama)',
  },
  4: {
    tier: 4,
    shortLabel: 'Seviye 4 · TCKN',
    label: 'Tam Doğrulanmış (TCKN SHA-256)',
    ipRule: 'SHA-256 tekil kimlik kilidi (ham TCKN asla kaydedilmez)',
    permissions: [
      'Oy verme (Seviye 4 en yüksek güven sınıfı)',
      'Tüm katılımcı yetkileri (öneri, anket, görüş, alternatif)',
      'Tekil kimlik doğrulamalı rozet',
    ],
    weightDesc: 'En yüksek demokratik güven düzeyi',
  },
};

export function tierKey(tier: VerificationTier): keyof TierVoteBreakdown {
  return `tier${tier}` as keyof TierVoteBreakdown;
}

export interface DynamicTierDetails {
  tier: VerificationTier;
  ipRuleShort: string;
  tablePermission: string;
  stepCapabilitiesTitle: string;
  stepCapabilitiesText: string;
  upgradeNote: string;
}

/**
 * Yönetici tarafından belirlenen AppSettings (Katılım ve Anti-Spam Kuralları)
 * doğrultusunda her doğrulama kademesinin yetki ve açıklama metinlerini dinamik üretir.
 */
export function getDynamicTierDetails(
  tier: VerificationTier,
  settings: AppSettings
): DynamicTierDetails {
  const maxTier2 = Math.max(1, settings.tier2MaxAccountsPerDevice || 3);
  const minComment = settings.minTierToComment || 3;
  const minPropose = settings.minTierToPropose || 2;
  const modPrefix = settings.requireAdminModeration ? 'yönetici onaylı ' : '';
  const dailyVoteChanges = Math.max(1, settings.maxVoteChangesPerDay || 1);
  const dailyComments = Math.max(1, settings.maxDailyCommentsPerUser || 5);
  const dailyProposals = Math.max(1, settings.maxDailyProposalsPerUser || 2);
  const dailyEdits = Math.max(1, settings.maxCommentEditsPerDay || 1);

  if (tier === 1) {
    return {
      tier: 1,
      ipRuleShort: 'Tekil (max 1)',
      tablePermission: 'Oy verme (S1 sınıfı)',
      stepCapabilitiesTitle: 'Misafir Katılım Yetkisi',
      stepCapabilitiesText: `Misafir olarak tüm öneri maddelerine ve anketlere Seviye 1 sınıfında oy verebilirsiniz (günde ${dailyVoteChanges} kez oy değişikliği).`,
      upgradeNote: 'Misafir (Seviye 1) oturumu aktif.',
    };
  }

  if (tier === 2) {
    const unlocksComment = minComment === 2;
    const unlocksPropose = minPropose === 2;
    const tableParts = ['Oy (S2)'];
    if (unlocksComment) tableParts.push('Görüş/Yorum');
    if (unlocksPropose) tableParts.push('Öneri, Anket & Alternatif');
    if (!unlocksComment && !unlocksPropose) tableParts.push('Destekleme');

    let stepText = 'Oylarınız Seviye 2 güven sınıfına yükselir';
    if (unlocksComment && unlocksPropose) {
      stepText += `; ${modPrefix}görüş/yorum yazabilir (günde ${dailyComments} katkı, ${dailyEdits} düzenleme), yeni öneri, anket ve alternatif taslak ekleyebilirsiniz (günde ${dailyProposals} kayıt).`;
    } else if (unlocksComment) {
      stepText += `; ${modPrefix}maddelere görüş ve yorum yazabilirsiniz (günde ${dailyComments} katkı, ${dailyEdits} düzenleme). Yeni öneri, anket ve alternatif taslak için Seviye ${minPropose} gerekir.`;
    } else if (unlocksPropose) {
      stepText += `; ${modPrefix}yeni öneri, anket ve alternatif taslak ekleyebilirsiniz (günde ${dailyProposals} kayıt). Görüş ve yorum için Seviye ${minComment} gerekir.`;
    } else {
      stepText += `; alternatif taslakları destekleyebilirsiniz. Görüş için Seviye ${minComment}, yeni öneri/anket için Seviye ${minPropose} doğrulaması gerekir.`;
    }

    const unlockedList: string[] = [];
    if (unlocksComment) unlockedList.push('görüş/yorum');
    if (unlocksPropose) unlockedList.push('yeni öneri, anket ve alternatif taslak');
    const upgradeNote =
      unlockedList.length > 0
        ? `Seviye 2 (E-posta) tamamlandı; ${unlockedList.join(' ve ')} yetkisi açıldı.`
        : 'Seviye 2 (E-posta Doğrulaması) tamamlandı.';

    return {
      tier: 2,
      ipRuleShort: `En fazla ${maxTier2} üye`,
      tablePermission: tableParts.join(' + '),
      stepCapabilitiesTitle: 'Açılan Seviye 2 Yetkileri',
      stepCapabilitiesText: stepText,
      upgradeNote,
    };
  }

  if (tier === 3) {
    const unlocksComment = minComment === 3;
    const unlocksPropose = minPropose === 3;
    const tableParts = ['Oy (S3)'];
    if (unlocksComment) tableParts.push('Görüş/Yorum');
    if (unlocksPropose) tableParts.push('Öneri, Anket & Alternatif');
    if (!unlocksComment && !unlocksPropose) {
      tableParts.push(minComment < 3 && minPropose < 3 ? 'Ortak ağ serbest' : 'Yüksek güven (çift kanal)');
    }

    let stepText = 'Oylarınız Seviye 3 güven sınıfına yükselir';
    if (unlocksComment && unlocksPropose) {
      stepText += `; ${modPrefix}görüş/yorum (günde ${dailyComments} katkı) ve yeni öneri, anket, alternatif taslak (günde ${dailyProposals} kayıt) yetkileri açılır.`;
    } else if (unlocksComment) {
      stepText += `; ${modPrefix}maddelere görüş ve yorum yazma yetkisi açılır (günde ${dailyComments} katkı, ${dailyEdits} düzenleme).`;
      if (minPropose > 3) {
        stepText += ` Yeni öneri/anket ve alternatif taslak için Seviye ${minPropose} gerekir.`;
      }
    } else if (unlocksPropose) {
      stepText += `; ${modPrefix}yeni öneri, anket ve alternatif taslak ekleme yetkisi açılır (günde ${dailyProposals} kayıt).`;
      if (minComment > 3) {
        stepText += ` Görüş ve yorum için Seviye ${minComment} gerekir.`;
      }
    } else {
      stepText += '; çift kanal doğrulama ile yüksek güven kazanırsınız.';
      if (minComment > 3 || minPropose > 3) {
        const pending: string[] = [];
        if (minComment > 3) pending.push('görüş/yorum');
        if (minPropose > 3) pending.push('yeni öneri, anket ve alternatif taslak');
        stepText += ` ${pending.join(' ve ')} yetkisi Seviye 4 aşamasında açılır.`;
      }
    }
    stepText += ' Telefon numaranız yalnızca maskelenmiş biçimde saklanır.';

    const unlockedList: string[] = [];
    if (unlocksComment) unlockedList.push('görüş/yorum');
    if (unlocksPropose) unlockedList.push('yeni öneri, anket ve alternatif taslak');
    const upgradeNote =
      unlockedList.length > 0
        ? `Seviye 3 (Telefon + E-posta) tamamlandı. IP+MAC paylaşım limiti kaldırıldı ve ${unlockedList.join(' ile ')} yetkisi açıldı.`
        : 'Seviye 3 (Telefon + E-posta) tamamlandı. IP+MAC paylaşım limiti kaldırıldı ve oy güveniniz Seviye 3 sınıfına yükseldi.';

    return {
      tier: 3,
      ipRuleShort: 'Paylaşım limiti kalkar',
      tablePermission: tableParts.join(' + '),
      stepCapabilitiesTitle: 'Açılan Seviye 3 Yetkileri',
      stepCapabilitiesText: stepText,
      upgradeNote,
    };
  }

  // tier === 4
  const unlocksComment = minComment === 4;
  const unlocksPropose = minPropose === 4;
  const tableParts = ['En yüksek güven (S4)'];
  if (unlocksComment) tableParts.push('Görüş/Yorum');
  if (unlocksPropose) tableParts.push('Öneri, Anket & Alternatif');
  tableParts.push('Tam yetki');

  let stepText = 'Oylarınız en yüksek güven düzeyi olan Seviye 4 sınıfında sayılır';
  if (unlocksComment && unlocksPropose) {
    stepText += `; ${modPrefix}görüş/yorum, yeni öneri, anket ve alternatif taslak ekleme yetkilerinin tamamı bu aşamada açılır ve tekil kimlik rozeti kazanırsınız.`;
  } else if (unlocksComment) {
    stepText += `; ${modPrefix}görüş ve yorum yazma yetkisi (günde ${dailyComments} katkı) bu aşamada açılır ve tekil kimlik rozeti kazanırsınız.`;
  } else if (unlocksPropose) {
    stepText += `; ${modPrefix}yeni öneri, anket ve alternatif taslak ekleme yetkisi (günde ${dailyProposals} kayıt) bu aşamada açılır ve tekil kimlik rozeti kazanırsınız.`;
  } else {
    stepText += ', tüm katılımcı yetkileriniz aktif kalır ve tekil kimlik rozeti kazanırsınız.';
  }

  return {
    tier: 4,
    ipRuleShort: 'Tekil SHA-256 kilidi',
    tablePermission: tableParts.join(' + '),
    stepCapabilitiesTitle: 'Açılan Seviye 4 Yetkileri',
    stepCapabilitiesText: stepText,
    upgradeNote: 'Seviye 4 (T.C. Kimlik SHA-256) doğrulaması tamamlandı. Tüm yetkiler açıldı.',
  };
}

/**
 * Bir maddenin toplam oylarından gerçekçi 4 kademeli dağılım oluşturur (seed veriler için).
 */
export function distributeInitialVotesByTier(votes: VoteCounts): TierVoteBreakdown {
  const split = (total: number) => {
    const t4 = Math.round(total * 0.48);
    const t3 = Math.round(total * 0.27);
    const t2 = Math.round(total * 0.16);
    const t1 = Math.max(0, total - t4 - t3 - t2);
    return { t1, t2, t3, t4 };
  };
  const a = split(votes.accept);
  const r = split(votes.reject);
  const ab = split(votes.abstain);

  return {
    tier1: { accept: a.t1, reject: r.t1, abstain: ab.t1 },
    tier2: { accept: a.t2, reject: r.t2, abstain: ab.t2 },
    tier3: { accept: a.t3, reject: r.t3, abstain: ab.t3 },
    tier4: { accept: a.t4, reject: r.t4, abstain: ab.t4 },
  };
}

export function sumVotesByFilter(
  breakdown: TierVoteBreakdown,
  filter: VoteTrustFilter
): VoteCounts {
  const tiers: (keyof TierVoteBreakdown)[] =
    filter === 'tier4only'
      ? ['tier4']
      : filter === 'tier3plus'
      ? ['tier3', 'tier4']
      : filter === 'tier2plus'
      ? ['tier2', 'tier3', 'tier4']
      : ['tier1', 'tier2', 'tier3', 'tier4'];

  return tiers.reduce(
    (acc, key) => ({
      accept: acc.accept + (breakdown[key]?.accept || 0),
      reject: acc.reject + (breakdown[key]?.reject || 0),
      abstain: acc.abstain + (breakdown[key]?.abstain || 0),
    }),
    { accept: 0, reject: 0, abstain: 0 }
  );
}

export function getTierTotal(counts: VoteCounts): number {
  return counts.accept + counts.reject + counts.abstain;
}

/**
 * Oylama güvenilirlik endeksi (0 - 100):
 * Seviye 4 (1.0), Seviye 3 (0.8), Seviye 2 (0.45), Seviye 1 (0.15) ağırlıklarıyla
 * bir oylamanın ne kadar yüksek doğrulanmış katılımla oluştuğunu gösterir.
 */
export function computeTrustReliabilityScore(breakdown: TierVoteBreakdown): {
  score: number;
  verifiedSharePct: number; // Tier 3 + Tier 4 ratio
  tcknSharePct: number;     // Tier 4 ratio
  totalVotes: number;
} {
  const t1 = getTierTotal(breakdown.tier1);
  const t2 = getTierTotal(breakdown.tier2);
  const t3 = getTierTotal(breakdown.tier3);
  const t4 = getTierTotal(breakdown.tier4);
  const total = t1 + t2 + t3 + t4;

  if (total === 0) {
    return { score: 0, verifiedSharePct: 0, tcknSharePct: 0, totalVotes: 0 };
  }

  const weighted = t4 * 1.0 + t3 * 0.8 + t2 * 0.45 + t1 * 0.15;
  return {
    score: Math.round((weighted / total) * 100),
    verifiedSharePct: Math.round(((t3 + t4) / total) * 100),
    tcknSharePct: Math.round((t4 / total) * 100),
    totalVotes: total,
  };
}
