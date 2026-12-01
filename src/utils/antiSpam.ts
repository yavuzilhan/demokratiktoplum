/**
 * DEMOKRATİK TOPLUM - ANTİ-SPAM, HIZ SINIRI VE İÇERİK GÜVENLİK YARDIMCILARI
 *
 * Sıfır ek Firestore okuması ile spam, bot, tekrar metin ve günlük kota koruması sağlar.
 */

export interface SpamCheckResult {
  allowed: boolean;
  reason?: string;
}

const DAILY_ACTIVITY_STORAGE_KEY = 'dt_daily_activity_v1';

interface DailyActivityLedger {
  date: string; // YYYY-MM-DD
  commentsCreated: number;
  proposalsCreated: number;
  lastActionAtMs: number;
  recentTexts: string[];
}

/**
 * Yerel takvim günü anahtarı (`YYYY-MM-DD`).
 * Günlük oy değiştirme, yorum düzenleme ve katkı kotaları bu tarih anahtarına göre sıfırlanır.
 */
export function getTodayDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function readDailyLedger(actorKey: string): DailyActivityLedger {
  const today = getTodayDateKey();
  const empty: DailyActivityLedger = {
    date: today,
    commentsCreated: 0,
    proposalsCreated: 0,
    lastActionAtMs: 0,
    recentTexts: [],
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(DAILY_ACTIVITY_STORAGE_KEY);
    if (!raw) return empty;
    const map = JSON.parse(raw) as Record<string, DailyActivityLedger>;
    const entry = map[actorKey];
    if (!entry || entry.date !== today) return empty;
    return {
      ...empty,
      ...entry,
      recentTexts: Array.isArray(entry.recentTexts) ? entry.recentTexts : [],
    };
  } catch {
    return empty;
  }
}

function writeDailyLedger(actorKey: string, ledger: DailyActivityLedger) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(DAILY_ACTIVITY_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, DailyActivityLedger>) : {};
    map[actorKey] = ledger;
    localStorage.setItem(DAILY_ACTIVITY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Metni kopyala-yapıştır spam kontrolü için normalize eder.
 */
export function normalizeTextForSpam(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
}

/**
 * İçerik Kalitesi ve Spam Süzgeci:
 * - Minimum uzunluk
 * - Harici reklam / URL bağlantısı engeli
 * - Ardışık tekrarlı karakter / flood engeli (örn. "aaaaaaa", "!!!!!!")
 * - Aşırı büyük harf (BAĞIRMA) engeli
 * - Kopyala-yapıştır tekrar metin engeli
 */
export function validateContentAntiSpam(params: {
  text: string;
  minLength: number;
  fieldLabel: string;
  actorKey?: string;
  blockUrls?: boolean;
  honeypotValue?: string;
  skipDuplicateCheck?: boolean;
}): SpamCheckResult {
  const {
    text,
    minLength,
    fieldLabel,
    actorKey,
    blockUrls = true,
    honeypotValue,
    skipDuplicateCheck = false,
  } = params;

  // 1. Honeypot bot tuzağı
  if (honeypotValue && honeypotValue.trim().length > 0) {
    return {
      allowed: false,
      reason: 'Otomatik bot davranışı tespit edildiği için işlem engellendi.',
    };
  }

  const trimmed = text.trim();

  // 2. Minimum uzunluk
  if (trimmed.length < minLength) {
    return {
      allowed: false,
      reason: `${fieldLabel} en az ${minLength} karakter olmalıdır.`,
    };
  }

  // 3. Reklam / harici bağlantı engeli
  if (blockUrls) {
    const urlPattern =
      /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/|\b[a-z0-9-]+\.(com|net|org|xyz|shop|site|info|io|tr)\b)/i;
    if (urlPattern.test(trimmed)) {
      return {
        allowed: false,
        reason: `${fieldLabel} alanında spam ve reklam koruması nedeniyle harici web bağlantısı (URL) paylaşılamaz.`,
      };
    }
  }

  // 4. Ardışık aynı karakter tekrarı (6+ kez)
  if (/(.)\1{5,}/u.test(trimmed)) {
    return {
      allowed: false,
      reason: `${fieldLabel} çok fazla ardışık tekrar eden karakter içeriyor. Lütfen anlaşılır bir ifade yazın.`,
    };
  }

  // 5. Aşırı büyük harf (BAĞIRMA) kontrolü (24+ harflik metinlerde %75 üzeri büyük harf)
  const letters = trimmed.match(/\p{L}/gu) || [];
  if (letters.length >= 24) {
    const upperCount = letters.filter(
      (ch) => ch === ch.toLocaleUpperCase('tr-TR') && ch !== ch.toLocaleLowerCase('tr-TR')
    ).length;
    if (upperCount / letters.length > 0.75) {
      return {
        allowed: false,
        reason: `${fieldLabel} neredeyse tamamen BÜYÜK HARF ile yazılmış. Lütfen normal yazım düzeni kullanın.`,
      };
    }
  }

  // 6. Kopyala-yapıştır tekrar metin kontrolü
  if (actorKey && !skipDuplicateCheck) {
    const norm = normalizeTextForSpam(trimmed);
    if (norm.length >= 12) {
      const ledger = readDailyLedger(actorKey);
      if (ledger.recentTexts.includes(norm)) {
        return {
          allowed: false,
          reason:
            'Aynı metni kısa süre içinde tekrar gönderemezsiniz (kopyala-yapıştır spam koruması).',
        };
      }
    }
  }

  return { allowed: true };
}

/**
 * Hızlı peş peşe gönderim (Cooldown) + Günlük toplam katkı kotası kontrolü
 */
export function checkActionRateLimit(params: {
  actorKey: string;
  actionType: 'comment' | 'proposal';
  cooldownSeconds: number;
  dailyLimit: number;
}): SpamCheckResult {
  const { actorKey, actionType, cooldownSeconds, dailyLimit } = params;
  const ledger = readDailyLedger(actorKey);
  const now = Date.now();

  if (cooldownSeconds > 0 && ledger.lastActionAtMs > 0) {
    const elapsedSec = Math.floor((now - ledger.lastActionAtMs) / 1000);
    if (elapsedSec < cooldownSeconds) {
      const remaining = cooldownSeconds - elapsedSec;
      return {
        allowed: false,
        reason: `Spam koruması: Yeni bir içerik göndermeden önce ${remaining} saniye bekleyin.`,
      };
    }
  }

  const usedToday =
    actionType === 'comment' ? ledger.commentsCreated : ledger.proposalsCreated;
  if (dailyLimit > 0 && usedToday >= dailyLimit) {
    const label = actionType === 'comment' ? 'görüş/alternatif' : 'yeni klasör/madde';
    return {
      allowed: false,
      reason: `Günlük ${label} limitinize (${usedToday}/${dailyLimit}) ulaştınız. Yarın tekrar katkı sunabilirsiniz.`,
    };
  }

  return { allowed: true };
}

export function recordDailyAction(params: {
  actorKey: string;
  actionType: 'comment' | 'proposal';
  text?: string;
}) {
  const { actorKey, actionType, text } = params;
  const ledger = readDailyLedger(actorKey);
  if (actionType === 'comment') {
    ledger.commentsCreated += 1;
  } else {
    ledger.proposalsCreated += 1;
  }
  ledger.lastActionAtMs = Date.now();
  if (text) {
    const norm = normalizeTextForSpam(text);
    if (norm.length >= 12 && !ledger.recentTexts.includes(norm)) {
      ledger.recentTexts = [norm, ...ledger.recentTexts].slice(0, 15);
    }
  }
  writeDailyLedger(actorKey, ledger);
}

export function getDailyQuotaUsage(actorKey: string): {
  commentsCreated: number;
  proposalsCreated: number;
} {
  const ledger = readDailyLedger(actorKey);
  return {
    commentsCreated: ledger.commentsCreated,
    proposalsCreated: ledger.proposalsCreated,
  };
}

const COMMENT_EDIT_STORAGE_PREFIX = 'dt_comment_edits_';

export function getCommentEditCountToday(commentId: string, lastEditedDate?: string): number {
  const today = getTodayDateKey();
  let storedCount = 0;
  try {
    const raw = localStorage.getItem(`${COMMENT_EDIT_STORAGE_PREFIX}${commentId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: string; count?: number };
      if (parsed.date === today && typeof parsed.count === 'number') {
        storedCount = parsed.count;
      }
    }
  } catch {
    // ignore storage errors
  }
  if (lastEditedDate === today && storedCount < 1) {
    return 1;
  }
  return storedCount;
}

export function recordCommentEditToday(commentId: string): number {
  const today = getTodayDateKey();
  const nextCount = getCommentEditCountToday(commentId) + 1;
  try {
    localStorage.setItem(
      `${COMMENT_EDIT_STORAGE_PREFIX}${commentId}`,
      JSON.stringify({ date: today, count: nextCount })
    );
  } catch {
    // ignore storage errors
  }
  return nextCount;
}

