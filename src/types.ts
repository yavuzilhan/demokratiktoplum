/**
 * DEMOKRATİK TOPLUM - TİP VE VERİ MODELLERİ
 * 4 Kademeli Doğrulama, SHA-256 TCKN Güvenliği ve Kademeli Oy Sistemi
 */

export type ModerationStatus = 'draft' | 'approved' | 'pending' | 'rejected' | 'archived';

export type ContentKind = 'proposal' | 'poll';

export type VoteChoice = 'accept' | 'reject' | 'abstain';

export type CommentType = 'comment' | 'alternative';

/**
 * 4 Kademeli Doğrulama Seviyesi:
 * 1: Misafir Kullanıcı (IP + MAC tekil, max 1)
 * 2: E-posta Doğrulanmış Üye (IP + MAC max 3 hesap, onaylı yeni öneri ve anket ekleme)
 * 3: E-posta + Telefon Doğrulanmış Üye (IP + MAC paylaşım limiti kalkar, yorum yetkisi açılır)
 * 4: E-posta + Telefon + T.C. Kimlik (SHA-256) Doğrulanmış Üye (En yüksek güven sınıfı)
 */
export type VerificationTier = 1 | 2 | 3 | 4;

export type VoteTrustFilter = 'all' | 'tier2plus' | 'tier3plus' | 'tier4only';

export type AuthProviderType = 'guest' | 'email' | 'google' | 'apple';

export interface VoteCounts {
  accept: number;
  reject: number;
  abstain: number;
}

export interface TierVoteBreakdown {
  tier1: VoteCounts;
  tier2: VoteCounts;
  tier3: VoteCounts;
  tier4: VoteCounts;
}

export interface PollOptionTierCounts {
  tier1: number;
  tier2: number;
  tier3: number;
  tier4: number;
}

export interface PollOption {
  id: string;
  label: string;
  shortName?: string;
  description?: string;
  logoUrl?: string;
  logoId?: string;
  color?: string;
  votes: number;
  votesByTier: PollOptionTierCounts;
}

export interface ProposalItem {
  id: string;
  proposalId: string;
  itemNumber: number;
  title: string;
  content: string;
  status: ModerationStatus;
  createdAt: string;
  submittedBy: string;
  submitterUid?: string;
  isVerifiedSubmitter: boolean;
  votes: VoteCounts;
  votesByTier: TierVoteBreakdown;
  commentsCount: number;
  alternativesCount: number;
  rejectionReason?: string;
  rejectedAt?: string;
}

export interface Proposal {
  id: string;
  kind?: ContentKind; // Varsayılan: 'proposal' | Çoktan seçmeli anket: 'poll'
  title: string;
  slug: string;
  category: string;
  summary: string;
  description: string;
  authorName: string;
  authorUid?: string;
  authorTier?: VerificationTier;
  isAuthorVerified: boolean;
  createdAt: string;
  status: ModerationStatus;
  tags: string[];
  totalVotes: number;
  approvalRate: number; // Önerilerde 0 - 100 kabul oranı; anketlerde öndeki şıkkın yüzdesi
  itemsCount: number; // Önerilerde madde sayısı; anketlerde şık sayısı
  pollOptions?: PollOption[];
  rejectionReason?: string;
  rejectedAt?: string;
  /** Yazar tarafından gönderilen arşive (pasif duruma) alma talebi (yönetici onayı gerektirir) */
  archiveRequested?: boolean;
  archiveRequestReason?: string;
  archiveRequestedAt?: string;
  archivedAt?: string;
}

export interface ItemComment {
  id: string;
  itemId: string;
  proposalId: string;
  itemNumber: number;
  proposalTitle: string;
  authorName: string;
  authorUid?: string;
  authorTier?: VerificationTier;
  isVerified: boolean;
  type: CommentType; // 'comment' = fikir/değerlendirme (Seviye 3+), 'alternative' = alternatif madde önerisi (Seviye 4)
  text: string;
  alternativeDraft?: string;
  supportCount: number;
  createdAt: string;
  editedAt?: string;
  /** Son kullanıcı düzenleme tarihi (YYYY-MM-DD) — günde 1 düzenleme limiti için */
  lastEditedDate?: string;
  status: ModerationStatus;
  rejectionReason?: string;
  rejectedAt?: string;
}

export interface RejectionEmailResult {
  ok: boolean;
  contentType: 'proposal' | 'poll' | 'item' | 'comment' | 'alternative';
  contentTitle: string;
  authorName: string;
  reason: string;
  email?: string;
  emailVerified: boolean;
  queuedToMailCollection: boolean;
  mailtoUrl?: string;
  error?: string;
}

export interface VoteRecord {
  id: string;
  itemId: string; // Öneri maddesi ID'si veya anket için 'poll_' + proposalId
  proposalId: string;
  choice: VoteChoice;
  /** Anket oylamalarında seçilen şık ID'si */
  pollOptionId?: string;
  tier: VerificationTier;
  uid?: string;
  timestamp: string;
  /** Son oy değiştirme tarihi (YYYY-MM-DD) — günde 1 kez değiştirme limiti için */
  lastChangedDate?: string;
  changeCountToday?: number;
  ipMasked: string;
  deviceFingerprint: string;
  voterToken: string;
  tcknHashPreview?: string;
}

export interface CitizenProfile {
  uid?: string;
  isVerified: boolean; // true when tier === 4
  tier: VerificationTier;
  fullName: string;
  email?: string;
  emailVerified: boolean;
  phoneMasked?: string;
  phoneVerified: boolean;
  /** Yalnızca tek yönlü SHA-256 özeti saklanır; ham TCKN ASLA tutulmaz */
  tcknHash?: string;
  tcknVerified: boolean;
  authProvider: AuthProviderType;
  isAdmin?: boolean;
  ip: string;
  deviceFingerprint: string;
  verifiedAt?: string;
}

export interface DeviceQuotaRecord {
  deviceKey: string;
  guestCount: number;
  tier2UserIds: string[];
  updatedAt: string;
}

export interface SecurityLog {
  id: string;
  action: string;
  ipMasked: string;
  deviceFingerprint: string;
  tier: VerificationTier;
  tcknStatus: string;
  timestamp: string;
  details: string;
}

export type ProposalSortOption =
  | 'popular'          // En Çok Tartışılan / Popüler
  | 'approval_high'    // En Yüksek Kabul Oranı
  | 'votes_high'       // En Çok Oy Alanlar
  | 'newest'           // En Yeni Eklenenler
  | 'items_high';      // Madde / Şık Sayısına Göre

export type ItemSortOption =
  | 'number'           // Madde Sırasına Göre (1, 2, 3...)
  | 'score'            // Oylamadaki Puanına Göre (Net Skor: Kabul - Red)
  | 'approval_rate'    // Kabul Oranına Göre (%)
  | 'discussion'       // En Çok Tartışılan / Katkı Alan
  | 'has_alternative'; // Alternatif Önerisi Olanlar

export interface AppSettings {
  categories: string[];
  defaultTags: string[];
  platformSubtitle: string;
  heroDescription: string;
  /** Yöneticinin ana sayfada Öne Çıkan olarak sabitlediği öneri veya anket ID'si (boşsa otomatik en çok oy alan) */
  featuredProposalId?: string;
  tier2MaxAccountsPerDevice: number;
  minTierToComment: VerificationTier;
  minTierToPropose: VerificationTier;
  requireAdminModeration: boolean;
  /** Anti-spam kuralları (yönetici panelinden düzenlenebilir) */
  maxVoteChangesPerDay: number;
  maxCommentEditsPerDay: number;
  maxDailyCommentsPerUser: number;
  maxDailyProposalsPerUser: number;
  actionCooldownSeconds: number;
  blockUrlsInComments: boolean;
  updatedAt: string;
}
