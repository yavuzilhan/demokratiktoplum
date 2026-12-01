/**
 * DEMOKRATİK TOPLUM - FİRESTORE VERİ SENKRONİZASYON VE ANTİ-SPAM SERVİSİ
 *
 * Maliyet ve Güvenilirlik Tasarımı:
 * - Tüm yazma yükleri `stripUndefined` ile temizlenir (Firestore undefined hatası engellenir).
 * - Oy kayıtları önce `votes/{voteId}` koleksiyonuna, ardından `items` ve `proposals` sayaçlarına güvenle işlenir.
 * - Platform sabitleri ve kategoriler tek belgede (`settings/app_config`, yalnızca 1 okuma) yönetilir.
 * - Maddeler ve yorumlar yalnızca ilgili klasör açıldığında lazy-load edilir.
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
  query,
  where,
} from 'firebase/firestore';
import {
  db,
  OperationType,
  FirestoreConnectionState,
  buildFirestoreErrorInfo,
  classifyFirestoreError,
} from '../firebase';
import {
  AppSettings,
  CitizenProfile,
  DeviceQuotaRecord,
  ItemComment,
  Proposal,
  ProposalItem,
  VerificationTier,
  VoteRecord,
} from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';
import {
  buildDeviceKey,
  formatHashPreview,
  maskIP,
  tierKey,
} from '../utils/tcknValidator';
import {
  getLocalDeviceQuota,
  getLocalTcknHashes,
  saveLocalDeviceQuota,
  saveLocalTcknHash,
} from '../utils/storage';

/**
 * Firestore `undefined` alan değerlerini reddeder.
 * Yazma öncesi tüm undefined alanları özyinelemeli olarak temizler.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    });
    return clean as T;
  }
  return value;
}

function logStructuredError(error: unknown, op: OperationType, path: string) {
  const info = buildFirestoreErrorInfo(error, op, path);
  console.warn('Firestore Sync Notice:', JSON.stringify(info));
}

function extractReadableError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  if (code === 'permission-denied') {
    return 'Sistem güvenlik kuralları bu yazma işlemine izin vermedi.';
  }
  if (code === 'not-found') {
    return 'İlgili madde veya klasör henüz veritabanında kayıtlı değil (Yönetim > Klasörler > Arşiv + Sabitleri Veritabanına Aktar).';
  }
  if (code === 'unavailable') {
    return 'Sistem sunucusuna şu an erişilemiyor. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.';
  }
  return 'Veritabanı işlemi sırasında beklenmeyen bir hata oluştu.';
}

/**
 * Platform sabitlerini ve kategorileri tek belgeden (`settings/app_config`) okur (1 read).
 */
export async function fetchAppSettingsFromFirestore(): Promise<AppSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'app_config'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...data,
      categories:
        Array.isArray(data.categories) && data.categories.length > 0
          ? data.categories
          : DEFAULT_APP_SETTINGS.categories,
      defaultTags:
        Array.isArray(data.defaultTags) && data.defaultTags.length > 0
          ? data.defaultTags
          : DEFAULT_APP_SETTINGS.defaultTags,
    };
  } catch (error) {
    logStructuredError(error, OperationType.GET, 'settings/app_config');
    return null;
  }
}

/**
 * Yönetici tarafından güncellenen sabitleri ve kategorileri `settings/app_config` belgesine kaydeder.
 */
export async function saveAppSettingsToFirestore(
  settings: AppSettings
): Promise<{ ok: boolean; error?: string }> {
  try {
    const payload = stripUndefined({
      ...settings,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'settings', 'app_config'), payload, { merge: true });
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, 'settings/app_config');
    return { ok: false, error: extractReadableError(error) };
  }
}

/**
 * Ana sayfa açılışında YALNIZCA onaylı öneri klasörlerini çeker.
 */
export async function fetchProposalsFromFirestore(): Promise<{
  proposals: Proposal[] | null;
  connectionState: FirestoreConnectionState;
}> {
  try {
    const proposalsQuery = query(collection(db, 'proposals'), where('status', '==', 'approved'));
    const pSnap = await getDocs(proposalsQuery);
    return {
      proposals: pSnap.empty ? null : pSnap.docs.map((d) => d.data() as Proposal),
      connectionState: 'connected',
    };
  } catch (error) {
    logStructuredError(error, OperationType.LIST, 'proposals');
    return {
      proposals: null,
      connectionState: classifyFirestoreError(error),
    };
  }
}

/**
 * Kullanıcı bir klasörü açtığında YALNIZCA o klasöre ait maddeleri ve yorumları çeker.
 */
export async function fetchProposalDetailsFromFirestore(
  proposalId: string,
  isAdmin: boolean
): Promise<{
  items: ProposalItem[] | null;
  comments: ItemComment[] | null;
}> {
  try {
    const itemsQuery = isAdmin
      ? query(collection(db, 'items'), where('proposalId', '==', proposalId))
      : query(
          collection(db, 'items'),
          where('proposalId', '==', proposalId),
          where('status', '==', 'approved')
        );

    const commentsQuery = isAdmin
      ? query(collection(db, 'comments'), where('proposalId', '==', proposalId))
      : query(
          collection(db, 'comments'),
          where('proposalId', '==', proposalId),
          where('status', '==', 'approved')
        );

    const [iSnap, cSnap] = await Promise.all([getDocs(itemsQuery), getDocs(commentsQuery)]);

    return {
      items: iSnap.empty ? null : iSnap.docs.map((d) => d.data() as ProposalItem),
      comments: cSnap.empty ? null : cSnap.docs.map((d) => d.data() as ItemComment),
    };
  } catch (error) {
    logStructuredError(error, OperationType.LIST, `proposals/${proposalId}/details`);
    return { items: null, comments: null };
  }
}

/**
 * Oturum açmış kullanıcının kendi geçmiş oylarını Firestore'dan çeker.
 */
export async function fetchUserVotesFromFirestore(uid: string): Promise<VoteRecord[] | null> {
  try {
    const q = query(collection(db, 'votes'), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.empty ? null : snap.docs.map((d) => d.data() as VoteRecord);
  } catch (error) {
    logStructuredError(error, OperationType.LIST, `votes?uid=${uid}`);
    return null;
  }
}

/**
 * Oturum açmış kullanıcının kendi oluşturduğu öneri/anket, madde ve yorumlarını
 * (taslak, onay bekleyen, yayında ve reddedilen dahil) Firestore'dan çeker.
 */
export async function fetchUserOwnContentFromFirestore(uid: string): Promise<{
  proposals: Proposal[] | null;
  items: ProposalItem[] | null;
  comments: ItemComment[] | null;
}> {
  const [pRes, iRes, cRes] = await Promise.allSettled([
    getDocs(query(collection(db, 'proposals'), where('authorUid', '==', uid))),
    getDocs(query(collection(db, 'items'), where('submitterUid', '==', uid))),
    getDocs(query(collection(db, 'comments'), where('authorUid', '==', uid))),
  ]);

  let proposals: Proposal[] | null = null;
  if (pRes.status === 'fulfilled') {
    proposals = pRes.value.empty ? null : pRes.value.docs.map((d) => d.data() as Proposal);
  } else {
    logStructuredError(pRes.reason, OperationType.LIST, `proposals?authorUid=${uid}`);
  }

  let items: ProposalItem[] | null = null;
  if (iRes.status === 'fulfilled') {
    items = iRes.value.empty ? null : iRes.value.docs.map((d) => d.data() as ProposalItem);
  } else {
    logStructuredError(iRes.reason, OperationType.LIST, `items?submitterUid=${uid}`);
  }

  let comments: ItemComment[] | null = null;
  if (cRes.status === 'fulfilled') {
    comments = cRes.value.empty ? null : cRes.value.docs.map((d) => d.data() as ItemComment);
  } else {
    logStructuredError(cRes.reason, OperationType.LIST, `comments?authorUid=${uid}`);
  }

  return { proposals, items, comments };
}

/**
 * Yalnızca `users/{uid}.admin === true` olan yönetici paneli açtığında tüm moderasyon kuyruğunu çeker.
 */
export async function fetchAdminArchiveFromFirestore(): Promise<{
  proposals: Proposal[] | null;
  items: ProposalItem[] | null;
  comments: ItemComment[] | null;
  connectionState: FirestoreConnectionState;
}> {
  try {
    const [pSnap, iSnap, cSnap] = await Promise.all([
      getDocs(collection(db, 'proposals')),
      getDocs(collection(db, 'items')),
      getDocs(collection(db, 'comments')),
    ]);

    return {
      proposals: pSnap.empty ? null : pSnap.docs.map((d) => d.data() as Proposal),
      items: iSnap.empty ? null : iSnap.docs.map((d) => d.data() as ProposalItem),
      comments: cSnap.empty ? null : cSnap.docs.map((d) => d.data() as ItemComment),
      connectionState: 'connected',
    };
  } catch (error) {
    logStructuredError(error, OperationType.LIST, 'admin-archive');
    return {
      proposals: null,
      items: null,
      comments: null,
      connectionState: classifyFirestoreError(error),
    };
  }
}

/**
 * Yönetici ilk kurulumda önerileri, maddeleri, yorumları ve platform sabitlerini tek tıkla Firestore'a aktarır.
 */
export async function seedArchiveToFirestore(
  proposals: Proposal[],
  items: ProposalItem[],
  comments: ItemComment[],
  settings?: AppSettings
): Promise<{ ok: boolean; error?: string }> {
  try {
    const batch = writeBatch(db);
    proposals.forEach((p) => batch.set(doc(db, 'proposals', p.id), stripUndefined(p)));
    items.forEach((i) => batch.set(doc(db, 'items', i.id), stripUndefined(i)));
    comments.forEach((c) => batch.set(doc(db, 'comments', c.id), stripUndefined(c)));
    if (settings) {
      batch.set(
        doc(db, 'settings', 'app_config'),
        stripUndefined({ ...settings, updatedAt: new Date().toISOString() }),
        { merge: true }
      );
    }
    await batch.commit();
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, 'batch-seed');
    return {
      ok: false,
      error: extractReadableError(error),
    };
  }
}

/**
 * Kullanıcı profilini (ham TCKN OLMADAN) Firestore'a kaydeder.
 */
export async function syncUserProfileToFirestore(profile: CitizenProfile): Promise<void> {
  if (!profile.uid) return;
  const path = `users/${profile.uid}`;
  try {
    const payload = stripUndefined({
      uid: profile.uid,
      fullName: profile.fullName,
      email: profile.email || '',
      emailVerified: profile.emailVerified,
      phoneMasked: profile.phoneMasked || '',
      phoneVerified: profile.phoneVerified,
      tcknHash: profile.tcknHash || '',
      tcknVerified: profile.tcknVerified,
      tier: profile.tier,
      authProvider: profile.authProvider,
      deviceFingerprint: profile.deviceFingerprint,
      ipMasked: maskIP(profile.ip),
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, 'users', profile.uid), payload, { merge: true });
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, path);
  }
}

export async function loadUserProfileFromFirestore(
  uid: string
): Promise<(Partial<CitizenProfile> & { admin?: boolean }) | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<CitizenProfile> & { admin?: boolean };
  } catch (error) {
    logStructuredError(error, OperationType.GET, path);
    return null;
  }
}

/**
 * IP + MAC Kota Denetimi:
 * - Seviye 1 (Misafir): IP + MAC tekil, en fazla 1 misafir
 * - Seviye 2 (Yalnızca E-posta doğrulamalı): Aynı IP + MAC için en fazla `maxTier2PerDevice` (varsayılan 3) hesap
 * - Seviye 3+ (E-posta + Telefon doğrulamalı): IP + MAC paylaşım kısıtı KALKAR!
 */
export async function checkAndRegisterDeviceQuota(
  ip: string,
  deviceFingerprint: string,
  tier: VerificationTier,
  uid?: string,
  maxTier2PerDevice = 3
): Promise<{ allowed: boolean; message: string; usedCount: number; limit: number | null }> {
  if (tier >= 3) {
    return {
      allowed: true,
      message: 'Telefon doğrulaması tamamlandığı için aynı IP ve cihazdan çoklu üye katılımına izin verilir.',
      usedCount: 0,
      limit: null,
    };
  }

  const limit = Math.max(1, Math.min(10, maxTier2PerDevice));
  const deviceKey = buildDeviceKey(ip, deviceFingerprint);
  let record: DeviceQuotaRecord = getLocalDeviceQuota(ip, deviceFingerprint);

  if (tier === 2 && uid && Array.isArray(record.tier2UserIds) && record.tier2UserIds.includes(uid)) {
    return {
      allowed: true,
      message: `Bu cihaz/IP için kayıtlı e-posta hesabı kotası (${record.tier2UserIds.length}/${limit}).`,
      usedCount: record.tier2UserIds.length,
      limit,
    };
  }

  if (tier === 2 && uid) {
    try {
      const snap = await getDoc(doc(db, 'device_registry', deviceKey));
      if (snap.exists()) {
        record = snap.data() as DeviceQuotaRecord;
      }
    } catch (error) {
      logStructuredError(error, OperationType.GET, `device_registry/${deviceKey}`);
    }

    const existingIds = Array.isArray(record.tier2UserIds) ? record.tier2UserIds : [];
    if (existingIds.includes(uid)) {
      saveLocalDeviceQuota(record);
      return {
        allowed: true,
        message: `Bu cihaz/IP için kayıtlı e-posta hesabı kotası (${existingIds.length}/${limit}).`,
        usedCount: existingIds.length,
        limit,
      };
    }

    if (existingIds.length >= limit) {
      return {
        allowed: false,
        message: `Bu IP ve cihaz parmak izi üzerinden en fazla ${limit} adet yalnızca e-posta doğrulamalı hesap açılabilir. Devam etmek için telefon doğrulaması (Seviye 3) yapmalısınız.`,
        usedCount: existingIds.length,
        limit,
      };
    }

    const updated: DeviceQuotaRecord = {
      deviceKey,
      guestCount: Math.min(1, record.guestCount || 1),
      tier2UserIds: [...existingIds, uid],
      updatedAt: new Date().toISOString(),
    };
    saveLocalDeviceQuota(updated);

    try {
      await setDoc(doc(db, 'device_registry', deviceKey), stripUndefined(updated), { merge: true });
    } catch (error) {
      logStructuredError(error, OperationType.WRITE, `device_registry/${deviceKey}`);
    }

    return {
      allowed: true,
      message: `Cihaz/IP kotası kaydedildi (${updated.tier2UserIds.length}/${limit}).`,
      usedCount: updated.tier2UserIds.length,
      limit,
    };
  }

  return {
    allowed: true,
    message: 'Misafir oturumu için IP + MAC tekilliği (1/1) aktif.',
    usedCount: 1,
    limit: 1,
  };
}

/**
 * TCKN SHA-256 Tekillik Denetimi ve Kaydı:
 * Ham TCKN KESİNLİKLE alınmaz ve gönderilmez; yalnızca 64 karakterlik SHA-256 hash kabul edilir.
 */
export async function claimTcknSha256Hash(
  sha256Hash: string,
  uid: string
): Promise<{ ok: boolean; message: string }> {
  if (!/^[a-f0-9]{64}$/.test(sha256Hash)) {
    return { ok: false, message: 'Geçersiz SHA-256 özet formatı.' };
  }

  const localHashes = getLocalTcknHashes();
  if (localHashes[sha256Hash] && localHashes[sha256Hash].uid !== uid) {
    return {
      ok: false,
      message:
        'Bu T.C. Kimlik Numarasına ait SHA-256 özeti daha önce başka bir hesapla eşleştirilmiş. Her yurttaş yalnızca tek bir Seviye 4 hesaba sahip olabilir.',
    };
  }

  const path = `tckn_hashes/${sha256Hash}`;
  try {
    const existingSnap = await getDoc(doc(db, 'tckn_hashes', sha256Hash));
    if (existingSnap.exists()) {
      const data = existingSnap.data() as { uid?: string };
      if (data.uid && data.uid !== uid) {
        return {
          ok: false,
          message:
            'Bu T.C. Kimlik Numarasına ait SHA-256 özeti sistemde başka bir hesap için kayıtlı. Mükerrer kimlik doğrulaması engellendi.',
        };
      }
    } else {
      await setDoc(doc(db, 'tckn_hashes', sha256Hash), {
        uid,
        hashPreview: formatHashPreview(sha256Hash),
        verifiedAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, path);
  }

  saveLocalTcknHash(sha256Hash, uid);
  return {
    ok: true,
    message: 'T.C. Kimlik Numaranız ham haliyle kaydedilmeden yalnızca SHA-256 özetiyle tekil olarak doğrulandı.',
  };
}

/**
 * Oy kaydı ve madde/klasör oy sayaçlarını Firestore'a yazar.
 * - Tüm undefined alanlar temizlenir (`stripUndefined`).
 * - `votes/{vote.id}` önce kaydedilir; ardından `items` ve `proposals` sayaçları güncellenir.
 * - Hata durumlarını sessizce yutmak yerine çağıran UI'a açıkça bildirir.
 */
export async function syncVoteToFirestore(
  vote: VoteRecord,
  updatedItem: ProposalItem,
  updatedProposal?: Proposal
): Promise<{ ok: boolean; voteSaved: boolean; countersUpdated: boolean; error?: string }> {
  const cleanVote = stripUndefined(vote);
  let voteSaved = false;

  // 1. Önce bireysel oy kaydını yaz (`votes/{voteId}`)
  try {
    await setDoc(doc(db, 'votes', vote.id), cleanVote, { merge: true });
    voteSaved = true;
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, `votes/${vote.id}`);
    return {
      ok: false,
      voteSaved: false,
      countersUpdated: false,
      error: extractReadableError(error),
    };
  }

  // 2. Madde ve klasör oy sayaçlarını güncelle
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'items', updatedItem.id), {
      votes: stripUndefined(updatedItem.votes),
      votesByTier: stripUndefined(updatedItem.votesByTier),
    });
    if (updatedProposal) {
      batch.update(doc(db, 'proposals', updatedProposal.id), {
        totalVotes: updatedProposal.totalVotes,
        approvalRate: updatedProposal.approvalRate,
      });
    }
    await batch.commit();
    return { ok: true, voteSaved: true, countersUpdated: true };
  } catch (error) {
    logStructuredError(error, OperationType.UPDATE, `items/${updatedItem.id}`);
    return {
      ok: false,
      voteSaved,
      countersUpdated: false,
      error: extractReadableError(error),
    };
  }
}

/**
 * Anket oyunu (`votes/{voteId}`) ve anket şık sayaçlarını (`proposals/{proposalId}`) Firestore'a yazar.
 */
export async function syncPollVoteToFirestore(
  vote: VoteRecord,
  updatedPoll: Proposal
): Promise<{ ok: boolean; voteSaved: boolean; countersUpdated: boolean; error?: string }> {
  const cleanVote = stripUndefined(vote);
  let voteSaved = false;

  try {
    await setDoc(doc(db, 'votes', vote.id), cleanVote, { merge: true });
    voteSaved = true;
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, `votes/${vote.id}`);
    return {
      ok: false,
      voteSaved: false,
      countersUpdated: false,
      error: extractReadableError(error),
    };
  }

  try {
    await updateDoc(doc(db, 'proposals', updatedPoll.id), {
      pollOptions: stripUndefined(updatedPoll.pollOptions || []),
      totalVotes: updatedPoll.totalVotes,
      approvalRate: updatedPoll.approvalRate,
    });
    return { ok: true, voteSaved: true, countersUpdated: true };
  } catch (error) {
    logStructuredError(error, OperationType.UPDATE, `proposals/${updatedPoll.id}`);
    return {
      ok: false,
      voteSaved,
      countersUpdated: false,
      error: extractReadableError(error),
    };
  }
}

/**
 * KULLANICI DOĞRULAMA SEVİYESİ YÜKSELDİĞİNDE GEÇMİŞ OYLARI OTOMATİK YÜKSELTİR
 * (Hem öneri maddeleri hem anket oyları için çalışır)
 */
export function computeUpgradedVotesAndItems(
  votes: VoteRecord[],
  items: ProposalItem[],
  newProfile: CitizenProfile,
  proposals: Proposal[] = []
): {
  upgradedCount: number;
  updatedVotes: VoteRecord[];
  updatedItems: ProposalItem[];
  updatedProposals: Proposal[];
  touchedVoteRecords: VoteRecord[];
  touchedItems: ProposalItem[];
  touchedPolls: Proposal[];
} {
  const newTier = newProfile.tier;
  let upgradedCount = 0;

  const itemsMap = new Map<string, ProposalItem>();
  items.forEach((item) => {
    itemsMap.set(item.id, {
      ...item,
      votesByTier: {
        tier1: { ...item.votesByTier.tier1 },
        tier2: { ...item.votesByTier.tier2 },
        tier3: { ...item.votesByTier.tier3 },
        tier4: { ...item.votesByTier.tier4 },
      },
    });
  });

  const pollsMap = new Map<string, Proposal>();
  proposals.forEach((p) => {
    if (p.kind === 'poll' && Array.isArray(p.pollOptions)) {
      pollsMap.set(p.id, {
        ...p,
        pollOptions: p.pollOptions.map((opt) => ({
          ...opt,
          votesByTier: { ...opt.votesByTier },
        })),
      });
    }
  });

  const touchedVoteRecords: VoteRecord[] = [];
  const touchedItemIds = new Set<string>();
  const touchedPollIds = new Set<string>();

  const updatedVotes = votes.map((vote) => {
    if (vote.tier >= newTier) return vote;

    const oldBucket = tierKey(vote.tier);
    const newBucket = tierKey(newTier);

    if (vote.pollOptionId) {
      const targetPoll = pollsMap.get(vote.proposalId);
      if (targetPoll && targetPoll.pollOptions) {
        const opt = targetPoll.pollOptions.find((o) => o.id === vote.pollOptionId);
        if (opt) {
          opt.votesByTier[oldBucket] = Math.max(0, opt.votesByTier[oldBucket] - 1);
          opt.votesByTier[newBucket] += 1;
          touchedPollIds.add(targetPoll.id);
        }
      }
    } else {
      const targetItem = itemsMap.get(vote.itemId);
      if (targetItem) {
        targetItem.votesByTier[oldBucket][vote.choice] = Math.max(
          0,
          targetItem.votesByTier[oldBucket][vote.choice] - 1
        );
        targetItem.votesByTier[newBucket][vote.choice] += 1;
        touchedItemIds.add(targetItem.id);
      }
    }

    upgradedCount += 1;
    const upgradedVote: VoteRecord = {
      ...vote,
      tier: newTier,
      uid: newProfile.uid || vote.uid,
      voterToken: newProfile.tcknHash
        ? formatHashPreview(newProfile.tcknHash)
        : newProfile.uid || vote.voterToken,
      tcknHashPreview: newProfile.tcknHash ? formatHashPreview(newProfile.tcknHash) : vote.tcknHashPreview,
      timestamp: new Date().toISOString(),
    };
    touchedVoteRecords.push(upgradedVote);
    return upgradedVote;
  });

  const updatedItems = items.map((item) => itemsMap.get(item.id) || item);
  const updatedProposals = proposals.map((p) => pollsMap.get(p.id) || p);
  const touchedItems = Array.from(touchedItemIds)
    .map((id) => itemsMap.get(id))
    .filter((i): i is ProposalItem => Boolean(i));
  const touchedPolls = Array.from(touchedPollIds)
    .map((id) => pollsMap.get(id))
    .filter((p): p is Proposal => Boolean(p));

  return {
    upgradedCount,
    updatedVotes,
    updatedItems,
    updatedProposals,
    touchedVoteRecords,
    touchedItems,
    touchedPolls,
  };
}

export async function syncUpgradedVotesToFirestore(
  touchedVotes: VoteRecord[],
  touchedItems: ProposalItem[],
  touchedPolls: Proposal[] = []
): Promise<void> {
  if (touchedVotes.length === 0) return;
  try {
    const batch = writeBatch(db);
    touchedVotes.forEach((v) => {
      batch.set(doc(db, 'votes', v.id), stripUndefined(v), { merge: true });
    });
    touchedItems.forEach((item) => {
      batch.update(doc(db, 'items', item.id), {
        votesByTier: stripUndefined(item.votesByTier),
      });
    });
    touchedPolls.forEach((poll) => {
      batch.update(doc(db, 'proposals', poll.id), {
        pollOptions: stripUndefined(poll.pollOptions || []),
      });
    });
    await batch.commit();
  } catch (error) {
    logStructuredError(error, OperationType.UPDATE, 'votes-tier-upgrade');
  }
}

export async function syncProposalToFirestore(
  proposal: Proposal
): Promise<{ ok: boolean; error?: string }> {
  try {
    await setDoc(doc(db, 'proposals', proposal.id), stripUndefined(proposal));
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, `proposals/${proposal.id}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function syncProposalArchiveRequestToFirestore(
  proposalId: string,
  params: {
    archiveRequested: boolean;
    archiveRequestReason?: string;
    archiveRequestedAt?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await updateDoc(doc(db, 'proposals', proposalId), {
      archiveRequested: params.archiveRequested,
      archiveRequestReason: params.archiveRequestReason || '',
      archiveRequestedAt: params.archiveRequestedAt || '',
    });
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.UPDATE, `proposals/${proposalId}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function syncItemToFirestore(
  item: ProposalItem
): Promise<{ ok: boolean; error?: string }> {
  try {
    await setDoc(doc(db, 'items', item.id), stripUndefined(item));
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, `items/${item.id}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function syncCommentToFirestore(
  comment: ItemComment
): Promise<{ ok: boolean; error?: string }> {
  try {
    await setDoc(doc(db, 'comments', comment.id), stripUndefined(comment));
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, `comments/${comment.id}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function deleteProposalFromFirestore(
  proposalId: string,
  itemIds: string[],
  commentIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'proposals', proposalId));
    itemIds.forEach((id) => batch.delete(doc(db, 'items', id)));
    commentIds.forEach((id) => batch.delete(doc(db, 'comments', id)));
    await batch.commit();
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.DELETE, `proposals/${proposalId}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function deleteItemFromFirestore(
  itemId: string,
  commentIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'items', itemId));
    commentIds.forEach((id) => batch.delete(doc(db, 'comments', id)));
    await batch.commit();
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.DELETE, `items/${itemId}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function deleteCommentFromFirestore(
  commentId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await deleteDoc(doc(db, 'comments', commentId));
    return { ok: true };
  } catch (error) {
    logStructuredError(error, OperationType.DELETE, `comments/${commentId}`);
    return { ok: false, error: extractReadableError(error) };
  }
}

export async function syncCommentSupportToFirestore(commentId: string, supportCount: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'comments', commentId), { supportCount });
  } catch (error) {
    logStructuredError(error, OperationType.UPDATE, `comments/${commentId}`);
  }
}

const CONTENT_TYPE_LABELS: Record<'proposal' | 'poll' | 'item' | 'comment' | 'alternative', string> = {
  proposal: 'Öneri Klasörü',
  poll: 'Anket',
  item: 'Öneri Maddesi',
  comment: 'Görüş / Yorum',
  alternative: 'Alternatif Madde Taslağı',
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildRejectionEmailContent(params: {
  toEmail: string;
  authorName: string;
  contentType: 'proposal' | 'poll' | 'item' | 'comment' | 'alternative';
  contentTitle: string;
  reason: string;
}): { subject: string; text: string; html: string; mailtoUrl: string } {
  const typeLabel = CONTENT_TYPE_LABELS[params.contentType];
  const safeReason = params.reason.trim() || 'Topluluk yayın ve moderasyon ilkelerine uygun bulunmadı.';
  const subject = `demokratiktoplum · ${typeLabel} İnceleme Sonucu`;

  const text = [
    `Merhaba ${params.authorName || 'Katılımcımız'},`,
    '',
    `demokratiktoplum platformuna gönderdiğiniz "${params.contentTitle}" başlıklı ${typeLabel.toLowerCase()} moderasyon ekibimiz tarafından incelenmiş ve mevcut haliyle yayına alınamamıştır.`,
    '',
    `Red Gerekçesi:`,
    safeReason,
    '',
    `İçeriğinizi bu geri bildirim doğrultusunda düzenleyerek yeniden gönderebilirsiniz.`,
    '',
    `Katılımınız için teşekkür ederiz,`,
    `demokratiktoplum Moderasyon Ekibi`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #161816; line-height: 1.6;">
      <div style="padding: 20px 24px; background: #141614; color: #F7F7F4; border-radius: 12px 12px 0 0;">
        <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #8FDDB4; font-weight: 700;">demokratiktoplum</div>
        <h2 style="margin: 6px 0 0; font-size: 18px;">${escapeHtml(typeLabel)} İnceleme Sonucu</h2>
      </div>
      <div style="padding: 24px; border: 1px solid #E2E5E2; border-top: 0; border-radius: 0 0 12px 12px; background: #FFFFFF;">
        <p style="margin: 0 0 12px;">Merhaba <strong>${escapeHtml(params.authorName || 'Katılımcımız')}</strong>,</p>
        <p style="margin: 0 0 14px;">Platformumuza gönderdiğiniz <strong>“${escapeHtml(params.contentTitle)}”</strong> başlıklı ${escapeHtml(typeLabel.toLowerCase())} moderasyon ekibimiz tarafından incelenmiş ve mevcut haliyle yayına alınamamıştır.</p>
        <div style="padding: 14px 16px; background: #F5F7F5; border-left: 4px solid #166B45; border-radius: 6px; margin: 0 0 16px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #526158; font-weight: 700; margin-bottom: 4px;">Red Gerekçesi</div>
          <div style="white-space: pre-wrap; color: #161816;">${escapeHtml(safeReason)}</div>
        </div>
        <p style="margin: 0 0 16px; font-size: 13px; color: #4A554E;">İçeriğinizi bu geri bildirim doğrultusunda düzenleyerek yeniden onaya gönderebilirsiniz.</p>
        <p style="margin: 0; font-size: 13px; color: #4A554E;">Katılımınız için teşekkür ederiz,<br/><strong>demokratiktoplum Moderasyon Ekibi</strong></p>
      </div>
    </div>
  `.trim();

  const mailtoUrl = `mailto:${encodeURIComponent(params.toEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(text)}`;

  return { subject, text, html, mailtoUrl };
}

/**
 * Reddedilen içeriğin doğrulanmış e-posta adresine sahip yazarına geri bildirim e-postasını
 * `mail` koleksiyonuna yazar (otomatik e-posta servisi kuyruğu) ve anında gönderim için mailto URL döndürür.
 */
export async function queueRejectionEmailInFirestore(params: {
  toEmail: string;
  authorUid: string;
  authorName: string;
  contentType: 'proposal' | 'poll' | 'item' | 'comment' | 'alternative';
  contentId: string;
  contentTitle: string;
  reason: string;
}): Promise<{ queued: boolean; mailtoUrl: string; error?: string }> {
  const { subject, text, html, mailtoUrl } = buildRejectionEmailContent({
    toEmail: params.toEmail,
    authorName: params.authorName,
    contentType: params.contentType,
    contentTitle: params.contentTitle,
    reason: params.reason,
  });

  const mailId = `rej_${params.contentType}_${params.contentId}_${Date.now()}`.replace(/[^a-zA-Z0-9_-]/g, '_');

  try {
    await setDoc(
      doc(db, 'mail', mailId),
      stripUndefined({
        to: [params.toEmail],
        message: {
          subject,
          text,
          html,
        },
        meta: {
          type: 'moderation_rejection',
          contentType: params.contentType,
          contentId: params.contentId,
          contentTitle: params.contentTitle,
          authorUid: params.authorUid,
          reason: params.reason.trim(),
          createdAt: new Date().toISOString(),
        },
      })
    );
    return { queued: true, mailtoUrl };
  } catch (error) {
    logStructuredError(error, OperationType.WRITE, `mail/${mailId}`);
    return { queued: false, mailtoUrl, error: extractReadableError(error) };
  }
}

