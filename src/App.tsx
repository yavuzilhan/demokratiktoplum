import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  SlidersHorizontal,
  Vote,
  FolderOpen,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  auth,
  FirestoreConnectionState,
} from './firebase';
import {
  AppSettings,
  Proposal,
  ProposalItem,
  ItemComment,
  VoteChoice,
  VoteRecord,
  CitizenProfile,
  ProposalSortOption,
  VerificationTier,
} from './types';
import {
  getStoredAppSettings,
  saveStoredAppSettings,
  getStoredProposals,
  saveProposals,
  getStoredItems,
  saveItems,
  getStoredComments,
  saveComments,
  getStoredVotes,
  saveVotes,
  getCitizenProfile,
  saveCitizenProfile,
  getStoredTheme,
  saveStoredTheme,
  addSecurityLog,
  getSupportedAlternatives,
  saveSupportedAlternatives,
} from './utils/storage';
import { DARK_THEME, LIGHT_THEME, ThemeColors, applyThemeToDOM } from './themeConfig';
import {
  computeTrustReliabilityScore,
  distributeInitialVotesByTier,
  formatHashPreview,
  maskIP,
  tierKey,
} from './utils/tcknValidator';
import {
  checkActionRateLimit,
  getTodayDateKey,
  recordDailyAction,
  validateContentAntiSpam,
} from './utils/antiSpam';
import {
  computeUpgradedVotesAndItems,
  deleteCommentFromFirestore,
  deleteItemFromFirestore,
  deleteProposalFromFirestore,
  fetchAdminArchiveFromFirestore,
  fetchAppSettingsFromFirestore,
  fetchProposalDetailsFromFirestore,
  fetchProposalsFromFirestore,
  fetchUserVotesFromFirestore,
  loadUserProfileFromFirestore,
  saveAppSettingsToFirestore,
  seedArchiveToFirestore,
  syncCommentSupportToFirestore,
  syncCommentToFirestore,
  syncItemToFirestore,
  syncProposalToFirestore,
  syncUpgradedVotesToFirestore,
  syncVoteToFirestore,
} from './services/firestoreService';
import { Header } from './components/Header';
import { BrandLockup } from './components/BrandMark';
import { FolderIcon } from './components/FolderIcon';
import { ProposalCard } from './components/ProposalCard';
import { ProposalDetail } from './components/ProposalDetail';
import { VerificationModal } from './components/VerificationModal';
import { CreateProposalModal } from './components/CreateProposalModal';
import { AddItemModal } from './components/AddItemModal';
import { AdminPanel } from './components/AdminPanel';
import { ThemeConfigModal } from './components/ThemeConfigModal';
import { BrandGuideModal } from './components/BrandGuideModal';

export default function App() {
  // Persistence state
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [items, setItems] = useState<ProposalItem[]>([]);
  const [comments, setComments] = useState<ItemComment[]>([]);
  const [votes, setVotes] = useState<VoteRecord[]>([]);
  const [citizen, setCitizen] = useState<CitizenProfile>(() => getCitizenProfile());
  const [activeTheme, setActiveTheme] = useState<ThemeColors>(() => getStoredTheme());
  const [appSettings, setAppSettings] = useState<AppSettings>(() => getStoredAppSettings());
  const [firestoreState, setFirestoreState] =
    useState<FirestoreConnectionState>('checking');

  // Navigation & View state
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [isAdminView, setIsAdminView] = useState(false);

  // Modals
  const [isVerificationOpen, setIsVerificationOpen] = useState(false);
  const [verificationModalOptions, setVerificationModalOptions] = useState<{
    step?: VerificationTier;
    authMode?: 'login' | 'register';
  }>({});
  const [isCreateProposalOpen, setIsCreateProposalOpen] = useState(false);
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [addItemProposalId, setAddItemProposalId] = useState<string | null>(null);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isBrandGuideOpen, setIsBrandGuideOpen] = useState(false);

  const openVerificationModal = (options?: {
    step?: VerificationTier;
    authMode?: 'login' | 'register';
  }) => {
    setVerificationModalOptions(options || {});
    setIsVerificationOpen(true);
  };

  // Search & Filter state for Main Screen
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortOption, setSortOption] = useState<ProposalSortOption>('popular');

  // UI Helpers
  const [supportedAlternatives, setSupportedAlternatives] = useState<Record<string, boolean>>(() =>
    getSupportedAlternatives()
  );
  const [scrollProgress, setScrollProgress] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Session-level caches to prevent redundant Firestore reads when re-opening folders or admin panel
  const fetchedProposalIdsRef = useRef<Set<string>>(new Set());
  const fetchedAdminArchiveRef = useRef<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  // Scroll progress bar + "/" search shortcut
  useEffect(() => {
    const onScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !selectedProposalId &&
        !isAdminView &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedProposalId, isAdminView]);

  // Boot: Load local cache, test Firestore connection, and sync Firebase Auth
  useEffect(() => {
    const loadedProposals = getStoredProposals();
    const loadedItems = getStoredItems();
    const loadedComments = getStoredComments();
    const loadedVotes = getStoredVotes();
    const loadedTheme = getStoredTheme();
    const loadedCitizen: CitizenProfile = {
      ...getCitizenProfile(),
      // Admin yetkisi yalnızca Firestore users/{uid} belgesindeki admin === true alanı ile açılır
      isAdmin: false,
    };

    setProposals(loadedProposals);
    setItems(loadedItems);
    setComments(loadedComments);
    setVotes(loadedVotes);
    setActiveTheme(loadedTheme);
    setCitizen(loadedCitizen);
    applyThemeToDOM(loadedTheme);

    // Ana sayfada YALNIZCA onaylı klasör başlıklarını ve tek belge sabitleri (settings/app_config) oku
    Promise.all([fetchProposalsFromFirestore(), fetchAppSettingsFromFirestore()]).then(
      ([remote, remoteSettings]) => {
        setFirestoreState(remote.connectionState);
        if (remote.proposals && remote.proposals.length > 0) {
          setProposals(remote.proposals);
          saveProposals(remote.proposals);
        }
        if (remoteSettings) {
          setAppSettings(remoteSettings);
          saveStoredAppSettings(remoteSettings);
        }
      }
    );

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        fetchedAdminArchiveRef.current = false;
        setIsAdminView(false);
        setSupportedAlternatives({});
        setCitizen((prev) => {
          const hasStaleUser = Boolean(
            prev.uid ||
              prev.email ||
              prev.phoneMasked ||
              prev.tcknHash ||
              prev.isAdmin ||
              prev.tier > 1 ||
              prev.authProvider !== 'guest' ||
              prev.fullName !== 'Misafir Katılımcı'
          );
          if (!hasStaleUser) return prev;
          const cleanGuest: CitizenProfile = {
            isVerified: false,
            tier: 1,
            fullName: 'Misafir Katılımcı',
            emailVerified: false,
            phoneVerified: false,
            tcknVerified: false,
            authProvider: 'guest',
            isAdmin: false,
            ip: prev.ip,
            deviceFingerprint: prev.deviceFingerprint,
          };
          saveCitizenProfile(cleanGuest);
          return cleanGuest;
        });
        return;
      }

      const current = getCitizenProfile();
      const remoteProfile = await loadUserProfileFromFirestore(fbUser.uid);

      const providerId = fbUser.providerData[0]?.providerId || 'password';
      const authProvider: CitizenProfile['authProvider'] =
        providerId.includes('google')
          ? 'google'
          : providerId.includes('apple')
          ? 'apple'
          : 'email';

      const emailVerified =
        fbUser.emailVerified || authProvider === 'google' || authProvider === 'apple';
      const phoneVerified = Boolean(remoteProfile?.phoneVerified || current.phoneVerified);
      const tcknVerified = Boolean(remoteProfile?.tcknVerified || current.tcknVerified);

      const computedTier: VerificationTier = tcknVerified
        ? 4
        : phoneVerified
        ? 3
        : emailVerified
        ? 2
        : 1;

      // Yönetim yetkisi SADECE Firestore users/{uid} belgesinde admin === true ise geçerlidir
      const isAdminFromDb = remoteProfile?.admin === true;

      const merged: CitizenProfile = {
        ...current,
        uid: fbUser.uid,
        fullName:
          remoteProfile?.fullName ||
          fbUser.displayName ||
          (current.fullName !== 'Misafir Katılımcı' ? current.fullName : fbUser.email?.split('@')[0] || 'Üye'),
        email: fbUser.email || current.email,
        emailVerified,
        phoneMasked: remoteProfile?.phoneMasked || current.phoneMasked,
        phoneVerified,
        tcknHash: remoteProfile?.tcknHash || current.tcknHash,
        tcknVerified,
        tier: Math.max(computedTier, (remoteProfile?.tier as VerificationTier) || 1) as VerificationTier,
        isVerified: computedTier === 4,
        authProvider,
        isAdmin: isAdminFromDb,
      };

      setCitizen(merged);
      saveCitizenProfile(merged);

      // Oturum açan kullanıcının Firestore'daki kendi geçmiş oylarını yerel oy listesiyle birleştir
      fetchUserVotesFromFirestore(fbUser.uid).then((remoteVotes) => {
        if (remoteVotes && remoteVotes.length > 0) {
          setVotes((prev) => {
            const byItem = new Map<string, VoteRecord>();
            prev.forEach((v) => byItem.set(v.itemId, v));
            remoteVotes.forEach((v) => byItem.set(v.itemId, v));
            const mergedVotes = Array.from(byItem.values());
            saveVotes(mergedVotes);
            return mergedVotes;
          });
        }
      });

      if (!isAdminFromDb) {
        fetchedAdminArchiveRef.current = false;
        setIsAdminView(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Lazy-load: Yalnızca kullanıcı bir klasörü açtığında o klasörün maddelerini ve yorumlarını oku (oturum başına 1 kez)
  useEffect(() => {
    if (!selectedProposalId) return;
    if (firestoreState === 'offline' || firestoreState === 'rules_pending') return;
    if (fetchedProposalIdsRef.current.has(selectedProposalId)) return;

    fetchedProposalIdsRef.current.add(selectedProposalId);
    fetchProposalDetailsFromFirestore(selectedProposalId, citizen.isAdmin === true).then((details) => {
      if (details.items && details.items.length > 0) {
        const normalized = details.items.map((item) =>
          item.votesByTier
            ? item
            : { ...item, votesByTier: distributeInitialVotesByTier(item.votes) }
        );
        setItems((prev) => {
          const otherItems = prev.filter((i) => i.proposalId !== selectedProposalId);
          const merged = [...otherItems, ...normalized];
          saveItems(merged);
          return merged;
        });
      }
      if (details.comments && details.comments.length > 0) {
        setComments((prev) => {
          const otherComments = prev.filter((c) => c.proposalId !== selectedProposalId);
          const merged = [...otherComments, ...details.comments!];
          saveComments(merged);
          return merged;
        });
      }
    });
  }, [selectedProposalId, citizen.isAdmin, firestoreState]);

  // On-demand Admin Archive: Yalnızca yetkili yönetici Yönetim Panelini açtığında onay bekleyen tüm kayıtları oku
  useEffect(() => {
    if (!isAdminView || citizen.isAdmin !== true) return;
    if (fetchedAdminArchiveRef.current) return;

    fetchedAdminArchiveRef.current = true;
    fetchAdminArchiveFromFirestore().then((adminArchive) => {
      setFirestoreState(adminArchive.connectionState);
      if (adminArchive.proposals && adminArchive.proposals.length > 0) {
        setProposals(adminArchive.proposals);
        saveProposals(adminArchive.proposals);
      }
      if (adminArchive.items && adminArchive.items.length > 0) {
        const normalized = adminArchive.items.map((item) =>
          item.votesByTier
            ? item
            : { ...item, votesByTier: distributeInitialVotesByTier(item.votes) }
        );
        setItems(normalized);
        saveItems(normalized);
      }
      if (adminArchive.comments && adminArchive.comments.length > 0) {
        setComments(adminArchive.comments);
        saveComments(adminArchive.comments);
      }
    });
  }, [isAdminView, citizen.isAdmin]);

  // Quick theme mode toggle for Header
  const handleToggleTheme = () => {
    const nextTheme = activeTheme.mode === 'dark' ? LIGHT_THEME : DARK_THEME;
    setActiveTheme(nextTheme);
    saveStoredTheme(nextTheme);
    applyThemeToDOM(nextTheme);
  };

  // Map user votes for fast lookup: itemId -> VoteRecord
  const userVotesMap = useMemo(() => {
    const map: Record<string, VoteRecord> = {};
    votes.forEach((v) => {
      map[v.itemId] = v;
    });
    return map;
  }, [votes]);

  // Per-proposal verified vote trust % (Tier 3 + Tier 4 share)
  const proposalTrustMap = useMemo(() => {
    const map: Record<string, number> = {};
    proposals.forEach((p) => {
      const pItems = items.filter((i) => i.proposalId === p.id && i.status === 'approved');
      if (pItems.length === 0) {
        map[p.id] = 75;
        return;
      }
      const combined = pItems.reduce(
        (acc, it) => ({
          tier1: {
            accept: acc.tier1.accept + it.votesByTier.tier1.accept,
            reject: acc.tier1.reject + it.votesByTier.tier1.reject,
            abstain: acc.tier1.abstain + it.votesByTier.tier1.abstain,
          },
          tier2: {
            accept: acc.tier2.accept + it.votesByTier.tier2.accept,
            reject: acc.tier2.reject + it.votesByTier.tier2.reject,
            abstain: acc.tier2.abstain + it.votesByTier.tier2.abstain,
          },
          tier3: {
            accept: acc.tier3.accept + it.votesByTier.tier3.accept,
            reject: acc.tier3.reject + it.votesByTier.tier3.reject,
            abstain: acc.tier3.abstain + it.votesByTier.tier3.abstain,
          },
          tier4: {
            accept: acc.tier4.accept + it.votesByTier.tier4.accept,
            reject: acc.tier4.reject + it.votesByTier.tier4.reject,
            abstain: acc.tier4.abstain + it.votesByTier.tier4.abstain,
          },
        }),
        {
          tier1: { accept: 0, reject: 0, abstain: 0 },
          tier2: { accept: 0, reject: 0, abstain: 0 },
          tier3: { accept: 0, reject: 0, abstain: 0 },
          tier4: { accept: 0, reject: 0, abstain: 0 },
        }
      );
      map[p.id] = computeTrustReliabilityScore(combined).verifiedSharePct;
    });
    return map;
  }, [proposals, items]);

  // Aggregate archive stats
  const archiveStats = useMemo(() => {
    const approvedProposals = proposals.filter((p) => p.status === 'approved');
    const approvedItems = items.filter((i) => i.status === 'approved');
    const totalVotes = approvedProposals.reduce((acc, p) => acc + p.totalVotes, 0);
    const totalAlts = approvedItems.reduce((acc, i) => acc + i.alternativesCount, 0);
    return {
      totalVotes,
      itemsCount: approvedItems.length,
      altsCount: totalAlts,
      foldersCount: approvedProposals.length,
    };
  }, [proposals, items]);

  // Featured Spotlight dossier (highest totalVotes among approved proposals)
  const featuredProposal = useMemo(() => {
    const approved = proposals.filter((p) => p.status === 'approved');
    if (approved.length === 0) return null;
    return [...approved].sort((a, b) => b.totalVotes - a.totalVotes)[0];
  }, [proposals]);

  const featuredSampleItem = useMemo(() => {
    if (!featuredProposal) return null;
    return (
      items.find((i) => i.proposalId === featuredProposal.id && i.status === 'approved') || null
    );
  }, [featuredProposal, items]);

  // Categories extraction: DB-backed managed categories + any extra category used in proposals
  const categories = useMemo(() => {
    const set = new Set<string>(appSettings.categories);
    proposals.forEach((p) => {
      if (p.category && (p.status === 'approved' || isAdminView)) set.add(p.category);
    });
    return Array.from(set);
  }, [appSettings.categories, proposals, isAdminView]);

  // Filter and sort proposals
  const filteredAndSortedProposals = useMemo(() => {
    let list = proposals.filter((p) => p.status === 'approved' || isAdminView);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category === selectedCategory);
    }

    return [...list].sort((a, b) => {
      if (sortOption === 'popular') {
        return b.totalVotes * 1.5 + b.itemsCount * 5 - (a.totalVotes * 1.5 + a.itemsCount * 5);
      }
      if (sortOption === 'approval_high') return b.approvalRate - a.approvalRate;
      if (sortOption === 'votes_high') return b.totalVotes - a.totalVotes;
      if (sortOption === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortOption === 'items_high') return b.itemsCount - a.itemsCount;
      return 0;
    });
  }, [proposals, searchQuery, selectedCategory, sortOption, isAdminView]);

  // Pending count for Admin badge
  const pendingCount = useMemo(() => {
    const pCount = proposals.filter((p) => p.status === 'pending').length;
    const iCount = items.filter((i) => i.status === 'pending').length;
    const cCount = comments.filter((c) => c.status === 'pending').length;
    return pCount + iCount + cCount;
  }, [proposals, items, comments]);

  // Save profile + AUTOMATICALLY UPGRADE ALL PREVIOUS VOTES TO NEW TIER
  const handleSaveProfile = (newProfile: CitizenProfile, upgradeNote?: string) => {
    const previousTier = citizen.tier;
    setCitizen(newProfile);
    saveCitizenProfile(newProfile);

    if (newProfile.tier > previousTier && votes.length > 0) {
      const {
        upgradedCount,
        updatedVotes,
        updatedItems,
        touchedVoteRecords,
        touchedItems,
      } = computeUpgradedVotesAndItems(votes, items, newProfile);

      if (upgradedCount > 0) {
        setVotes(updatedVotes);
        saveVotes(updatedVotes);
        setItems(updatedItems);
        saveItems(updatedItems);
        syncUpgradedVotesToFirestore(touchedVoteRecords, touchedItems);

        addSecurityLog(
          'Oylar Otomatik Yükseltildi',
          `${newProfile.fullName} Seviye ${previousTier} → Seviye ${newProfile.tier} geçişi yaptı; geçmiş ${upgradedCount} oyu otomatik olarak Seviye ${newProfile.tier} sınıfına taşındı.`
        );
        showToast(
          `Seviye ${newProfile.tier} aktif! Geçmiş ${upgradedCount} oyunuz otomatik olarak Seviye ${newProfile.tier} sınıfına yükseltildi.`
        );
        return;
      }
    }

    if (upgradeNote) {
      addSecurityLog('Doğrulama Güncellendi', upgradeNote);
      showToast(upgradeNote);
    }
  };

  // Sign out from Firebase Auth and completely clear all signed-out user state
  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign-out error if already signed out
    }
    const guestProfile: CitizenProfile = {
      isVerified: false,
      tier: 1,
      fullName: 'Misafir Katılımcı',
      emailVerified: false,
      phoneVerified: false,
      tcknVerified: false,
      authProvider: 'guest',
      isAdmin: false,
      ip: citizen.ip,
      deviceFingerprint: citizen.deviceFingerprint,
    };
    fetchedAdminArchiveRef.current = false;
    setIsAdminView(false);
    setSupportedAlternatives({});
    setIsCreateProposalOpen(false);
    setIsAddItemOpen(false);
    setAddItemProposalId(null);
    setVerificationModalOptions({});
    setCitizen(guestProfile);
    saveCitizenProfile(guestProfile);
    showToast('Oturum kapatıldı; kullanıcı bilgileri temizlendi ve Misafir (Seviye 1) moduna geçildi.');
  };

  // Handle tiered voting on an item (with 1/day change limit + real Firestore persistence)
  const handleVote = async (
    itemId: string,
    choice: VoteChoice
  ): Promise<{ ok: boolean; warning?: string }> => {
    const targetItem = items.find((i) => i.id === itemId);
    if (!targetItem) return { ok: false };

    const existingVoteIndex = votes.findIndex((v) => v.itemId === itemId);
    const existingVote = existingVoteIndex >= 0 ? votes[existingVoteIndex] : null;

    if (existingVote && existingVote.choice === choice && existingVote.tier === citizen.tier) {
      return { ok: true };
    }

    const todayKey = getTodayDateKey();
    const isChangingChoice = Boolean(existingVote && existingVote.choice !== choice);
    const maxChangesPerDay = Math.max(1, appSettings.maxVoteChangesPerDay || 1);

    // GÜNLÜK OY DEĞİŞTİRME SINIRI (Yöneticiler muaf; standart kullanıcılar madde başına günde maks. 1 kez)
    if (!citizen.isAdmin && isChangingChoice && existingVote) {
      const usedToday =
        existingVote.lastChangedDate === todayKey ? existingVote.changeCountToday ?? 1 : 0;
      if (usedToday >= maxChangesPerDay) {
        const warningMsg =
          maxChangesPerDay === 1
            ? 'Bu maddeye verdiğiniz oyu günde yalnızca 1 kez değiştirebilirsiniz. Günlük hakkınız doldu; yarın tekrar değişiklik yapabilirsiniz.'
            : `Bu madde için günlük oy değiştirme limitinize (${usedToday}/${maxChangesPerDay}) ulaştınız. Yarın tekrar değiştirebilirsiniz.`;
        addSecurityLog(
          'Oy Değiştirme Limiti Uyarısı',
          `Madde ${targetItem.itemNumber} için aynı gün içinde ikinci kez oy değiştirme denemesi engellendi.`
        );
        showToast(warningMsg);
        return { ok: false, warning: warningMsg };
      }
    }

    const updatedVotes = { ...targetItem.votes };
    const updatedVotesByTier = {
      tier1: { ...targetItem.votesByTier.tier1 },
      tier2: { ...targetItem.votesByTier.tier2 },
      tier3: { ...targetItem.votesByTier.tier3 },
      tier4: { ...targetItem.votesByTier.tier4 },
    };

    if (existingVote) {
      updatedVotes[existingVote.choice] = Math.max(0, updatedVotes[existingVote.choice] - 1);
      const prevBucket = tierKey(existingVote.tier);
      updatedVotesByTier[prevBucket][existingVote.choice] = Math.max(
        0,
        updatedVotesByTier[prevBucket][existingVote.choice] - 1
      );
    }

    updatedVotes[choice] += 1;
    const currentBucket = tierKey(citizen.tier);
    updatedVotesByTier[currentBucket][choice] += 1;

    const updatedItem: ProposalItem = {
      ...targetItem,
      votes: updatedVotes,
      votesByTier: updatedVotesByTier,
    };

    const updatedItems = items.map((item) => (item.id === itemId ? updatedItem : item));
    setItems(updatedItems);
    saveItems(updatedItems);

    const voteId = existingVote
      ? existingVote.id
      : `v_${itemId}_${citizen.uid || citizen.deviceFingerprint.replace(/[^a-zA-Z0-9]/g, '')}`;

    const nextLastChangedDate =
      !citizen.isAdmin && isChangingChoice ? todayKey : existingVote?.lastChangedDate;
    const nextChangeCountToday =
      !citizen.isAdmin && isChangingChoice
        ? existingVote?.lastChangedDate === todayKey
          ? (existingVote.changeCountToday ?? 1) + 1
          : 1
        : existingVote?.changeCountToday;

    const newVoteRecord: VoteRecord = {
      id: voteId,
      itemId,
      proposalId: targetItem.proposalId,
      choice,
      tier: citizen.tier,
      ...(citizen.uid ? { uid: citizen.uid } : {}),
      timestamp: new Date().toISOString(),
      ...(nextLastChangedDate ? { lastChangedDate: nextLastChangedDate } : {}),
      ...(typeof nextChangeCountToday === 'number'
        ? { changeCountToday: nextChangeCountToday }
        : {}),
      ipMasked: maskIP(citizen.ip),
      deviceFingerprint: citizen.deviceFingerprint,
      voterToken: citizen.tcknHash
        ? formatHashPreview(citizen.tcknHash)
        : citizen.uid || citizen.deviceFingerprint,
      ...(citizen.tcknHash ? { tcknHashPreview: formatHashPreview(citizen.tcknHash) } : {}),
    };

    let updatedVoteRecords: VoteRecord[];
    if (existingVoteIndex >= 0) {
      updatedVoteRecords = [...votes];
      updatedVoteRecords[existingVoteIndex] = newVoteRecord;
    } else {
      updatedVoteRecords = [newVoteRecord, ...votes];
    }
    setVotes(updatedVoteRecords);
    saveVotes(updatedVoteRecords);

    // Recalculate parent proposal aggregates
    let updatedProposal: Proposal | undefined;
    const parentProposal = proposals.find((p) => p.id === targetItem.proposalId);
    if (parentProposal) {
      const propItems = updatedItems.filter(
        (i) => i.proposalId === parentProposal.id && i.status === 'approved'
      );
      let totalAccept = 0;
      let totalAll = 0;

      propItems.forEach((pi) => {
        totalAccept += pi.votes.accept;
        totalAll += pi.votes.accept + pi.votes.reject + pi.votes.abstain;
      });

      const newApprovalRate = totalAll > 0 ? Math.round((totalAccept / totalAll) * 100) : 0;
      updatedProposal = {
        ...parentProposal,
        totalVotes: totalAll,
        approvalRate: newApprovalRate,
      };

      const updatedProposals = proposals.map((p) =>
        p.id === parentProposal.id ? updatedProposal! : p
      );
      setProposals(updatedProposals);
      saveProposals(updatedProposals);
    }

    const choiceLabel = choice === 'accept' ? 'Kabul' : choice === 'reject' ? 'Red' : 'Çekimser';
    addSecurityLog(
      isChangingChoice
        ? citizen.isAdmin
          ? 'Oy Değiştirildi (Yönetici)'
          : 'Oy Değiştirildi (Günlük 1/1)'
        : 'Kademeli Oy Kaydedildi',
      `Madde ${targetItem.itemNumber} için "${choiceLabel}" oyu Seviye ${citizen.tier} sınıfında işlendi.`
    );

    const syncRes = await syncVoteToFirestore(newVoteRecord, updatedItem, updatedProposal);
    if (syncRes.ok) {
      showToast(
        isChangingChoice
          ? citizen.isAdmin
            ? `Oyunuz "${choiceLabel}" olarak güncellendi.`
            : `Oyunuz "${choiceLabel}" olarak güncellendi (bugünkü değiştirme hakkınız kullanıldı).`
          : `Oyunuz (${choiceLabel}) Seviye ${citizen.tier} sınıfında veritabanına kaydedildi.`
      );
      return { ok: true };
    } else if (syncRes.voteSaved) {
      showToast(
        `Oyunuz kaydedildi ancak madde sayaçları güncellenemedi: ${syncRes.error || 'Sistem kurallarını kontrol edin.'}`
      );
      return { ok: true };
    } else {
      showToast(
        `Oy veritabanına yazılamadı: ${syncRes.error || 'Sistem güvenlik kurallarını kontrol edin.'}`
      );
      return { ok: false, warning: syncRes.error };
    }
  };

  // Add a new comment (max 1 per item) or alternative draft (max 1 per item) with anti-spam checks
  const handleAddComment = async (
    itemId: string,
    type: 'comment' | 'alternative',
    text: string,
    alternativeDraft?: string,
    honeypot?: string
  ): Promise<{ ok: boolean; message?: string; error?: string }> => {
    const actorKey = citizen.uid || citizen.deviceFingerprint;
    const isAdmin = citizen.isAdmin === true;

    if (!isAdmin) {
      // 1. Aynı maddeye en fazla 1 görüş ve en fazla 1 alternatif kontrolü
      const duplicateExists = comments.some(
        (c) =>
          c.itemId === itemId &&
          c.type === type &&
          c.status !== 'rejected' &&
          (citizen.uid ? c.authorUid === citizen.uid : c.authorName === citizen.fullName)
      );
      if (duplicateExists) {
        const msg =
          type === 'alternative'
            ? 'Bu maddeye zaten bir alternatif taslak sundunuz. Mevcut taslağınızı günde 1 kez düzenleyebilirsiniz.'
            : 'Bu maddeye zaten bir görüş yazdınız. Mevcut görüşünüzü günde 1 kez düzenleyebilirsiniz.';
        showToast(msg);
        return { ok: false, error: msg };
      }

      // 2. İçerik kalitesi, URL engeli, tekrar/flood ve honeypot kontrolü
      const textCheck = validateContentAntiSpam({
        text,
        minLength: 12,
        fieldLabel: type === 'alternative' ? 'Değişiklik gerekçesi' : 'Görüş metni',
        actorKey,
        blockUrls: appSettings.blockUrlsInComments,
        honeypotValue: honeypot,
      });
      if (!textCheck.allowed) {
        return { ok: false, error: textCheck.reason };
      }

      if (type === 'alternative') {
        const draftCheck = validateContentAntiSpam({
          text: alternativeDraft || '',
          minLength: 20,
          fieldLabel: 'Alternatif madde metni',
          actorKey,
          blockUrls: appSettings.blockUrlsInComments,
          honeypotValue: honeypot,
        });
        if (!draftCheck.allowed) {
          return { ok: false, error: draftCheck.reason };
        }
      }

      // 3. Hızlı peş peşe gönderim (Cooldown) + Günlük toplam katkı kotası
      const rateCheck = checkActionRateLimit({
        actorKey,
        actionType: 'comment',
        cooldownSeconds: appSettings.actionCooldownSeconds,
        dailyLimit: appSettings.maxDailyCommentsPerUser,
      });
      if (!rateCheck.allowed) {
        return { ok: false, error: rateCheck.reason };
      }
    } else if (text.trim().length < 2) {
      return { ok: false, error: 'Lütfen en az 2 karakterlik bir metin girin.' };
    }

    const targetItem = items.find((i) => i.id === itemId);
    const parentProposal = proposals.find((p) => p.id === targetItem?.proposalId);

    // Yönetici katkıları doğrudan yayına alınır; diğer kullanıcılar moderasyon kuyruğuna düşer
    const initialStatus = isAdmin ? 'approved' : 'pending';
    // Standart kullanıcılar için deterministik kimlik (madde başına maks. 1 görüş + 1 alternatif); yöneticiler muaf
    const commentId = isAdmin
      ? `c_${itemId}_${type}_${citizen.uid || 'admin'}_${Date.now()}`
      : citizen.uid
      ? `c_${itemId}_${type}_${citizen.uid}`
      : `c_${itemId}_${type}_${Date.now()}`;

    const newComment: ItemComment = {
      id: commentId,
      itemId,
      proposalId: targetItem ? targetItem.proposalId : '',
      itemNumber: targetItem ? targetItem.itemNumber : 1,
      proposalTitle: parentProposal ? parentProposal.title : 'Öneri',
      authorName: citizen.fullName,
      authorUid: citizen.uid,
      authorTier: citizen.tier,
      isVerified: citizen.tier === 4,
      type,
      text,
      ...(type === 'alternative' && alternativeDraft ? { alternativeDraft } : {}),
      supportCount: 0,
      createdAt: 'Az önce',
      status: initialStatus,
    };

    const updatedComments = [newComment, ...comments.filter((c) => c.id !== commentId)];
    setComments(updatedComments);
    saveComments(updatedComments);

    let touchedItemForSync: ProposalItem | undefined;
    if (initialStatus === 'approved' && targetItem) {
      const calc = recalculateItemCommentMetrics(items, updatedComments, targetItem.id);
      setItems(calc.nextItems);
      saveItems(calc.nextItems);
      touchedItemForSync = calc.touchedItem;
    }

    if (!isAdmin) {
      recordDailyAction({ actorKey, actionType: 'comment', text });
    }
    const syncRes = await syncCommentToFirestore(newComment);
    if (touchedItemForSync && isAdmin) {
      void syncItemToFirestore(touchedItemForSync);
    }

    addSecurityLog(
      type === 'alternative' ? 'Alternatif Madde Sunuldu (S4)' : 'Yeni Görüş Gönderildi (S3+)',
      `${citizen.fullName} (Seviye ${citizen.tier}) Madde ${targetItem?.itemNumber} için katkı oluşturdu.`
    );

    const msg =
      initialStatus === 'pending'
        ? 'Katkınız yönetici onay kuyruğuna iletildi. İsterseniz günde 1 kez düzenleyebilirsiniz.'
        : 'Katkınız yayına alındı.';
    showToast(syncRes.ok ? msg : syncRes.error || msg);
    return { ok: true, message: msg };
  };

  // User self-edit for their own comment / alternative (MAX 1 EDIT PER DAY)
  const handleEditOwnComment = async (
    commentId: string,
    text: string,
    alternativeDraft?: string,
    honeypot?: string
  ): Promise<{ ok: boolean; message?: string; error?: string }> => {
    const existing = comments.find((c) => c.id === commentId);
    if (!existing) return { ok: false, error: 'Düzenlenecek katkı bulunamadı.' };

    const isAdmin = citizen.isAdmin === true;

    if (!isAdmin && (!citizen.uid || existing.authorUid !== citizen.uid)) {
      return { ok: false, error: 'Yalnızca kendi yazdığınız görüş veya alternatifi düzenleyebilirsiniz.' };
    }

    const todayKey = getTodayDateKey();
    if (!isAdmin && existing.lastEditedDate === todayKey) {
      const msg =
        'Bu katkınızı bugün zaten 1 kez düzenlediniz. Spam koruması gereği yarın tekrar düzenleyebilirsiniz.';
      addSecurityLog(
        'Günlük Düzenleme Limiti Uyarısı',
        `${citizen.fullName} aynı gün içinde ikinci kez katkı düzenlemeyi denedi.`
      );
      showToast(msg);
      return { ok: false, error: msg };
    }

    if (!isAdmin) {
      const actorKey = citizen.uid || citizen.deviceFingerprint;
      const textCheck = validateContentAntiSpam({
        text,
        minLength: 12,
        fieldLabel: existing.type === 'alternative' ? 'Değişiklik gerekçesi' : 'Görüş metni',
        actorKey,
        blockUrls: appSettings.blockUrlsInComments,
        honeypotValue: honeypot,
        skipDuplicateCheck: true,
      });
      if (!textCheck.allowed) {
        return { ok: false, error: textCheck.reason };
      }

      if (existing.type === 'alternative') {
        const draftCheck = validateContentAntiSpam({
          text: alternativeDraft || '',
          minLength: 20,
          fieldLabel: 'Alternatif madde metni',
          actorKey,
          blockUrls: appSettings.blockUrlsInComments,
          honeypotValue: honeypot,
          skipDuplicateCheck: true,
        });
        if (!draftCheck.allowed) {
          return { ok: false, error: draftCheck.reason };
        }
      }
    } else if (text.trim().length < 2) {
      return { ok: false, error: 'Lütfen en az 2 karakterlik bir metin girin.' };
    }

    const nextStatus =
      appSettings.requireAdminModeration && !isAdmin ? 'pending' : existing.status;

    const updatedComment: ItemComment = {
      ...existing,
      text,
      ...(existing.type === 'alternative' && alternativeDraft
        ? { alternativeDraft }
        : {}),
      editedAt: new Date().toISOString(),
      ...(!isAdmin ? { lastEditedDate: todayKey } : {}),
      status: nextStatus,
    };

    const nextComments = comments.map((c) => (c.id === commentId ? updatedComment : c));
    setComments(nextComments);
    saveComments(nextComments);

    const { nextItems, touchedItem } = recalculateItemCommentMetrics(
      items,
      nextComments,
      existing.itemId
    );
    setItems(nextItems);
    saveItems(nextItems);

    const res = await syncCommentToFirestore(updatedComment);
    if (touchedItem && isAdmin) {
      void syncItemToFirestore(touchedItem);
    }

    addSecurityLog(
      isAdmin ? 'Katkı Düzenlendi (Yönetici)' : 'Katkı Düzenlendi (Günlük 1/1)',
      `${citizen.fullName} Madde ${existing.itemNumber} katkısını güncelledi.`
    );

    const msg = isAdmin
      ? 'Katkı güncellendi ve sisteme kaydedildi.'
      : nextStatus === 'pending'
      ? 'Katkınız güncellendi ve güvenlik gereği yeniden yönetici onayına alındı (bugünkü düzenleme hakkınız kullanıldı).'
      : 'Katkınız güncellendi (bugünkü düzenleme hakkınız kullanıldı).';
    showToast(res.ok ? msg : res.error || msg);
    return { ok: true, message: msg };
  };

  // Support alternative (Tier 2+, persisted across reloads)
  const handleSupportAlternative = (commentId: string) => {
    if (supportedAlternatives[commentId]) {
      showToast('Bu alternatif taslağı zaten desteklediniz.');
      return;
    }
    const nextSupported = { ...supportedAlternatives, [commentId]: true };
    setSupportedAlternatives(nextSupported);
    saveSupportedAlternatives(nextSupported);
    let nextCount = 1;
    const updated = comments.map((c) => {
      if (c.id === commentId) {
        nextCount = c.supportCount + 1;
        return { ...c, supportCount: nextCount };
      }
      return c;
    });
    setComments(updated);
    saveComments(updated);
    syncCommentSupportToFirestore(commentId, nextCount);
    showToast('Alternatif taslağa desteğiniz kaydedildi.');
  };

  // Submit new proposal (Tier 4 + anti-spam daily quota & content validation)
  const handleCreateProposal = (data: {
    title: string;
    category: string;
    summary: string;
    description: string;
    tags: string[];
    firstItemTitle: string;
    firstItemContent: string;
  }) => {
    const actorKey = citizen.uid || citizen.deviceFingerprint;
    if (!citizen.isAdmin) {
      const rateCheck = checkActionRateLimit({
        actorKey,
        actionType: 'proposal',
        cooldownSeconds: appSettings.actionCooldownSeconds,
        dailyLimit: appSettings.maxDailyProposalsPerUser,
      });
      if (!rateCheck.allowed) {
        showToast(rateCheck.reason || 'Günlük yeni öneri limitinize ulaştınız.');
        return;
      }

      const contentCheck = validateContentAntiSpam({
        text: data.firstItemContent,
        minLength: 15,
        fieldLabel: 'İlk madde metni',
        actorKey,
        blockUrls: appSettings.blockUrlsInComments,
      });
      if (!contentCheck.allowed) {
        showToast(contentCheck.reason || 'İçerik anti-spam kontrolünden geçemedi.');
        return;
      }
    }

    const newPropId = 'prop-' + Date.now();
    const initialStatus = citizen.isAdmin ? 'approved' : 'pending';
    const newProposal: Proposal = {
      id: newPropId,
      title: data.title,
      slug: data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: data.category,
      summary: data.summary,
      description: data.description,
      authorName: citizen.fullName,
      authorUid: citizen.uid,
      authorTier: citizen.tier,
      isAuthorVerified: citizen.tier === 4,
      createdAt: new Date().toISOString().slice(0, 10),
      status: initialStatus,
      tags: data.tags,
      totalVotes: 0,
      approvalRate: 0,
      itemsCount: 1,
    };

    const emptyVotes = { accept: 0, reject: 0, abstain: 0 };
    const newItem: ProposalItem = {
      id: 'item-' + Date.now(),
      proposalId: newPropId,
      itemNumber: 1,
      title: data.firstItemTitle,
      content: data.firstItemContent,
      status: initialStatus,
      createdAt: new Date().toISOString().slice(0, 10),
      submittedBy: citizen.fullName,
      submitterUid: citizen.uid,
      isVerifiedSubmitter: citizen.tier === 4,
      votes: emptyVotes,
      votesByTier: distributeInitialVotesByTier(emptyVotes),
      commentsCount: 0,
      alternativesCount: 0,
    };

    const updatedProposals = [newProposal, ...proposals];
    const updatedItems = [newItem, ...items];
    setProposals(updatedProposals);
    setItems(updatedItems);
    saveProposals(updatedProposals);
    saveItems(updatedItems);

    recordDailyAction({ actorKey, actionType: 'proposal', text: data.firstItemContent });
    syncProposalToFirestore(newProposal);
    syncItemToFirestore(newItem);

    addSecurityLog(
      'Yeni Klasör Teklifi (S4)',
      `"${data.title}" oluşturuldu (${initialStatus}).`
    );
    showToast(
      initialStatus === 'pending'
        ? 'Yeni öneri klasörü yönetici onayına gönderildi.'
        : 'Yeni öneri klasörü yayına alındı.'
    );
  };

  // Submit new item to existing proposal (with anti-spam daily quota & content validation)
  const handleAddItem = (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
  }) => {
    const actorKey = citizen.uid || citizen.deviceFingerprint;
    if (!citizen.isAdmin) {
      const rateCheck = checkActionRateLimit({
        actorKey,
        actionType: 'proposal',
        cooldownSeconds: appSettings.actionCooldownSeconds,
        dailyLimit: appSettings.maxDailyProposalsPerUser,
      });
      if (!rateCheck.allowed) {
        showToast(rateCheck.reason || 'Günlük madde ekleme limitinize ulaştınız.');
        return;
      }

      const contentCheck = validateContentAntiSpam({
        text: data.content,
        minLength: 15,
        fieldLabel: 'Madde metni',
        actorKey,
        blockUrls: appSettings.blockUrlsInComments,
      });
      if (!contentCheck.allowed) {
        showToast(contentCheck.reason || 'İçerik anti-spam kontrolünden geçemedi.');
        return;
      }
    }

    const emptyVotes = { accept: 0, reject: 0, abstain: 0 };
    const initialStatus = citizen.isAdmin ? 'approved' : 'pending';
    const newItem: ProposalItem = {
      id: 'item-' + Date.now(),
      proposalId: data.proposalId,
      itemNumber: data.itemNumber,
      title: data.title,
      content: data.content,
      status: initialStatus,
      createdAt: new Date().toISOString().slice(0, 10),
      submittedBy: citizen.fullName,
      submitterUid: citizen.uid,
      isVerifiedSubmitter: citizen.tier === 4,
      votes: emptyVotes,
      votesByTier: distributeInitialVotesByTier(emptyVotes),
      commentsCount: 0,
      alternativesCount: 0,
    };

    const updated = [newItem, ...items];
    setItems(updated);
    saveItems(updated);
    recordDailyAction({ actorKey, actionType: 'proposal', text: data.content });
    syncItemToFirestore(newItem);

    if (initialStatus === 'approved') {
      const propUpdated = proposals.map((p) =>
        p.id === data.proposalId ? { ...p, itemsCount: p.itemsCount + 1 } : p
      );
      setProposals(propUpdated);
      saveProposals(propUpdated);
    }

    addSecurityLog(
      'Yeni Madde Teklifi (S4)',
      `Madde ${data.itemNumber} teklifi oluşturuldu (${initialStatus}).`
    );
    showToast(
      initialStatus === 'pending'
        ? 'Yeni madde teklifiniz yönetici onayına gönderildi.'
        : 'Yeni madde teklifiniz klasöre eklendi.'
    );
  };

  // Helper: recalculate parent proposal aggregate counters from its approved items
  const recalculateProposalMetrics = (
    proposalList: Proposal[],
    itemList: ProposalItem[],
    proposalId: string
  ): { nextProposals: Proposal[]; touchedProposal?: Proposal } => {
    const approvedItems = itemList.filter(
      (i) => i.proposalId === proposalId && i.status === 'approved'
    );
    let totalAccept = 0;
    let totalAll = 0;
    approvedItems.forEach((it) => {
      totalAccept += it.votes.accept;
      totalAll += it.votes.accept + it.votes.reject + it.votes.abstain;
    });
    const approvalRate = totalAll > 0 ? Math.round((totalAccept / totalAll) * 100) : 0;
    let touchedProposal: Proposal | undefined;
    const nextProposals = proposalList.map((p) => {
      if (p.id === proposalId) {
        touchedProposal = {
          ...p,
          itemsCount: approvedItems.length,
          totalVotes: totalAll,
          approvalRate,
        };
        return touchedProposal;
      }
      return p;
    });
    return { nextProposals, touchedProposal };
  };

  // Helper: recalculate parent item comment & alternative counts from its approved comments
  const recalculateItemCommentMetrics = (
    itemList: ProposalItem[],
    commentList: ItemComment[],
    itemId: string
  ): { nextItems: ProposalItem[]; touchedItem?: ProposalItem } => {
    const approvedComments = commentList.filter(
      (c) => c.itemId === itemId && c.status === 'approved'
    );
    const commentsCount = approvedComments.length;
    const alternativesCount = approvedComments.filter((c) => c.type === 'alternative').length;
    let touchedItem: ProposalItem | undefined;
    const nextItems = itemList.map((it) => {
      if (it.id === itemId) {
        touchedItem = {
          ...it,
          commentsCount,
          alternativesCount,
        };
        return touchedItem;
      }
      return it;
    });
    return { nextItems, touchedItem };
  };

  // Moderation & Full Admin CRUD Handlers
  const handleApproveProposal = async (id: string) => {
    const target = proposals.find((p) => p.id === id);
    if (!target) return;
    await handleUpdateProposal({ ...target, status: 'approved' });
  };

  const handleRejectProposal = async (id: string) => {
    const target = proposals.find((p) => p.id === id);
    if (!target) return;
    await handleUpdateProposal({ ...target, status: 'rejected' });
  };

  const handleUpdateProposal = async (
    updatedProposal: Proposal
  ): Promise<{ ok: boolean; error?: string }> => {
    const previous = proposals.find((p) => p.id === updatedProposal.id);
    const nextProposals = proposals.map((p) =>
      p.id === updatedProposal.id ? updatedProposal : p
    );
    setProposals(nextProposals);
    saveProposals(nextProposals);

    // If folder title changed, keep proposalTitle in sync on child comments
    if (previous && previous.title !== updatedProposal.title) {
      const touchedComments: ItemComment[] = [];
      const nextComments = comments.map((c) => {
        if (c.proposalId === updatedProposal.id) {
          const updatedC = { ...c, proposalTitle: updatedProposal.title };
          touchedComments.push(updatedC);
          return updatedC;
        }
        return c;
      });
      setComments(nextComments);
      saveComments(nextComments);
      touchedComments.forEach((c) => {
        void syncCommentToFirestore(c);
      });
    }

    const res = await syncProposalToFirestore(updatedProposal);
    if (res.ok) {
      showToast('Klasör bilgileri güncellendi ve sisteme kaydedildi.');
    } else {
      showToast(res.error || 'Klasör yerel olarak güncellendi ancak sisteme yazılamadı.');
    }
    return res;
  };

  const handleDeleteProposal = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    const childItemIds = items.filter((i) => i.proposalId === id).map((i) => i.id);
    const childCommentIds = comments.filter((c) => c.proposalId === id).map((c) => c.id);

    const nextProposals = proposals.filter((p) => p.id !== id);
    const nextItems = items.filter((i) => i.proposalId !== id);
    const nextComments = comments.filter((c) => c.proposalId !== id);

    setProposals(nextProposals);
    saveProposals(nextProposals);
    setItems(nextItems);
    saveItems(nextItems);
    setComments(nextComments);
    saveComments(nextComments);
    if (selectedProposalId === id) {
      setSelectedProposalId(null);
    }

    const res = await deleteProposalFromFirestore(id, childItemIds, childCommentIds);
    if (res.ok) {
      showToast('Klasör ve bağlı maddeler veritabanından silindi.');
    } else {
      showToast(res.error || 'Klasör yerelden kaldırıldı ancak veritabanından silinemedi.');
    }
    return res;
  };

  const handleCreateAdminItem = async (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
    status: ProposalItem['status'];
  }): Promise<{ ok: boolean; error?: string }> => {
    const emptyVotes = { accept: 0, reject: 0, abstain: 0 };
    const newItem: ProposalItem = {
      id: 'item-' + Date.now(),
      proposalId: data.proposalId,
      itemNumber: data.itemNumber,
      title: data.title,
      content: data.content,
      status: data.status,
      createdAt: new Date().toISOString().slice(0, 10),
      submittedBy: citizen.fullName,
      submitterUid: citizen.uid,
      isVerifiedSubmitter: true,
      votes: emptyVotes,
      votesByTier: distributeInitialVotesByTier(emptyVotes),
      commentsCount: 0,
      alternativesCount: 0,
    };

    const nextItems = [...items, newItem];
    setItems(nextItems);
    saveItems(nextItems);

    const { nextProposals, touchedProposal } = recalculateProposalMetrics(
      proposals,
      nextItems,
      data.proposalId
    );
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const res = await syncItemToFirestore(newItem);
    if (touchedProposal) {
      void syncProposalToFirestore(touchedProposal);
    }
    if (res.ok) {
      showToast(`Madde ${newItem.itemNumber} eklendi ve sisteme kaydedildi.`);
    } else {
      showToast(res.error || 'Madde yerel olarak eklendi ancak sisteme yazılamadı.');
    }
    return res;
  };

  const handleApproveItem = async (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    await handleUpdateItem({ ...target, status: 'approved' });
  };

  const handleRejectItem = async (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    await handleUpdateItem({ ...target, status: 'rejected' });
  };

  const handleUpdateItem = async (
    updatedItem: ProposalItem
  ): Promise<{ ok: boolean; error?: string }> => {
    const previous = items.find((i) => i.id === updatedItem.id);
    const nextItems = items.map((i) => (i.id === updatedItem.id ? updatedItem : i));
    setItems(nextItems);
    saveItems(nextItems);

    // Recalculate parent proposal(s)
    let workingProposals = proposals;
    const affectedProposalIds = new Set<string>([updatedItem.proposalId]);
    if (previous && previous.proposalId !== updatedItem.proposalId) {
      affectedProposalIds.add(previous.proposalId);
    }

    const touchedProposals: Proposal[] = [];
    affectedProposalIds.forEach((pid) => {
      const calc = recalculateProposalMetrics(workingProposals, nextItems, pid);
      workingProposals = calc.nextProposals;
      if (calc.touchedProposal) touchedProposals.push(calc.touchedProposal);
    });
    setProposals(workingProposals);
    saveProposals(workingProposals);

    // If itemNumber or proposalId changed, update child comments metadata
    if (
      previous &&
      (previous.itemNumber !== updatedItem.itemNumber ||
        previous.proposalId !== updatedItem.proposalId)
    ) {
      const parentTitle =
        workingProposals.find((p) => p.id === updatedItem.proposalId)?.title || '';
      const touchedComments: ItemComment[] = [];
      const nextComments = comments.map((c) => {
        if (c.itemId === updatedItem.id) {
          const updatedC: ItemComment = {
            ...c,
            proposalId: updatedItem.proposalId,
            itemNumber: updatedItem.itemNumber,
            proposalTitle: parentTitle || c.proposalTitle,
          };
          touchedComments.push(updatedC);
          return updatedC;
        }
        return c;
      });
      setComments(nextComments);
      saveComments(nextComments);
      touchedComments.forEach((c) => {
        void syncCommentToFirestore(c);
      });
    }

    const res = await syncItemToFirestore(updatedItem);
    touchedProposals.forEach((tp) => {
      void syncProposalToFirestore(tp);
    });
    if (res.ok) {
      showToast(`Madde ${updatedItem.itemNumber} güncellendi ve sisteme kaydedildi.`);
    } else {
      showToast(res.error || 'Madde yerel olarak güncellendi ancak sisteme yazılamadı.');
    }
    return res;
  };

  const handleDeleteItem = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    const target = items.find((i) => i.id === id);
    const childCommentIds = comments.filter((c) => c.itemId === id).map((c) => c.id);

    const nextItems = items.filter((i) => i.id !== id);
    const nextComments = comments.filter((c) => c.itemId !== id);
    setItems(nextItems);
    saveItems(nextItems);
    setComments(nextComments);
    saveComments(nextComments);

    let touchedProposal: Proposal | undefined;
    if (target) {
      const calc = recalculateProposalMetrics(proposals, nextItems, target.proposalId);
      setProposals(calc.nextProposals);
      saveProposals(calc.nextProposals);
      touchedProposal = calc.touchedProposal;
    }

    const res = await deleteItemFromFirestore(id, childCommentIds);
    if (touchedProposal) {
      void syncProposalToFirestore(touchedProposal);
    }
    if (res.ok) {
      showToast('Madde ve bağlı katkıları veritabanından silindi.');
    } else {
      showToast(res.error || 'Madde yerelden kaldırıldı ancak veritabanından silinemedi.');
    }
    return res;
  };

  const handleApproveComment = async (id: string) => {
    const target = comments.find((c) => c.id === id);
    if (!target) return;
    await handleUpdateComment({ ...target, status: 'approved' });
  };

  const handleRejectComment = async (id: string) => {
    const target = comments.find((c) => c.id === id);
    if (!target) return;
    await handleUpdateComment({ ...target, status: 'rejected' });
  };

  const handleUpdateComment = async (
    updatedComment: ItemComment
  ): Promise<{ ok: boolean; error?: string }> => {
    const nextComments = comments.map((c) =>
      c.id === updatedComment.id ? updatedComment : c
    );
    setComments(nextComments);
    saveComments(nextComments);

    const { nextItems, touchedItem } = recalculateItemCommentMetrics(
      items,
      nextComments,
      updatedComment.itemId
    );
    setItems(nextItems);
    saveItems(nextItems);

    const res = await syncCommentToFirestore(updatedComment);
    if (touchedItem) {
      void syncItemToFirestore(touchedItem);
    }
    if (res.ok) {
      showToast('Görüş / alternatif taslak güncellendi ve sisteme kaydedildi.');
    } else {
      showToast(res.error || 'Katkı yerel olarak güncellendi ancak sisteme yazılamadı.');
    }
    return res;
  };

  const handleDeleteComment = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    const target = comments.find((c) => c.id === id);
    const nextComments = comments.filter((c) => c.id !== id);
    setComments(nextComments);
    saveComments(nextComments);

    let touchedItem: ProposalItem | undefined;
    if (target) {
      const calc = recalculateItemCommentMetrics(items, nextComments, target.itemId);
      setItems(calc.nextItems);
      saveItems(calc.nextItems);
      touchedItem = calc.touchedItem;
    }

    const res = await deleteCommentFromFirestore(id);
    if (touchedItem) {
      void syncItemToFirestore(touchedItem);
    }
    if (res.ok) {
      showToast('Katkı veritabanından silindi.');
    } else {
      showToast(res.error || 'Katkı yerelden kaldırıldı ancak veritabanından silinemedi.');
    }
    return res;
  };

  const handleSeedFirestore = async () => {
    const res = await seedArchiveToFirestore(proposals, items, comments, appSettings);
    if (res.ok) {
      setFirestoreState('connected');
      showToast('Arşiv verileri ve sabitler sistem veritabanına aktarıldı.');
    } else {
      showToast(
        res.error ||
          'Sistem yazma yetkisi reddedildi. Lütfen güvenlik kurallarını kontrol edin.'
      );
    }
  };

  const handleSaveAppSettings = async (
    nextSettings: AppSettings
  ): Promise<{ ok: boolean; error?: string }> => {
    setAppSettings(nextSettings);
    saveStoredAppSettings(nextSettings);
    const res = await saveAppSettingsToFirestore(nextSettings);
    if (res.ok) {
      showToast('Platform sabitleri ve kategoriler sisteme kaydedildi.');
    } else {
      showToast(res.error || 'Sabitler yerel olarak güncellendi ancak sisteme yazılamadı.');
    }
    return res;
  };

  const currentSelectedProposal = useMemo(() => {
    if (!selectedProposalId) return null;
    return proposals.find((p) => p.id === selectedProposalId) || null;
  }, [selectedProposalId, proposals]);

  // Circular gauge circumference for featured spotlight (r = 54 => C = 339.292)
  const gaugeCircumference = 339.292;
  const featuredDash = featuredProposal
    ? (featuredProposal.approvalRate / 100) * gaugeCircumference
    : 0;

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col selection:bg-[var(--color-accent-secondary)] selection:text-[var(--color-accent-secondary-text)]">
      {/* Hairline Scroll Progress */}
      <div className="scroll-progress" style={{ width: `${scrollProgress}%` }} aria-hidden="true" />

      {/* Sticky Editorial Header */}
      <Header
        citizen={citizen}
        activeTheme={activeTheme}
        onToggleTheme={handleToggleTheme}
        onOpenVerification={openVerificationModal}
        onOpenCreateProposal={() => {
          if (citizen.tier < appSettings.minTierToPropose) {
            openVerificationModal();
          } else {
            setIsCreateProposalOpen(true);
          }
        }}
        onSignOut={handleSignOut}
        pendingCount={pendingCount}
        isAdminView={isAdminView && citizen.isAdmin === true}
        onToggleAdminView={() => {
          if (citizen.isAdmin !== true) {
            setIsAdminView(false);
            showToast('Yönetim paneline erişim yetkiniz bulunmuyor.');
            return;
          }
          setIsAdminView((prev) => !prev);
        }}
        onGoHome={() => {
          setSelectedProposalId(null);
          setIsAdminView(false);
        }}
      />

      {/* Main Content */}
      <main className="flex-1">
        {isAdminView && citizen.isAdmin === true ? (
          <AdminPanel
            proposals={proposals}
            items={items}
            comments={comments}
            appSettings={appSettings}
            firestoreState={firestoreState}
            onSeedFirestore={handleSeedFirestore}
            onSaveAppSettings={handleSaveAppSettings}
            onApproveProposal={handleApproveProposal}
            onRejectProposal={handleRejectProposal}
            onUpdateProposal={handleUpdateProposal}
            onDeleteProposal={handleDeleteProposal}
            onApproveItem={handleApproveItem}
            onRejectItem={handleRejectItem}
            onCreateAdminItem={handleCreateAdminItem}
            onUpdateItem={handleUpdateItem}
            onDeleteItem={handleDeleteItem}
            onApproveComment={handleApproveComment}
            onRejectComment={handleRejectComment}
            onUpdateComment={handleUpdateComment}
            onDeleteComment={handleDeleteComment}
            onOpenCreateProposal={() => setIsCreateProposalOpen(true)}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            onSelectProposal={(propId) => setSelectedProposalId(propId)}
            onClose={() => setIsAdminView(false)}
          />
        ) : currentSelectedProposal ? (
          <ProposalDetail
            proposal={currentSelectedProposal}
            items={items}
            comments={comments}
            citizen={citizen}
            appSettings={appSettings}
            userVotes={userVotesMap}
            supportedAlternatives={supportedAlternatives}
            onBack={() => setSelectedProposalId(null)}
            onVote={handleVote}
            onAddComment={handleAddComment}
            onEditOwnComment={handleEditOwnComment}
            onSupportAlternative={handleSupportAlternative}
            onOpenVerification={() => setIsVerificationOpen(true)}
            onOpenAddItem={(propId) => {
              setAddItemProposalId(propId);
              setIsAddItemOpen(true);
            }}
          />
        ) : (
          <>
            {/* ============ HERO SAHNESİ ============ */}
            <section className="relative overflow-hidden pt-8 sm:pt-16 pb-5 sm:pb-6">
              <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                <div
                  className="absolute -right-40 -top-60 w-[640px] h-[640px] rounded-full opacity-25 blur-3xl"
                  style={{
                    background:
                      'radial-gradient(closest-side, var(--color-accent-secondary-solid), transparent 70%)',
                  }}
                />
                <div
                  className="absolute -left-48 -bottom-52 w-[480px] h-[480px] rounded-full opacity-20 blur-3xl"
                  style={{
                    background:
                      'radial-gradient(closest-side, var(--color-accent-solid), transparent 70%)',
                  }}
                />
                <div className="hero-gridlines absolute inset-0" />
              </div>

              <div className="relative max-w-6xl mx-auto px-4 sm:px-7 space-y-4 sm:space-y-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--color-accent-secondary-text)]">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--color-accent-secondary-solid)' }}
                  />
                  <span>{appSettings.platformSubtitle}</span>
                </div>

                <h1 className="font-heading font-bold text-[28px] sm:text-5xl text-[var(--color-text-primary)] leading-[1.12] sm:leading-[1.09] max-w-3xl [text-wrap:balance]">
                  Toplumsal kararları{' '}
                  <span
                    className="relative inline-block whitespace-nowrap"
                    style={{ color: 'var(--color-accent-secondary-text)' }}
                  >
                    madde madde
                    <svg
                      viewBox="0 0 200 12"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="absolute -left-[2%] -right-[2%] -bottom-[0.12em] w-[104%] h-[0.22em]"
                      style={{ color: 'var(--color-accent-secondary-solid)' }}
                    >
                      <path
                        d="M3 9C58 3.4 142 3 197 7.6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>{' '}
                  okuyun, oylayın ve geliştirin.
                </h1>

                <p className="text-[15px] sm:text-[17px] text-[var(--color-text-secondary)] leading-relaxed max-w-2xl">
                  {appSettings.heroDescription}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                  <a
                    href="#klasorler"
                    className="memleket-btn-decision px-4 sm:px-5 h-11 sm:h-10 text-sm inline-flex items-center justify-center gap-2 flex-1 sm:flex-initial"
                  >
                    <FolderOpen className="w-4 h-4 shrink-0" />
                    <span>Klasörleri Aç</span>
                  </a>
                  <a
                    href="#nasil"
                    className="memleket-btn-institutional px-4 sm:px-5 h-11 sm:h-10 text-sm inline-flex items-center justify-center gap-2 flex-1 sm:flex-initial"
                  >
                    <span>Nasıl çalışır?</span>
                  </a>
                </div>

                {/* 4-Metric Archive KPI Strip (2 Disciplined Accent Ticks) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5 pt-5 sm:pt-7 mt-3 sm:mt-4 border-t border-[var(--color-border)]">
                  <div>
                    <span
                      className="block w-6 h-[3px] rounded-full mb-2"
                      style={{ backgroundColor: 'var(--color-accent-secondary-solid)' }}
                    />
                    <div className="font-heading text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tabular-nums">
                      {archiveStats.totalVotes.toLocaleString('tr-TR')}
                    </div>
                    <div className="text-xs text-[var(--color-text-muted)] mt-0.5 sm:mt-1">kayıtlı oy</div>
                  </div>

                  <div>
                    <span
                      className="block w-6 h-[3px] rounded-full mb-2"
                      style={{ backgroundColor: 'var(--color-accent-solid)' }}
                    />
                    <div className="font-heading text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tabular-nums">
                      {archiveStats.itemsCount}
                    </div>
                    <div className="text-xs text-[var(--color-text-muted)] mt-0.5 sm:mt-1">madde oylamada</div>
                  </div>

                  <div>
                    <span
                      className="block w-6 h-[3px] rounded-full mb-2"
                      style={{ backgroundColor: 'var(--color-accent-secondary-solid)' }}
                    />
                    <div className="font-heading text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tabular-nums">
                      {archiveStats.altsCount}
                    </div>
                    <div className="text-xs text-[var(--color-text-muted)] mt-0.5 sm:mt-1">alternatif taslak</div>
                  </div>

                  <div>
                    <span
                      className="block w-6 h-[3px] rounded-full mb-2"
                      style={{ backgroundColor: 'var(--color-accent-solid)' }}
                    />
                    <div className="font-heading text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tabular-nums">
                      {archiveStats.foldersCount}
                    </div>
                    <div className="text-xs text-[var(--color-text-muted)] mt-0.5 sm:mt-1">açık klasör</div>
                  </div>
                </div>
              </div>
            </section>

            {/* ============ ARŞİV KONSOlU, VİTRİN VE KLASÖR LİSTESİ ============ */}
            <section id="klasorler" className="py-6 sm:py-8">
              <div className="max-w-6xl mx-auto px-4 sm:px-7 space-y-6">
                {/* Search, Sort & Category Console */}
                <div className="memleket-card p-3.5 sm:p-5 space-y-3 sm:space-y-3.5">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Dosya başlığı, konu veya anahtar kelime ara…"
                        aria-label="Dosyalarda ara"
                        className="w-full h-11 sm:h-10 pl-10 pr-4 sm:pr-10 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)] transition-colors"
                      />
                      <kbd className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded px-1.5 py-0.5 pointer-events-none">
                        /
                      </kbd>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                      <span className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-muted)] shrink-0">
                        <SlidersHorizontal className="w-4 h-4" />
                      </span>
                      <select
                        value={sortOption}
                        onChange={(e) => setSortOption(e.target.value as ProposalSortOption)}
                        aria-label="Dosyaları sırala"
                        className="flex-1 sm:flex-initial min-w-0 h-11 sm:h-10 px-3.5 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-medium text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)] cursor-pointer"
                      >
                        <option value="popular">En Çok Tartışılan</option>
                        <option value="votes_high">En Çok Oy Alan</option>
                        <option value="approval_high">Kabul Oranına Göre</option>
                        <option value="newest">En Yeni Eklenen</option>
                        <option value="items_high">Madde Sayısına Göre</option>
                      </select>
                    </div>
                  </div>

                  {/* Category Filter Tabs (Horizontal swipe on mobile, wrapped on sm+) */}
                  <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 pt-3 border-t border-[var(--color-border)] overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5 sm:mx-0 sm:px-0 sm:pb-0">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`h-9 sm:h-8 px-3.5 sm:px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                        selectedCategory === 'all'
                          ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)]'
                          : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      Tümü ({proposals.filter((p) => p.status === 'approved' || isAdminView).length})
                    </button>

                    {categories.map((cat) => {
                      const count = proposals.filter(
                        (p) => p.category === cat && (p.status === 'approved' || isAdminView)
                      ).length;
                      const isActive = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`h-9 sm:h-8 px-3.5 sm:px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)]'
                              : 'bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                          }`}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Featured Dossier Spotlight (only when no active search filter) */}
                {featuredProposal && !searchQuery.trim() && selectedCategory === 'all' && (
                  <div
                    className="relative rounded-2xl border overflow-hidden bg-[var(--color-surface)] shadow-sm"
                    style={{ borderColor: 'var(--color-accent-secondary-border)' }}
                  >
                    <div
                      className="absolute inset-0 pointer-events-none opacity-60"
                      style={{
                        background:
                          'linear-gradient(115deg, var(--color-accent) 0%, transparent 56%)',
                      }}
                    />
                    <div className="relative p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-5 sm:gap-7 items-center">
                      <div className="space-y-3 sm:space-y-3.5 min-w-0">
                        <div className="flex items-start sm:items-center gap-3">
                          <FolderIcon itemsCount={featuredProposal.itemsCount} />
                          <div className="min-w-0">
                            <div
                              className="text-[11px] font-bold uppercase tracking-widest truncate"
                              style={{ color: 'var(--color-accent-secondary-text)' }}
                            >
                              Öne Çıkan Dosya · {featuredProposal.category}
                            </div>
                            <h2 className="font-heading font-bold text-lg sm:text-2xl text-[var(--color-text-primary)] leading-snug mt-0.5">
                              {featuredProposal.title}
                            </h2>
                          </div>
                        </div>

                        <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-2xl">
                          {featuredProposal.summary}
                        </p>

                        {featuredSampleItem && (
                          <blockquote
                            className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-r-xl bg-[var(--color-surface-subtle)] border-l-[3px] font-serif-official text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-2xl"
                            style={{ borderLeftColor: 'var(--color-accent-secondary-solid)' }}
                          >
                            Madde {featuredSampleItem.itemNumber}: “{featuredSampleItem.content}”
                          </blockquote>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedProposalId(featuredProposal.id)}
                            className="memleket-btn-decision w-full sm:w-auto justify-center px-4 h-11 sm:h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>Klasörü İncele ve Oyla</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                            {featuredProposal.itemsCount} madde ·{' '}
                            {featuredProposal.totalVotes.toLocaleString('tr-TR')} oy ·{' '}
                            <strong style={{ color: 'var(--color-accent-secondary-text)' }}>
                              %{proposalTrustMap[featuredProposal.id] || 75} Seviye 3–4 doğrulanmış
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Circular SVG Approval Gauge */}
                      <div className="flex flex-col items-center">
                        <div className="relative w-32 h-32 sm:w-40 sm:h-40">
                          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                            <circle
                              cx="60"
                              cy="60"
                              r="54"
                              fill="none"
                              stroke="var(--color-surface-subtle)"
                              strokeWidth="10"
                            />
                            <circle
                              cx="60"
                              cy="60"
                              r="54"
                              fill="none"
                              stroke="var(--color-accent-secondary-solid)"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={`${featuredDash} ${gaugeCircumference}`}
                              className="transition-all duration-700"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="font-heading text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tabular-nums">
                              %{featuredProposal.approvalRate}
                            </span>
                            <span className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                              Ortalama Kabul
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Single-Column Folder List Header */}
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5 pt-2">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
                      Öneri Klasörleri
                    </h2>
                    <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                      ({filteredAndSortedProposals.length})
                    </span>
                  </div>
                  {citizen.tier < 4 && (
                    <button
                      type="button"
                      onClick={() => setIsVerificationOpen(true)}
                      className="text-xs font-semibold text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Doğrulamayı Seviye 4’e yükselt →
                    </button>
                  )}
                </div>

                {/* Single-Column Folder Cards */}
                {filteredAndSortedProposals.length === 0 ? (
                  <div className="memleket-card p-8 sm:p-12 text-center space-y-2.5">
                    <Vote className="w-7 h-7 text-[var(--color-text-muted)] mx-auto" />
                    <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                      Aramanıza uygun dosya bulunamadı
                    </h3>
                    <p className="text-xs text-[var(--color-text-secondary)] max-w-sm mx-auto">
                      Farklı bir anahtar kelime deneyebilir veya tüm kategorilere dönebilirsiniz.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredAndSortedProposals.map((proposal) => (
                      <ProposalCard
                        key={proposal.id}
                        proposal={proposal}
                        verifiedSharePct={proposalTrustMap[proposal.id] ?? 75}
                        onSelect={(p) => setSelectedProposalId(p.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* ============ 4 KURAL / NASIL ÇALIŞIR BANDI ============ */}
            <section
              id="nasil"
              className="mt-8 sm:mt-10 border-y border-[var(--color-border)] bg-[var(--color-surface)] py-10 sm:py-14"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-7 space-y-7 sm:space-y-10">
                <div className="max-w-xl space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-text-muted)]">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--color-accent-secondary-solid)' }}
                    />
                    <span>Nasıl çalışır</span>
                  </div>
                  <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[var(--color-text-primary)] leading-tight">
                    Dört kademe, tek şeffaf standart.
                  </h2>
                  <p className="text-sm sm:text-base text-[var(--color-text-secondary)] leading-relaxed">
                    Her oyun güvenilirliği doğrulama kademesine göre izlenir; kimlik verisi asla ham haliyle tutulmaz.
                  </p>
                </div>

                <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                  {[
                    {
                      no: '1',
                      title: 'IP + MAC Disiplini',
                      desc: 'Misafirler (S1) cihaz başına tekil, e-posta üyeleri (S2) en fazla 3 hesapla katılır. Telefon (S3) sonrası paylaşım limiti kalkar.',
                    },
                    {
                      no: '2',
                      title: 'SHA-256 TCKN Güvencesi',
                      desc: 'Seviye 4 doğrulamada T.C. Kimlik Numaranız veritabanına asla kaydedilmez; yalnızca tek yönlü SHA-256 özeti saklanır.',
                    },
                    {
                      no: '3',
                      title: 'Otomatik Oy Yükseltme',
                      desc: 'Oylar doğrulama sınıfına göre raporlanır. Seviyenizi yükselttiğinizde geçmiş tüm oylarınız otomatik olarak yeni sınıfınıza taşınır.',
                    },
                    {
                      no: '4',
                      title: 'Yönetici Onaylı Arşiv',
                      desc: 'Oylar anında işlenir; görüş (S3+), alternatif madde taslağı ve yeni klasörler (S4) moderasyon onayından geçerek arşive girer.',
                    },
                  ].map((step) => (
                    <li
                      key={step.no}
                      className="pt-4 first:pt-0 sm:pt-0 border-t first:border-t-0 sm:border-t-0 lg:border-l lg:first:border-l-0 border-[var(--color-border)] lg:pl-6 lg:first:pl-0 space-y-2.5"
                    >
                      <span
                        className="w-10 h-10 rounded-xl border flex items-center justify-center font-heading font-bold text-sm tabular-nums"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderColor: 'var(--color-accent-border)',
                          color: 'var(--color-accent-text)',
                        }}
                      >
                        {step.no}
                      </span>
                      <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                        {step.title}
                      </h3>
                      <p className="text-xs sm:text-[13.5px] text-[var(--color-text-secondary)] leading-relaxed">
                        {step.desc}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            {/* ============ EDİTORYAL CTA KUTUSU ============ */}
            <section className="py-10 sm:py-16">
              <div className="max-w-6xl mx-auto px-4 sm:px-7">
                <div
                  className="relative overflow-hidden rounded-2xl sm:rounded-3xl px-5 sm:px-12 py-8 sm:py-14 space-y-5"
                  style={{
                    backgroundColor: 'var(--color-text-primary)',
                    color: 'var(--color-bg)',
                  }}
                >
                  <div
                    className="absolute -left-32 -bottom-44 w-[420px] h-[420px] rounded-full opacity-30 blur-3xl pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(closest-side, var(--color-accent-secondary-solid), transparent 70%)',
                    }}
                  />
                  <div
                    className="absolute -right-32 -top-44 w-[420px] h-[420px] rounded-full opacity-30 blur-3xl pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(closest-side, var(--color-accent-solid), transparent 70%)',
                    }}
                  />

                  <div className="relative space-y-4 max-w-2xl">
                    <div className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-65">
                      demokratiktoplum
                    </div>
                    <h2 className="font-heading font-bold text-2xl sm:text-4xl leading-tight">
                      Sıradaki kararı birlikte yazalım.
                    </h2>
                    <p className="text-sm sm:text-base opacity-80 leading-relaxed">
                      Kademeli doğrulamanı tamamla; açık maddeleri oku, oyunu yüksek güven sınıfında ver, itirazın
                      varsa alternatif madde taslağını bırak.
                    </p>
                    <div className="flex flex-col sm:flex-row flex-wrap sm:items-center gap-2.5 sm:gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsVerificationOpen(true)}
                        className="w-full sm:w-auto justify-center px-5 h-11 sm:h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-95"
                        style={{
                          backgroundColor: 'var(--color-bg)',
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          {citizen.tier === 4
                            ? 'Seviye 4 Doğrulamanız Aktif'
                            : 'Doğrulamayı Başlat / Yükselt'}
                        </span>
                      </button>
                      {featuredProposal && (
                        <button
                          type="button"
                          onClick={() => setSelectedProposalId(featuredProposal.id)}
                          className="w-full sm:w-auto justify-center px-5 h-11 sm:h-10 rounded-xl text-xs sm:text-sm font-semibold border border-current/35 hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          Açık maddelere bak
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* ============ ZENGİN 4 SÜTUNLU ALT BİLGİ ============ */}
      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-7 py-8 sm:py-10 space-y-6 sm:space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="space-y-3">
              <BrandLockup />
              <p className="text-xs text-[var(--color-text-muted)] leading-relaxed max-w-xs">
                Klasör · madde · oy · alternatif. Karar süreçlerini herkesin okuyabildiği bir sadelikte ve
                kademeli doğrulama güvencesinde tutan doğrudan katılım platformu.
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                Platform
              </h4>
              <ul className="space-y-2 text-xs text-[var(--color-text-secondary)]">
                {proposals
                  .filter((p) => p.status === 'approved')
                  .slice(0, 4)
                  .map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAdminView(false);
                          setSelectedProposalId(p.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 text-left cursor-pointer"
                      >
                        {p.category}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                Katılım
              </h4>
              <ul className="space-y-2 text-xs text-[var(--color-text-secondary)]">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsVerificationOpen(true)}
                    className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    4 Kademeli Doğrulama
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      if (citizen.tier < 4) setIsVerificationOpen(true);
                      else setIsCreateProposalOpen(true);
                    }}
                    className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Yeni Öneri Klasörü
                  </button>
                </li>
                {citizen.isAdmin === true && (
                  <li>
                    <button
                      type="button"
                      onClick={() => setIsAdminView(true)}
                      className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Yönetim &amp; Moderasyon Paneli
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                Güvenlik &amp; Marka
              </h4>
              <ul className="space-y-2 text-xs text-[var(--color-text-secondary)]">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsVerificationOpen(true)}
                    className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    SHA-256 TCKN Gizlilik Güvencesi
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsVerificationOpen(true)}
                    className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    IP + MAC Anti-Spam Protokolü
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsBrandGuideOpen(true)}
                    className="hover:text-[var(--color-accent-text)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Marka Rehberi
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-5 sm:pt-6 border-t border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
            <span>© 2026 demokratiktoplum · Katılımcı Demokrasi Arşivi</span>
            <span>Ham T.C. Kimlik Numarası asla kaydedilmez (yalnızca SHA-256 özet)</span>
          </div>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-lg bottom-4 sm:bottom-6 z-50 px-4 py-3 sm:py-2.5 rounded-2xl sm:rounded-full shadow-xl flex items-center gap-2.5 text-xs sm:text-sm font-semibold"
          style={{
            backgroundColor: 'var(--color-text-primary)',
            color: 'var(--color-bg)',
          }}
        >
          <CheckCircle2
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--color-accent-secondary-solid)' }}
          />
          <span className="leading-snug">{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      <VerificationModal
        isOpen={isVerificationOpen}
        onClose={() => {
          setIsVerificationOpen(false);
          setVerificationModalOptions({});
        }}
        citizen={citizen}
        userVoteCount={votes.length}
        maxTier2PerDevice={appSettings.tier2MaxAccountsPerDevice}
        initialStep={verificationModalOptions.step}
        initialAuthMode={verificationModalOptions.authMode}
        onSaveProfile={handleSaveProfile}
        onSignOut={handleSignOut}
      />

      <CreateProposalModal
        isOpen={isCreateProposalOpen}
        onClose={() => setIsCreateProposalOpen(false)}
        citizen={citizen}
        categories={appSettings.categories}
        defaultTags={appSettings.defaultTags}
        minTierToPropose={appSettings.minTierToPropose}
        onOpenVerification={() => setIsVerificationOpen(true)}
        onSubmitProposal={handleCreateProposal}
      />

      {addItemProposalId && (
        <AddItemModal
          isOpen={isAddItemOpen}
          onClose={() => {
            setIsAddItemOpen(false);
            setAddItemProposalId(null);
          }}
          proposal={proposals.find((p) => p.id === addItemProposalId) || proposals[0]}
          citizen={citizen}
          onOpenVerification={() => setIsVerificationOpen(true)}
          onAddItem={handleAddItem}
        />
      )}

      <ThemeConfigModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        activeTheme={activeTheme}
        onSelectTheme={(theme) => {
          setActiveTheme(theme);
          saveStoredTheme(theme);
          applyThemeToDOM(theme);
        }}
      />

      <BrandGuideModal
        isOpen={isBrandGuideOpen}
        onClose={() => setIsBrandGuideOpen(false)}
      />
    </div>
  );
}
