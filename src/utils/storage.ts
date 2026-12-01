import {
  Proposal,
  ProposalItem,
  ItemComment,
  VoteRecord,
  CitizenProfile,
  DeviceQuotaRecord,
  SecurityLog,
  AppSettings,
} from '../types';
import { INITIAL_PROPOSALS, INITIAL_ITEMS, INITIAL_COMMENTS } from '../data/initialData';
import { INITIAL_ELECTION_POLL, INITIAL_ELECTION_POLL_ID } from '../data/turkishParties';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';
import {
  buildDeviceKey,
  distributeInitialVotesByTier,
  generateDeviceFingerprint,
  getSimulatedIP,
  maskIP,
  TIER_META,
} from './tcknValidator';
import { DEFAULT_THEME, ThemeColors } from '../themeConfig';

const STORAGE_KEYS = {
  PROPOSALS: 'dt_proposals_v2',
  ITEMS: 'dt_items_v2',
  COMMENTS: 'dt_comments_v2',
  VOTES: 'dt_votes_v2',
  CITIZEN: 'dt_citizen_profile_v2',
  THEME: 'dt_active_theme_v5',
  ADMIN_LOGS: 'dt_admin_security_logs_v2',
  DEVICE_QUOTA: 'dt_device_quota_v2',
  TCKN_HASHES: 'dt_tckn_hashes_v2',
  APP_SETTINGS: 'dt_app_settings_v1',
  SUPPORTED_ALTS: 'dt_supported_alts_v1',
  ELECTION_POLL_MIGRATED: 'dt_election_poll_seeded_v1',
  MIN_TIER_PROPOSE_V2: 'dt_min_tier_propose_v2',
};

export function getStoredProposals(): Proposal[] {
  if (typeof window === 'undefined') return INITIAL_PROPOSALS;
  const data = localStorage.getItem(STORAGE_KEYS.PROPOSALS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.PROPOSALS, JSON.stringify(INITIAL_PROPOSALS));
    localStorage.setItem(STORAGE_KEYS.ELECTION_POLL_MIGRATED, '1');
    return INITIAL_PROPOSALS;
  }
  try {
    const parsed: Proposal[] = JSON.parse(data);
    const alreadyMigrated = localStorage.getItem(STORAGE_KEYS.ELECTION_POLL_MIGRATED) === '1';
    if (!alreadyMigrated && !parsed.some((p) => p.id === INITIAL_ELECTION_POLL_ID)) {
      const merged = [INITIAL_ELECTION_POLL, ...parsed];
      localStorage.setItem(STORAGE_KEYS.PROPOSALS, JSON.stringify(merged));
      localStorage.setItem(STORAGE_KEYS.ELECTION_POLL_MIGRATED, '1');
      return merged;
    }
    return parsed;
  } catch {
    return INITIAL_PROPOSALS;
  }
}

export function saveProposals(proposals: Proposal[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.PROPOSALS, JSON.stringify(proposals));
}

export function getStoredItems(): ProposalItem[] {
  if (typeof window === 'undefined') return INITIAL_ITEMS;
  const data = localStorage.getItem(STORAGE_KEYS.ITEMS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(INITIAL_ITEMS));
    return INITIAL_ITEMS;
  }
  try {
    const parsed: ProposalItem[] = JSON.parse(data);
    return parsed.map((item) =>
      item.votesByTier ? item : { ...item, votesByTier: distributeInitialVotesByTier(item.votes) }
    );
  } catch {
    return INITIAL_ITEMS;
  }
}

export function saveItems(items: ProposalItem[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(items));
}

export function getStoredComments(): ItemComment[] {
  if (typeof window === 'undefined') return INITIAL_COMMENTS;
  const data = localStorage.getItem(STORAGE_KEYS.COMMENTS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(INITIAL_COMMENTS));
    return INITIAL_COMMENTS;
  }
  try {
    return JSON.parse(data);
  } catch {
    return INITIAL_COMMENTS;
  }
}

export function saveComments(comments: ItemComment[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(comments));
}

export function getStoredAppSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
  const raw = localStorage.getItem(STORAGE_KEYS.APP_SETTINGS);
  if (!raw) return DEFAULT_APP_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawCategories =
      Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories
        : DEFAULT_APP_SETTINGS.categories;
    const merged: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      categories: rawCategories,
      defaultTags:
        Array.isArray(parsed.defaultTags) && parsed.defaultTags.length > 0
          ? parsed.defaultTags
          : DEFAULT_APP_SETTINGS.defaultTags,
    };

    if (localStorage.getItem(STORAGE_KEYS.MIN_TIER_PROPOSE_V2) !== '1') {
      if (merged.minTierToPropose === 4) {
        merged.minTierToPropose = 2;
      }
      merged.requireAdminModeration = true;
      localStorage.setItem(STORAGE_KEYS.APP_SETTINGS, JSON.stringify(merged));
      localStorage.setItem(STORAGE_KEYS.MIN_TIER_PROPOSE_V2, '1');
    }

    return merged;
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveStoredAppSettings(settings: AppSettings) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.APP_SETTINGS, JSON.stringify(settings));
}

export function getStoredVotes(): VoteRecord[] {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.VOTES);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function saveVotes(votes: VoteRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.VOTES, JSON.stringify(votes));
}

export function getSupportedAlternatives(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUPPORTED_ALTS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveSupportedAlternatives(map: Record<string, boolean>) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.SUPPORTED_ALTS, JSON.stringify(map));
}

export function getCitizenProfile(): CitizenProfile {
  if (typeof window === 'undefined') {
    return {
      isVerified: false,
      tier: 1,
      fullName: 'Misafir Katılımcı',
      emailVerified: false,
      phoneVerified: false,
      tcknVerified: false,
      authProvider: 'guest',
      ip: '192.168.1.1',
      deviceFingerprint: 'MAC-00:00:00:00',
    };
  }
  const data = localStorage.getItem(STORAGE_KEYS.CITIZEN);
  if (data) {
    try {
      const parsed = JSON.parse(data);
      return {
        isVerified: parsed.tier === 4,
        tier: parsed.tier || 1,
        fullName: parsed.fullName || 'Misafir Katılımcı',
        uid: parsed.uid,
        email: parsed.email,
        emailVerified: Boolean(parsed.emailVerified),
        phoneMasked: parsed.phoneMasked,
        phoneVerified: Boolean(parsed.phoneVerified),
        tcknHash: parsed.tcknHash,
        tcknVerified: Boolean(parsed.tcknVerified),
        authProvider: parsed.authProvider || 'guest',
        isAdmin: Boolean(parsed.isAdmin),
        ip: parsed.ip || getSimulatedIP(),
        deviceFingerprint: parsed.deviceFingerprint || generateDeviceFingerprint(),
        verifiedAt: parsed.verifiedAt,
      };
    } catch {
      // fallback
    }
  }
  const defaultProfile: CitizenProfile = {
    isVerified: false,
    tier: 1,
    fullName: 'Misafir Katılımcı',
    emailVerified: false,
    phoneVerified: false,
    tcknVerified: false,
    authProvider: 'guest',
    ip: getSimulatedIP(),
    deviceFingerprint: generateDeviceFingerprint(),
  };
  localStorage.setItem(STORAGE_KEYS.CITIZEN, JSON.stringify(defaultProfile));
  return defaultProfile;
}

export function saveCitizenProfile(profile: CitizenProfile) {
  if (typeof window === 'undefined') return;
  // Never store raw TCKN — explicitly whitelist safe fields only
  const sanitized: CitizenProfile = {
    uid: profile.uid,
    isVerified: profile.tier === 4,
    tier: profile.tier,
    fullName: profile.fullName,
    email: profile.email,
    emailVerified: profile.emailVerified,
    phoneMasked: profile.phoneMasked,
    phoneVerified: profile.phoneVerified,
    tcknHash: profile.tcknHash,
    tcknVerified: profile.tcknVerified,
    authProvider: profile.authProvider,
    isAdmin: profile.isAdmin,
    ip: profile.ip,
    deviceFingerprint: profile.deviceFingerprint,
    verifiedAt: profile.verifiedAt,
  };
  localStorage.setItem(STORAGE_KEYS.CITIZEN, JSON.stringify(sanitized));
}

export function getStoredTheme(): ThemeColors {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  const data = localStorage.getItem(STORAGE_KEYS.THEME);
  if (!data) return DEFAULT_THEME;
  try {
    return { ...DEFAULT_THEME, ...JSON.parse(data) };
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveStoredTheme(theme: ThemeColors) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(theme));
}

export function getLocalDeviceQuota(ip: string, deviceFingerprint: string): DeviceQuotaRecord {
  const deviceKey = buildDeviceKey(ip, deviceFingerprint);
  if (typeof window === 'undefined') {
    return { deviceKey, guestCount: 1, tier2UserIds: [], updatedAt: new Date().toISOString() };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEVICE_QUOTA);
    const map: Record<string, DeviceQuotaRecord> = raw ? JSON.parse(raw) : {};
    if (map[deviceKey]) return map[deviceKey];
  } catch {
    // ignore
  }
  return { deviceKey, guestCount: 1, tier2UserIds: [], updatedAt: new Date().toISOString() };
}

export function saveLocalDeviceQuota(record: DeviceQuotaRecord) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEVICE_QUOTA);
    const map: Record<string, DeviceQuotaRecord> = raw ? JSON.parse(raw) : {};
    map[record.deviceKey] = record;
    localStorage.setItem(STORAGE_KEYS.DEVICE_QUOTA, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getLocalTcknHashes(): Record<string, { uid: string; verifiedAt: string }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TCKN_HASHES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalTcknHash(hash: string, uid: string) {
  if (typeof window === 'undefined') return;
  const hashes = getLocalTcknHashes();
  hashes[hash] = { uid, verifiedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEYS.TCKN_HASHES, JSON.stringify(hashes));
}

export function getSecurityLogs(): SecurityLog[] {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.ADMIN_LOGS);
  if (!data) {
    const initialLogs: SecurityLog[] = [
      {
        id: 'log-1',
        action: 'Seviye 4 Doğrulama (SHA-256)',
        ipMasked: '176.240.***.***',
        deviceFingerprint: 'MAC-A4:91:2C:FE',
        tier: 4,
        tcknStatus: 'SHA-256 Özet Eşleşti (Ham Veri Saklanmadı)',
        timestamp: 'Bugün, 15:20',
        details: 'Vatandaş TCKN özet doğrulaması tamamlandı; geçmiş 3 oyu Seviye 4 sınıfına yükseltildi.',
      },
      {
        id: 'log-2',
        action: 'IP + MAC Kota Kontrolü',
        ipMasked: '88.255.***.***',
        deviceFingerprint: 'MAC-B2:1C:88:9F',
        tier: 2,
        tcknStatus: 'Seviye 2 · E-posta Doğrulandı (1/3 Kota)',
        timestamp: 'Bugün, 14:45',
        details: 'E-posta doğrulamalı hesap aynı IP+MAC için 3 üye sınırı içinde onaylandı.',
      },
      {
        id: 'log-3',
        action: 'Telefon Doğrulaması',
        ipMasked: '95.70.***.***',
        deviceFingerprint: 'MAC-E7:41:09:3A',
        tier: 3,
        tcknStatus: 'Seviye 3 · Tel + Mail (IP Limiti Kaldırıldı)',
        timestamp: 'Bugün, 13:12',
        details: 'SMS doğrulaması tamamlandı; ortak ağ paylaşım kısıtı kaldırıldı ve yorum yetkisi açıldı.',
      },
    ];
    localStorage.setItem(STORAGE_KEYS.ADMIN_LOGS, JSON.stringify(initialLogs));
    return initialLogs;
  }
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function addSecurityLog(action: string, details: string, customStatus?: string): SecurityLog {
  const profile = getCitizenProfile();
  const newLog: SecurityLog = {
    id: 'log-' + Date.now(),
    action,
    ipMasked: maskIP(profile.ip),
    deviceFingerprint: profile.deviceFingerprint,
    tier: profile.tier,
    tcknStatus: customStatus || TIER_META[profile.tier].shortLabel,
    timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    details,
  };
  if (typeof window !== 'undefined') {
    const logs = getSecurityLogs();
    logs.unshift(newLog);
    if (logs.length > 60) logs.pop();
    localStorage.setItem(STORAGE_KEYS.ADMIN_LOGS, JSON.stringify(logs));
  }
  return newLog;
}

export function resetToDefaults() {
  if (typeof window === 'undefined') return;
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  window.location.reload();
}
