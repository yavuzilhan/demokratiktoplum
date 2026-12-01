import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  SlidersHorizontal,
  Vote,
  FolderOpen,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  BarChart3,
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  auth,
  FirestoreConnectionState,
} from './firebase';
import {
  AppSettings,
  ContentKind,
  PollOption,
  Proposal,
  ProposalItem,
  ItemComment,
  VoteChoice,
  VoteRecord,
  CitizenProfile,
  ProposalSortOption,
  VerificationTier,
  RejectionEmailResult,
} from './types';
import { INITIAL_ELECTION_POLL } from './data/turkishParties';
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
  getCommentEditCountToday,
  getTodayDateKey,
  recordCommentEditToday,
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
  fetchUserOwnContentFromFirestore,
  fetchUserVotesFromFirestore,
  loadUserProfileFromFirestore,
  queueRejectionEmailInFirestore,
  saveAppSettingsToFirestore,
  seedArchiveToFirestore,
  syncCommentSupportToFirestore,
  syncCommentToFirestore,
  syncItemToFirestore,
  syncPollVoteToFirestore,
  syncProposalArchiveRequestToFirestore,
  syncProposalToFirestore,
  syncUpgradedVotesToFirestore,
  syncVoteToFirestore,
} from './services/firestoreService';
import { Header } from './components/Header';
import { BrandLockup } from './components/BrandMark';
import { FolderIcon } from './components/FolderIcon';
import { PartyLogo } from './components/PartyLogo';
import { ProposalCard } from './components/ProposalCard';
import { ProposalDetail } from './components/ProposalDetail';
import { PollDetail } from './components/PollDetail';
import { VerificationModal } from './components/VerificationModal';
import {
  CreateProposalModal,
  CreateProposalSubmission,
} from './components/CreateProposalModal';
import { AddItemModal } from './components/AddItemModal';
import { AdminPanel } from './components/AdminPanel';
import { UserPanel } from './components/UserPanel';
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
  const [isUserPanelView, setIsUserPanelView] = useState(false);
  const [unsyncedProposalIds, setUnsyncedProposalIds] = useState<string[]>([]);

  // Modals
  const [isVerificationOpen, setIsVerificationOpen] = useState(false);
  const [verificationModalOptions, setVerificationModalOptions] = useState<{
    step?: VerificationTier;
    authMode?: 'login' | 'register';
  }>({});
  const [isCreateProposalOpen, setIsCreateProposalOpen] = useState(false);
  const [createModalInitialKind, setCreateModalInitialKind] = useState<ContentKind | null>(null);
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

  const openCreateContentModal = (initialKind?: ContentKind) => {
    if (!citizen.isAdmin && citizen.tier < appSettings.minTierToPropose) {
      openVerificationModal({
        step: appSettings.minTierToPropose,
        authMode: 'register',
      });
      showToast(
        appSettings.minTierToPropose === 2
          ? 'Öneri veya anket ekleyebilmek için üye olup e-posta adresinizi doğrulamanız (Seviye 2) gerekir.'
          : `Öneri veya anket ekleyebilmek için Seviye ${appSettings.minTierToPropose} doğrulaması gerekir.`
      );
      return;
    }
    setCreateModalInitialKind(initialKind ?? null);
    setIsCreateProposalOpen(true);
  };

  // Search & Filter state for Main Screen
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [contentKindFilter, setContentKindFilter] = useState<'all' | ContentKind>('all');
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
        !isUserPanelView &&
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
  }, [selectedProposalId, isAdminView, isUserPanelView]);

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

    // Ana sayfada YALNIZCA onaylı klasör/anket başlıklarını ve tek belge sabitleri (settings/app_config) oku
    Promise.all([fetchProposalsFromFirestore(), fetchAppSettingsFromFirestore()]).then(
      ([remote, remoteSettings]) => {
        setFirestoreState(remote.connectionState);
        if (remote.proposals && remote.proposals.length > 0) {
          const hasAnyPoll = remote.proposals.some((p) => p.kind === 'poll');
          const remoteList = hasAnyPoll
            ? remote.proposals
            : [INITIAL_ELECTION_POLL, ...remote.proposals];
          setProposals((prev) => {
            const byId = new Map<string, Proposal>();
            // Preserve any local draft/pending/rejected user proposals not yet in public approved query
            prev
              .filter((p) => p.status !== 'approved')
              .forEach((p) => byId.set(p.id, p));
            remoteList.forEach((p) => byId.set(p.id, p));
            const mergedProposals = Array.from(byId.values());
            saveProposals(mergedProposals);
            return mergedProposals;
          });
        }
        if (remoteSettings) {
          const mergedCategories = remoteSettings.categories.includes('Seçim & Siyaset')
            ? remoteSettings.categories
            : [...remoteSettings.categories, 'Seçim & Siyaset'];
          const nextSettings: AppSettings = {
            ...remoteSettings,
            categories: mergedCategories,
          };
          setAppSettings(nextSettings);
          saveStoredAppSettings(nextSettings);
        }
      }
    );

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        fetchedAdminArchiveRef.current = false;
        setIsAdminView(false);
        setIsUserPanelView(false);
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

      // Oturum açan kullanıcının kendi taslak/onay bekleyen/yayında/reddedilen gönderilerini Firestore'dan çek
      fetchUserOwnContentFromFirestore(fbUser.uid).then((own) => {
        if (own.proposals && own.proposals.length > 0) {
          setProposals((prev) => {
            const byId = new Map<string, Proposal>();
            prev.forEach((p) => byId.set(p.id, p));
            own.proposals!.forEach((p) => byId.set(p.id, p));
            const mergedList = Array.from(byId.values());
            saveProposals(mergedList);
            return mergedList;
          });
        }
        if (own.items && own.items.length > 0) {
          const normalized = own.items.map((item) =>
            item.votesByTier
              ? item
              : { ...item, votesByTier: distributeInitialVotesByTier(item.votes) }
          );
          setItems((prev) => {
            const byId = new Map<string, ProposalItem>();
            prev.forEach((it) => byId.set(it.id, it));
            normalized.forEach((it) => byId.set(it.id, it));
            const mergedList = Array.from(byId.values());
            saveItems(mergedList);
            return mergedList;
          });
        }
        if (own.comments && own.comments.length > 0) {
          setComments((prev) => {
            const byId = new Map<string, ItemComment>();
            prev.forEach((c) => byId.set(c.id, c));
            own.comments!.forEach((c) => byId.set(c.id, c));
            const mergedList = Array.from(byId.values());
            saveComments(mergedList);
            return mergedList;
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

  // Lazy-load: Yalnızca kullanıcı bir öneri klasörünü açtığında o klasörün maddelerini ve yorumlarını oku (oturum başına 1 kez)
  useEffect(() => {
    if (!selectedProposalId) return;
    const selectedObj = proposals.find((p) => p.id === selectedProposalId);
    if (selectedObj?.kind === 'poll') return;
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

  // On-demand User Panel sync: Panelim açıldığında kullanıcının tüm taslak/bekleyen/yayında/arşivli kayıtlarını veritabanından tazele
  useEffect(() => {
    const activeUid = auth.currentUser?.uid || citizen.uid;
    if (!isUserPanelView || !activeUid) return;

    fetchUserOwnContentFromFirestore(activeUid).then((own) => {
      if (own.proposals && own.proposals.length > 0) {
        setProposals((prev) => {
          const byId = new Map<string, Proposal>();
          prev.forEach((p) => byId.set(p.id, p));
          own.proposals!.forEach((p) => byId.set(p.id, p));
          const mergedList = Array.from(byId.values());
          saveProposals(mergedList);
          return mergedList;
        });
      }
      if (own.items && own.items.length > 0) {
        const normalized = own.items.map((item) =>
          item.votesByTier
            ? item
            : { ...item, votesByTier: distributeInitialVotesByTier(item.votes) }
        );
        setItems((prev) => {
          const byId = new Map<string, ProposalItem>();
          prev.forEach((it) => byId.set(it.id, it));
          normalized.forEach((it) => byId.set(it.id, it));
          const mergedList = Array.from(byId.values());
          saveItems(mergedList);
          return mergedList;
        });
      }
      if (own.comments && own.comments.length > 0) {
        setComments((prev) => {
          const byId = new Map<string, ItemComment>();
          prev.forEach((c) => byId.set(c.id, c));
          own.comments!.forEach((c) => byId.set(c.id, c));
          const mergedList = Array.from(byId.values());
          saveComments(mergedList);
          return mergedList;
        });
      }
    });
  }, [isUserPanelView, citizen.uid]);

  // On-demand Admin Archive: Yalnızca yetkili yönetici Yönetim Panelini açtığında onay bekleyen tüm kayıtları oku
  useEffect(() => {
    if (!isAdminView || citizen.isAdmin !== true) return;
    if (fetchedAdminArchiveRef.current) return;

    fetchedAdminArchiveRef.current = true;
    fetchAdminArchiveFromFirestore().then((adminArchive) => {
      setFirestoreState(adminArchive.connectionState);
      if (adminArchive.proposals && adminArchive.proposals.length > 0) {
        const hasAnyPoll = adminArchive.proposals.some((p) => p.kind === 'poll');
        const remoteAdminProposals = hasAnyPoll
          ? adminArchive.proposals
          : [INITIAL_ELECTION_POLL, ...adminArchive.proposals];
        setProposals((prev) => {
          const byId = new Map<string, Proposal>();
          // Henüz veritabanına yazılamamış yerel taslakları kaybetmeden uzak kayıtları birleştir
          prev
            .filter((p) => unsyncedProposalIds.includes(p.id))
            .forEach((p) => byId.set(p.id, p));
          remoteAdminProposals.forEach((p) => byId.set(p.id, p));
          const mergedAdminProposals = Array.from(byId.values());
          saveProposals(mergedAdminProposals);
          return mergedAdminProposals;
        });
      }
      if (adminArchive.items && adminArchive.items.length > 0) {
        const normalized = adminArchive.items.map((item) =>
          item.votesByTier
            ? item
            : { ...item, votesByTier: distributeInitialVotesByTier(item.votes) }
        );
        setItems((prev) => {
          const byId = new Map<string, ProposalItem>();
          prev
            .filter((it) => unsyncedProposalIds.includes(it.proposalId))
            .forEach((it) => byId.set(it.id, it));
          normalized.forEach((it) => byId.set(it.id, it));
          const mergedItems = Array.from(byId.values());
          saveItems(mergedItems);
          return mergedItems;
        });
      }
      if (adminArchive.comments && adminArchive.comments.length > 0) {
        setComments(adminArchive.comments);
        saveComments(adminArchive.comments);
      }
    });
  }, [isAdminView, citizen.isAdmin, unsyncedProposalIds]);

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

  // Per-proposal/poll verified vote trust % (Tier 3 + Tier 4 share)
  const proposalTrustMap = useMemo(() => {
    const map: Record<string, number> = {};
    proposals.forEach((p) => {
      if (p.kind === 'poll') {
        const opts = p.pollOptions || [];
        const total = opts.reduce((s, o) => s + o.votes, 0);
        if (total === 0) {
          map[p.id] = 100;
          return;
        }
        const verified = opts.reduce(
          (s, o) => s + (o.votesByTier?.tier3 || 0) + (o.votesByTier?.tier4 || 0),
          0
        );
        map[p.id] = Math.round((verified / total) * 100);
        return;
      }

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

  // Featured Spotlight (Admin-pinned featuredProposalId first, else highest totalVotes among approved)
  const featuredProposal = useMemo(() => {
    const approved = proposals.filter((p) => p.status === 'approved');
    if (approved.length === 0) return null;
    if (appSettings.featuredProposalId) {
      const pinned = approved.find((p) => p.id === appSettings.featuredProposalId);
      if (pinned) return pinned;
    }
    return [...approved].sort((a, b) => b.totalVotes - a.totalVotes)[0];
  }, [proposals, appSettings.featuredProposalId]);

  const featuredSampleItem = useMemo(() => {
    if (!featuredProposal || featuredProposal.kind === 'poll') return null;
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

  // Filter and sort proposals & polls
  const filteredAndSortedProposals = useMemo(() => {
    let list = proposals.filter((p) => p.status === 'approved' || isAdminView);

    if (contentKindFilter !== 'all') {
      list = list.filter((p) => (p.kind === 'poll' ? 'poll' : 'proposal') === contentKindFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          (p.pollOptions || []).some(
            (opt) =>
              opt.label.toLowerCase().includes(q) ||
              (opt.shortName || '').toLowerCase().includes(q)
          )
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
  }, [proposals, searchQuery, selectedCategory, contentKindFilter, sortOption, isAdminView]);

  // Pending count for Admin badge (includes archive requests)
  const pendingCount = useMemo(() => {
    const pCount = proposals.filter((p) => p.status === 'pending').length;
    const archReqCount = proposals.filter(
      (p) => p.status === 'approved' && p.archiveRequested === true
    ).length;
    const iCount = items.filter((i) => i.status === 'pending').length;
    const cCount = comments.filter((c) => c.status === 'pending').length;
    return pCount + archReqCount + iCount + cCount;
  }, [proposals, items, comments]);

  // Personal draft count for current signed-in user's Panelim badge
  const userDraftCount = useMemo(() => {
    if (!citizen.uid) return 0;
    return proposals.filter((p) => p.authorUid === citizen.uid && p.status === 'draft').length;
  }, [proposals, citizen.uid]);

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
        updatedProposals,
        touchedVoteRecords,
        touchedItems,
        touchedPolls,
      } = computeUpgradedVotesAndItems(votes, items, newProfile, proposals);

      if (upgradedCount > 0) {
        setVotes(updatedVotes);
        saveVotes(updatedVotes);
        setItems(updatedItems);
        saveItems(updatedItems);
        if (touchedPolls.length > 0) {
          setProposals(updatedProposals);
          saveProposals(updatedProposals);
        }
        syncUpgradedVotesToFirestore(touchedVoteRecords, touchedItems, touchedPolls);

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
    const parentProposalForGuard = proposals.find((p) => p.id === targetItem.proposalId);
    if (parentProposalForGuard && parentProposalForGuard.status !== 'approved') {
      const msg = 'Bu öneri arşivlendiği (pasif olduğu) veya henüz yayında olmadığı için oylamaya kapalıdır.';
      showToast(msg);
      return { ok: false, warning: msg };
    }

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

  // Handle tiered voting on a Poll option (with 1/day change limit + real Firestore persistence)
  const handleVotePoll = async (
    proposalId: string,
    optionId: string
  ): Promise<{ ok: boolean; warning?: string }> => {
    const targetPoll = proposals.find((p) => p.id === proposalId && p.kind === 'poll');
    if (!targetPoll || !targetPoll.pollOptions) return { ok: false };
    if (targetPoll.status !== 'approved') {
      const msg = 'Bu anket arşivlendiği (pasif olduğu) veya henüz yayında olmadığı için oylamaya kapalıdır.';
      showToast(msg);
      return { ok: false, warning: msg };
    }

    const targetOption = targetPoll.pollOptions.find((o) => o.id === optionId);
    if (!targetOption) return { ok: false };

    const pollItemKey = `poll_${proposalId}`;
    const existingVoteIndex = votes.findIndex((v) => v.itemId === pollItemKey);
    const existingVote = existingVoteIndex >= 0 ? votes[existingVoteIndex] : null;

    if (
      existingVote &&
      existingVote.pollOptionId === optionId &&
      existingVote.tier === citizen.tier
    ) {
      return { ok: true };
    }

    const todayKey = getTodayDateKey();
    const isChangingOption = Boolean(existingVote && existingVote.pollOptionId !== optionId);
    const maxChangesPerDay = Math.max(1, appSettings.maxVoteChangesPerDay || 1);

    if (!citizen.isAdmin && isChangingOption && existingVote) {
      const usedToday =
        existingVote.lastChangedDate === todayKey ? existingVote.changeCountToday ?? 1 : 0;
      if (usedToday >= maxChangesPerDay) {
        const warningMsg =
          maxChangesPerDay === 1
            ? 'Bu anketteki tercihinizi günde yalnızca 1 kez değiştirebilirsiniz. Günlük hakkınız doldu; yarın tekrar değişiklik yapabilirsiniz.'
            : `Bu anket için günlük oy değiştirme limitinize (${usedToday}/${maxChangesPerDay}) ulaştınız. Yarın tekrar değiştirebilirsiniz.`;
        addSecurityLog(
          'Anket Oy Değiştirme Limiti',
          `"${targetPoll.title}" anketinde aynı gün içinde ikinci kez tercih değiştirme denemesi engellendi.`
        );
        showToast(warningMsg);
        return { ok: false, warning: warningMsg };
      }
    }

    const currentBucket = tierKey(citizen.tier);
    const prevBucket = existingVote ? tierKey(existingVote.tier) : null;

    const updatedOptions: PollOption[] = targetPoll.pollOptions.map((opt) => {
      let nextVotes = opt.votes;
      const nextTierCounts = {
        tier1: opt.votesByTier?.tier1 || 0,
        tier2: opt.votesByTier?.tier2 || 0,
        tier3: opt.votesByTier?.tier3 || 0,
        tier4: opt.votesByTier?.tier4 || 0,
      };

      if (existingVote && existingVote.pollOptionId === opt.id && prevBucket) {
        nextVotes = Math.max(0, nextVotes - 1);
        nextTierCounts[prevBucket] = Math.max(0, nextTierCounts[prevBucket] - 1);
      }
      if (opt.id === optionId) {
        nextVotes += 1;
        nextTierCounts[currentBucket] += 1;
      }

      return {
        ...opt,
        votes: nextVotes,
        votesByTier: nextTierCounts,
      };
    });

    const totalVotes = updatedOptions.reduce((sum, o) => sum + o.votes, 0);
    const maxOptionVotes = updatedOptions.reduce((max, o) => Math.max(max, o.votes), 0);
    const approvalRate = totalVotes > 0 ? Math.round((maxOptionVotes / totalVotes) * 100) : 0;

    const updatedPoll: Proposal = {
      ...targetPoll,
      pollOptions: updatedOptions,
      itemsCount: updatedOptions.length,
      totalVotes,
      approvalRate,
    };

    const updatedProposals = proposals.map((p) => (p.id === proposalId ? updatedPoll : p));
    setProposals(updatedProposals);
    saveProposals(updatedProposals);

    const voteId = existingVote
      ? existingVote.id
      : `v_poll_${proposalId}_${citizen.uid || citizen.deviceFingerprint.replace(/[^a-zA-Z0-9]/g, '')}`;

    const nextLastChangedDate =
      !citizen.isAdmin && isChangingOption ? todayKey : existingVote?.lastChangedDate;
    const nextChangeCountToday =
      !citizen.isAdmin && isChangingOption
        ? existingVote?.lastChangedDate === todayKey
          ? (existingVote.changeCountToday ?? 1) + 1
          : 1
        : existingVote?.changeCountToday;

    const newVoteRecord: VoteRecord = {
      id: voteId,
      itemId: pollItemKey,
      proposalId,
      choice: 'accept',
      pollOptionId: optionId,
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

    const optDisplay = targetOption.shortName || targetOption.label;
    addSecurityLog(
      isChangingOption
        ? citizen.isAdmin
          ? 'Anket Oyu Değiştirildi (Yönetici)'
          : 'Anket Oyu Değiştirildi (Günlük 1/1)'
        : 'Anket Oyu Kaydedildi',
      `"${targetPoll.title}" anketinde "${optDisplay}" için Seviye ${citizen.tier} oy işlendi.`
    );

    const syncRes = await syncPollVoteToFirestore(newVoteRecord, updatedPoll);
    if (syncRes.ok) {
      showToast(
        isChangingOption
          ? citizen.isAdmin
            ? `Tercihiniz "${optDisplay}" olarak güncellendi.`
            : `Tercihiniz "${optDisplay}" olarak güncellendi (bugünkü değiştirme hakkınız kullanıldı).`
          : `"${optDisplay}" için oyunuz Seviye ${citizen.tier} sınıfında kaydedildi.`
      );
      return { ok: true };
    } else if (syncRes.voteSaved) {
      showToast(
        `Oyunuz kaydedildi ancak anket sayacı güncellenemedi: ${syncRes.error || 'Sistem kurallarını kontrol edin.'}`
      );
      return { ok: true };
    } else {
      showToast(
        `Anket oyu yerel olarak işlendi (veritabanı senkronizasyonu bekliyor).`
      );
      return { ok: true };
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
      // 0. Dinamik seviye yetkisi kontrolü (Yönetim kurallarından)
      const requiredTier =
        type === 'alternative' ? appSettings.minTierToPropose : appSettings.minTierToComment;
      if (citizen.tier < requiredTier) {
        const msg =
          type === 'alternative'
            ? `Alternatif taslak önerebilmek için en az Seviye ${requiredTier} doğrulaması gereklidir.`
            : `Görüş ve yorum yazabilmek için en az Seviye ${requiredTier} doğrulaması gereklidir.`;
        showToast(msg);
        openVerificationModal({ step: requiredTier });
        return { ok: false, error: msg };
      }

      // 1. Aynı maddeye en fazla 1 görüş ve en fazla 1 alternatif kontrolü
      const maxEditsPerDay = Math.max(1, appSettings.maxCommentEditsPerDay || 1);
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
            ? `Bu maddeye zaten bir alternatif taslak sundunuz. Mevcut taslağınızı günde ${maxEditsPerDay} kez düzenleyebilirsiniz.`
            : `Bu maddeye zaten bir görüş yazdınız. Mevcut görüşünüzü günde ${maxEditsPerDay} kez düzenleyebilirsiniz.`;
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

    // Yönetici dahil hiçbir yeni yorum/alternatif onay olmadan doğrudan yayına alınmaz
    const initialStatus = 'pending' as const;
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

    if (!isAdmin) {
      recordDailyAction({ actorKey, actionType: 'comment', text });
    }
    const syncRes = await syncCommentToFirestore(newComment);

    addSecurityLog(
      type === 'alternative' ? 'Alternatif Madde Sunuldu' : 'Yeni Görüş Gönderildi',
      `${citizen.fullName} (Seviye ${citizen.tier}) Madde ${targetItem?.itemNumber} için katkı oluşturdu (onay kuyruğuna alındı).`
    );

    const msg =
      'Katkınız yönetici onay kuyruğuna iletildi. Yönetici onayının ardından yayına alınacaktır.';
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
    const maxEditsPerDay = Math.max(1, appSettings.maxCommentEditsPerDay || 1);
    const usedEditsToday = getCommentEditCountToday(commentId, existing.lastEditedDate);
    if (!isAdmin && usedEditsToday >= maxEditsPerDay) {
      const msg = `Bu katkınızı bugün zaten ${maxEditsPerDay} kez düzenlediniz. Spam koruması gereği yarın tekrar düzenleyebilirsiniz.`;
      addSecurityLog(
        'Günlük Düzenleme Limiti Uyarısı',
        `${citizen.fullName} günlük düzenleme limitini (${usedEditsToday}/${maxEditsPerDay}) aşmayı denedi.`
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

    if (!isAdmin) {
      recordCommentEditToday(commentId);
    }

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

  // Submit new Proposal (multi-article) OR Poll (multi-option) via 2-step wizard (ALWAYS saved to DB as draft first)
  const handleCreateContent = async (
    data: CreateProposalSubmission
  ): Promise<{ ok: boolean; syncedToDb?: boolean; error?: string }> => {
    const effectiveUid = auth.currentUser?.uid || citizen.uid;
    if (!effectiveUid) {
      const msg = 'Taslak oluşturabilmek için üye oturumunuzun aktif olması gerekir.';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const actorKey = effectiveUid || citizen.deviceFingerprint;
    if (!citizen.isAdmin) {
      if (citizen.tier < appSettings.minTierToPropose) {
        const msg = `Yeni öneri veya anket ekleyebilmek için en az Seviye ${appSettings.minTierToPropose} doğrulaması gereklidir.`;
        showToast(msg);
        openVerificationModal({ step: appSettings.minTierToPropose });
        return { ok: false, error: msg };
      }
      const rateCheck = checkActionRateLimit({
        actorKey,
        actionType: 'proposal',
        cooldownSeconds: appSettings.actionCooldownSeconds,
        dailyLimit: appSettings.maxDailyProposalsPerUser,
      });
      if (!rateCheck.allowed) {
        const msg = rateCheck.reason || 'Günlük yeni içerik ekleme limitinize ulaştınız.';
        showToast(msg);
        return { ok: false, error: msg };
      }

      const validationTargetText =
        data.kind === 'proposal'
          ? data.articles?.[0]?.content || data.summary
          : data.summary;
      const contentCheck = validateContentAntiSpam({
        text: validationTargetText,
        minLength: 10,
        fieldLabel: data.kind === 'proposal' ? 'İlk madde metni' : 'Anket özeti',
        actorKey,
        blockUrls: appSettings.blockUrlsInComments,
      });
      if (!contentCheck.allowed) {
        const msg = contentCheck.reason || 'İçerik anti-spam kontrolünden geçemedi.';
        showToast(msg);
        return { ok: false, error: msg };
      }
    }

    const nowTs = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);
    // Yönetici dahil tüm yeni öneri ve anketler ÖNCE TASLAK (draft) olarak veritabanına kaydedilir;
    // kullanıcı Panelim ekranından "Onaya Gönder" dediğinde yönetici onay kuyruğuna düşer.
    const initialStatus = 'draft' as const;
    const slug = data.title
      .toLowerCase()
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (data.kind === 'poll') {
      const newPollId = 'poll-' + nowTs;
      const builtOptions: PollOption[] = (data.pollOptions || []).map((opt, idx) => ({
        id: `opt-${nowTs}-${idx + 1}`,
        label: opt.label,
        ...(opt.shortName ? { shortName: opt.shortName } : {}),
        color: opt.color || '#166B45',
        ...(opt.logoUrl ? { logoUrl: opt.logoUrl } : {}),
        votes: 0,
        votesByTier: { tier1: 0, tier2: 0, tier3: 0, tier4: 0 },
      }));

      const newPoll: Proposal = {
        id: newPollId,
        kind: 'poll',
        title: data.title,
        slug: slug || newPollId,
        category: data.category,
        summary: data.summary,
        description: data.description,
        authorName: citizen.fullName,
        authorUid: effectiveUid,
        authorTier: citizen.tier,
        isAuthorVerified: citizen.tier === 4,
        createdAt: todayStr,
        status: initialStatus,
        tags: data.tags,
        totalVotes: 0,
        approvalRate: 0,
        itemsCount: builtOptions.length,
        pollOptions: builtOptions,
      };

      const updatedProposals = [newPoll, ...proposals];
      setProposals(updatedProposals);
      saveProposals(updatedProposals);

      if (!citizen.isAdmin) {
        recordDailyAction({ actorKey, actionType: 'proposal', text: data.summary });
      }

      const syncRes = await syncProposalToFirestore(newPoll);
      if (syncRes.ok) {
        setUnsyncedProposalIds((prev) => prev.filter((id) => id !== newPollId));
      } else {
        setUnsyncedProposalIds((prev) => (prev.includes(newPollId) ? prev : [...prev, newPollId]));
      }

      addSecurityLog(
        'Yeni Anket Taslağı Oluşturuldu',
        `"${data.title}" (${builtOptions.length} şık) taslak olarak kaydedildi.`
      );
      showToast(
        syncRes.ok
          ? 'Anket taslağınız veritabanına ve Panelim ekranına kaydedildi. Hazır olduğunda "Onaya Gönder" ile yayın onayına iletebilirsiniz.'
          : `Taslak Panelim'e eklendi ancak veritabanına yazılamadı: ${syncRes.error || 'Güvenlik kurallarını güncelleyip tekrar deneyin.'}`
      );
      setIsAdminView(false);
      setSelectedProposalId(null);
      setIsUserPanelView(true);
      return { ok: true, syncedToDb: syncRes.ok, error: syncRes.error };
    }

    // Standard Proposal with 1..N articles (saved to DB as draft first)
    const newPropId = 'prop-' + nowTs;
    const articles = data.articles && data.articles.length > 0 ? data.articles : [];
    const emptyVotes = { accept: 0, reject: 0, abstain: 0 };

    const newItems: ProposalItem[] = articles.map((art, idx) => ({
      id: `item-${nowTs}-${idx + 1}`,
      proposalId: newPropId,
      itemNumber: idx + 1,
      title: art.title,
      content: art.content,
      status: initialStatus,
      createdAt: todayStr,
      submittedBy: citizen.fullName,
      submitterUid: effectiveUid,
      isVerifiedSubmitter: citizen.tier === 4,
      votes: { ...emptyVotes },
      votesByTier: distributeInitialVotesByTier(emptyVotes),
      commentsCount: 0,
      alternativesCount: 0,
    }));

    const newProposal: Proposal = {
      id: newPropId,
      kind: 'proposal',
      title: data.title,
      slug: slug || newPropId,
      category: data.category,
      summary: data.summary,
      description: data.description,
      authorName: citizen.fullName,
      authorUid: effectiveUid,
      authorTier: citizen.tier,
      isAuthorVerified: citizen.tier === 4,
      createdAt: todayStr,
      status: initialStatus,
      tags: data.tags,
      totalVotes: 0,
      approvalRate: 0,
      itemsCount: newItems.length,
    };

    const updatedProposals = [newProposal, ...proposals];
    const updatedItems = [...newItems, ...items];
    setProposals(updatedProposals);
    setItems(updatedItems);
    saveProposals(updatedProposals);
    saveItems(updatedItems);

    if (!citizen.isAdmin) {
      recordDailyAction({
        actorKey,
        actionType: 'proposal',
        text: newItems[0]?.content || data.summary,
      });
    }

    const propSyncRes = await syncProposalToFirestore(newProposal);
    const itemSyncResults = await Promise.all(newItems.map((it) => syncItemToFirestore(it)));
    const allSynced = propSyncRes.ok && itemSyncResults.every((r) => r.ok);
    const firstSyncErr = propSyncRes.error || itemSyncResults.find((r) => !r.ok)?.error;

    if (allSynced) {
      setUnsyncedProposalIds((prev) => prev.filter((id) => id !== newPropId));
    } else {
      setUnsyncedProposalIds((prev) => (prev.includes(newPropId) ? prev : [...prev, newPropId]));
    }

    addSecurityLog(
      'Yeni Öneri Taslağı Oluşturuldu',
      `"${data.title}" (${newItems.length} madde) taslak olarak kaydedildi.`
    );
    showToast(
      allSynced
        ? 'Öneri taslağınız ve maddeleri veritabanına ve Panelim ekranına kaydedildi. Hazır olduğunda "Onaya Gönder" ile yayın onayına iletebilirsiniz.'
        : `Taslak Panelim'e eklendi ancak veritabanına yazılamadı: ${firstSyncErr || 'Güvenlik kurallarını güncelleyip tekrar deneyin.'}`
    );
    setIsAdminView(false);
    setSelectedProposalId(null);
    setIsUserPanelView(true);
    return { ok: true, syncedToDb: allSynced, error: firstSyncErr };
  };

  // Submit new item to existing proposal (ALWAYS pending moderation, even for admins)
  const handleAddItem = (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
  }) => {
    const actorKey = citizen.uid || citizen.deviceFingerprint;
    if (!citizen.isAdmin) {
      if (citizen.tier < appSettings.minTierToPropose) {
        showToast(
          `Yeni madde ekleyebilmek için en az Seviye ${appSettings.minTierToPropose} doğrulaması gereklidir.`
        );
        openVerificationModal({ step: appSettings.minTierToPropose });
        return;
      }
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
    // Yönetici dahil hiçbir yeni madde onay kuyruğundan geçmeden doğrudan yayına alınmaz
    const initialStatus = 'pending' as const;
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
    if (!citizen.isAdmin) {
      recordDailyAction({ actorKey, actionType: 'proposal', text: data.content });
    }
    void syncItemToFirestore(newItem);

    addSecurityLog(
      'Yeni Madde Teklifi',
      `Madde ${data.itemNumber} teklifi yönetici onay kuyruğuna gönderildi.`
    );
    showToast('Yeni madde teklifiniz yönetici onay kuyruğuna gönderildi.');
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

  // Shared helper: look up author's verified email and queue rejection notice if verified
  const notifyAuthorOnRejection = async (params: {
    authorUid?: string;
    authorName: string;
    contentType: 'proposal' | 'poll' | 'item' | 'comment' | 'alternative';
    contentId: string;
    contentTitle: string;
    reason: string;
  }): Promise<RejectionEmailResult> => {
    const cleanReason =
      params.reason.trim() || 'Topluluk yayın ve moderasyon ilkelerine uygun bulunmadı.';

    if (!params.authorUid) {
      return {
        ok: true,
        contentType: params.contentType,
        contentTitle: params.contentTitle,
        authorName: params.authorName,
        reason: cleanReason,
        emailVerified: false,
        queuedToMailCollection: false,
      };
    }

    const authorProfile = await loadUserProfileFromFirestore(params.authorUid);
    const verifiedEmail =
      authorProfile?.email &&
      authorProfile.email.includes('@') &&
      authorProfile.emailVerified === true
        ? authorProfile.email.trim()
        : undefined;

    if (!verifiedEmail) {
      return {
        ok: true,
        contentType: params.contentType,
        contentTitle: params.contentTitle,
        authorName: params.authorName,
        reason: cleanReason,
        email: authorProfile?.email || undefined,
        emailVerified: false,
        queuedToMailCollection: false,
      };
    }

    const mailRes = await queueRejectionEmailInFirestore({
      toEmail: verifiedEmail,
      authorUid: params.authorUid,
      authorName: params.authorName,
      contentType: params.contentType,
      contentId: params.contentId,
      contentTitle: params.contentTitle,
      reason: cleanReason,
    });

    addSecurityLog(
      'Red Gerekçesi E-posta Bildirimi',
      `${params.authorName} (${verifiedEmail}) için red gerekçesi e-posta kuyruğuna işlendi.`
    );

    return {
      ok: true,
      contentType: params.contentType,
      contentTitle: params.contentTitle,
      authorName: params.authorName,
      reason: cleanReason,
      email: verifiedEmail,
      emailVerified: true,
      queuedToMailCollection: mailRes.queued,
      mailtoUrl: mailRes.mailtoUrl,
      error: mailRes.error,
    };
  };

  // Moderation & Full Admin CRUD Handlers
  const handleApproveProposal = async (id: string) => {
    const target = proposals.find((p) => p.id === id);
    if (!target) return;

    // Onaylanan önerinin bekleyen veya taslak çocuk maddelerini de birlikte yayına al
    let updatedItemsCount = target.itemsCount;
    if (target.kind !== 'poll') {
      const childPendingItems = items.filter(
        (it) => it.proposalId === id && (it.status === 'pending' || it.status === 'draft')
      );
      if (childPendingItems.length > 0) {
        const nextItems = items.map((it) =>
          it.proposalId === id && (it.status === 'pending' || it.status === 'draft')
            ? {
                ...it,
                status: 'approved' as const,
                rejectionReason: undefined,
                rejectedAt: undefined,
              }
            : it
        );
        setItems(nextItems);
        saveItems(nextItems);
        childPendingItems.forEach((it) => {
          void syncItemToFirestore({
            ...it,
            status: 'approved',
            rejectionReason: undefined,
            rejectedAt: undefined,
          });
        });
        updatedItemsCount = nextItems.filter(
          (it) => it.proposalId === id && it.status === 'approved'
        ).length;
      }
    }

    await handleUpdateProposal({
      ...target,
      itemsCount: updatedItemsCount,
      status: 'approved',
      rejectionReason: undefined,
      rejectedAt: undefined,
      archiveRequested: false,
      archiveRequestReason: undefined,
      archiveRequestedAt: undefined,
      archivedAt: undefined,
    });
  };

  // Admin approves archiving (deactivating) a live proposal or poll
  const handleApproveArchiveRequest = async (
    id: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'İçerik bulunamadı.' };

    const archivedProposal: Proposal = {
      ...target,
      status: 'archived',
      archiveRequested: false,
      archivedAt: new Date().toISOString(),
    };
    const nextProposals = proposals.map((p) => (p.id === id ? archivedProposal : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);
    if (selectedProposalId === id) {
      setSelectedProposalId(null);
    }

    // If this archived item was pinned as the home spotlight, revert spotlight to auto
    if (appSettings.featuredProposalId === id) {
      const nextSettings: AppSettings = {
        ...appSettings,
        featuredProposalId: undefined,
        updatedAt: new Date().toISOString(),
      };
      setAppSettings(nextSettings);
      saveStoredAppSettings(nextSettings);
      void saveAppSettingsToFirestore(nextSettings);
    }

    const res = await syncProposalToFirestore(archivedProposal);
    addSecurityLog(
      'İçerik Arşive (Pasife) Alındı',
      `"${target.title}" yönetici onayı ile arşive (pasif duruma) alındı.`
    );
    showToast(
      res.ok
        ? `"${target.title}" arşive (pasif duruma) alındı ve aktif listeden kaldırıldı.`
        : res.error || 'Arşivleme kaydedilemedi.'
    );
    return res;
  };

  // Admin dismisses an author's archive request (content stays live)
  const handleDismissArchiveRequest = async (
    id: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'İçerik bulunamadı.' };

    const keptLive: Proposal = {
      ...target,
      archiveRequested: false,
      archiveRequestReason: undefined,
      archiveRequestedAt: undefined,
    };
    const nextProposals = proposals.map((p) => (p.id === id ? keptLive : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const res = await syncProposalToFirestore(keptLive);
    addSecurityLog(
      'Arşiv Talebi Reddedildi',
      `"${target.title}" için arşive alma talebi reddedildi; içerik yayında kalmaya devam ediyor.`
    );
    showToast(
      res.ok
        ? 'Arşive alma talebi reddedildi; içerik yayında kalmaya devam ediyor.'
        : res.error || 'İşlem kaydedilemedi.'
    );
    return res;
  };

  // ================= USER PERSONAL PANEL (PANELİM) HANDLERS =================
  // Strictly enforces author ownership & NEVER allows self-approval to 'approved'
  const handleUserUpdateOwnProposal = async (
    updated: Proposal
  ): Promise<{ ok: boolean; error?: string }> => {
    const existing = proposals.find((p) => p.id === updated.id);
    if (!existing || !citizen.uid || existing.authorUid !== citizen.uid) {
      return { ok: false, error: 'Yalnızca kendi taslaklarınızı düzenleyebilirsiniz.' };
    }
    if (existing.status !== 'draft' && existing.status !== 'rejected') {
      return { ok: false, error: 'Yalnızca taslak veya reddedilen gönderiler düzenlenebilir.' };
    }
    const safeUpdated: Proposal = {
      ...updated,
      authorUid: existing.authorUid,
      status: existing.status === 'rejected' ? 'draft' : existing.status,
      itemsCount:
        updated.kind === 'poll'
          ? updated.pollOptions?.length || 0
          : items.filter((i) => i.proposalId === updated.id).length,
    };
    const nextProposals = proposals.map((p) => (p.id === safeUpdated.id ? safeUpdated : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);
    const res = await syncProposalToFirestore(safeUpdated);
    if (res.ok) {
      showToast('Taslağınız güncellendi.');
    } else {
      showToast(res.error || 'Taslak yerel olarak güncellendi ancak sisteme yazılamadı.');
    }
    return res;
  };

  const handleUserSubmitProposalForApproval = async (
    proposalId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target || !citizen.uid || target.authorUid !== citizen.uid) {
      return { ok: false, error: 'Yalnızca kendi gönderilerinizi onaya iletebilirsiniz.' };
    }
    if (target.status !== 'draft' && target.status !== 'rejected') {
      return { ok: false, error: 'Bu gönderi zaten onay sürecinde veya yayında.' };
    }

    if (target.kind === 'poll') {
      if (!target.pollOptions || target.pollOptions.length < 2) {
        showToast('Anketi onaya göndermeden önce en az 2 şık bulunmalıdır.');
        return { ok: false, error: 'En az 2 şık gereklidir.' };
      }
    } else {
      const childItems = items.filter((i) => i.proposalId === proposalId);
      if (childItems.length === 0) {
        showToast('Öneriyi onaya göndermeden önce en az 1 madde eklemelisiniz.');
        return { ok: false, error: 'En az 1 madde gereklidir.' };
      }
    }

    const submittedProposal: Proposal = {
      ...target,
      status: 'pending',
      rejectionReason: undefined,
      rejectedAt: undefined,
    };
    const nextProposals = proposals.map((p) => (p.id === proposalId ? submittedProposal : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const touchedItems: ProposalItem[] = [];
    if (target.kind !== 'poll') {
      const nextItems = items.map((it) => {
        if (it.proposalId === proposalId && (it.status === 'draft' || it.status === 'rejected')) {
          const updatedIt: ProposalItem = {
            ...it,
            status: 'pending',
            rejectionReason: undefined,
            rejectedAt: undefined,
          };
          touchedItems.push(updatedIt);
          return updatedIt;
        }
        return it;
      });
      setItems(nextItems);
      saveItems(nextItems);
    }

    const res = await syncProposalToFirestore(submittedProposal);
    touchedItems.forEach((it) => {
      void syncItemToFirestore(it);
    });

    addSecurityLog(
      'Gönderi Onaya Sunuldu',
      `${citizen.fullName} "${target.title}" taslağını yönetici onay kuyruğuna gönderdi.`
    );
    showToast(
      res.ok
        ? 'Gönderiniz yönetici onay kuyruğuna iletildi. Onaylandıktan sonra yayına alınacaktır.'
        : res.error || 'Gönderi onaya iletildi.'
    );
    return res;
  };

  const handleUserWithdrawProposalToDraft = async (
    proposalId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target || !citizen.uid || target.authorUid !== citizen.uid || target.status !== 'pending') {
      return { ok: false, error: 'Yalnızca onay bekleyen kendi gönderilerinizi geri çekebilirsiniz.' };
    }
    const draftProposal: Proposal = { ...target, status: 'draft' };
    const nextProposals = proposals.map((p) => (p.id === proposalId ? draftProposal : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const touchedItems: ProposalItem[] = [];
    if (target.kind !== 'poll') {
      const nextItems = items.map((it) => {
        if (it.proposalId === proposalId && it.status === 'pending') {
          const updatedIt: ProposalItem = { ...it, status: 'draft' };
          touchedItems.push(updatedIt);
          return updatedIt;
        }
        return it;
      });
      setItems(nextItems);
      saveItems(nextItems);
    }

    const res = await syncProposalToFirestore(draftProposal);
    touchedItems.forEach((it) => {
      void syncItemToFirestore(it);
    });
    showToast('Gönderiniz taslak durumuna geri çekildi; düzenleyip tekrar onaya gönderebilirsiniz.');
    return res;
  };

  const handleUserDeleteOwnProposal = async (
    proposalId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target || !citizen.uid || target.authorUid !== citizen.uid) {
      return { ok: false, error: 'Yalnızca kendi taslaklarınızı silebilirsiniz.' };
    }
    if (target.status !== 'draft' && target.status !== 'rejected') {
      return { ok: false, error: 'Yayındaki veya onay bekleyen gönderiler doğrudan silinemez.' };
    }
    const childItemIds = items.filter((i) => i.proposalId === proposalId).map((i) => i.id);
    const nextProposals = proposals.filter((p) => p.id !== proposalId);
    const nextItems = items.filter((i) => i.proposalId !== proposalId);
    setProposals(nextProposals);
    saveProposals(nextProposals);
    setItems(nextItems);
    saveItems(nextItems);
    const res = await deleteProposalFromFirestore(proposalId, childItemIds, []);
    setUnsyncedProposalIds((prev) => prev.filter((id) => id !== proposalId));
    showToast(res.ok ? 'Taslağınız silindi.' : res.error || 'Taslak kaldırıldı.');
    return res;
  };

  // Author requests archiving (deactivating) their own live proposal or poll (Admin approval required!)
  const handleUserRequestArchiveProposal = async (
    proposalId: string,
    reason: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === proposalId);
    const effectiveUid = auth.currentUser?.uid || citizen.uid;
    if (!target || !effectiveUid || target.authorUid !== effectiveUid) {
      return { ok: false, error: 'Yalnızca kendi gönderileriniz için arşiv talebi oluşturabilirsiniz.' };
    }
    if (target.status !== 'approved') {
      return { ok: false, error: 'Yalnızca yayındaki gönderiler için arşive alma talebi oluşturulabilir.' };
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      return { ok: false, error: 'Lütfen en az 5 karakterlik bir gerekçe yazın.' };
    }
    const requestedAt = new Date().toISOString();
    const updatedProposal: Proposal = {
      ...target,
      archiveRequested: true,
      archiveRequestReason: cleanReason,
      archiveRequestedAt: requestedAt,
    };
    const nextProposals = proposals.map((p) => (p.id === proposalId ? updatedProposal : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const res = await syncProposalArchiveRequestToFirestore(proposalId, {
      archiveRequested: true,
      archiveRequestReason: cleanReason,
      archiveRequestedAt: requestedAt,
    });
    addSecurityLog(
      'Arşive Alma Talebi Gönderildi',
      `${citizen.fullName} "${target.title}" için arşive (pasife) alma talebi oluşturdu.`
    );
    showToast(
      res.ok
        ? 'Arşive alma talebiniz yönetici onay kuyruğuna iletildi. Yönetici onayladığında pasif duruma alınacaktır.'
        : res.error || 'Arşiv talebi sisteme yazılamadı.'
    );
    return res;
  };

  const handleUserCancelArchiveRequest = async (
    proposalId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === proposalId);
    const effectiveUid = auth.currentUser?.uid || citizen.uid;
    if (!target || !effectiveUid || target.authorUid !== effectiveUid || target.status !== 'approved') {
      return { ok: false, error: 'Yalnızca kendi arşiv talebinizi iptal edebilirsiniz.' };
    }
    const updatedProposal: Proposal = {
      ...target,
      archiveRequested: false,
      archiveRequestReason: undefined,
      archiveRequestedAt: undefined,
    };
    const nextProposals = proposals.map((p) => (p.id === proposalId ? updatedProposal : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const res = await syncProposalArchiveRequestToFirestore(proposalId, {
      archiveRequested: false,
      archiveRequestReason: '',
      archiveRequestedAt: '',
    });
    showToast(res.ok ? 'Arşive alma talebiniz iptal edildi.' : res.error || 'Talep iptal edilemedi.');
    return res;
  };

  const handleRetrySyncProposal = async (
    proposalId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = proposals.find((p) => p.id === proposalId);
    if (!target) return { ok: false, error: 'Taslak bulunamadı.' };
    const propRes = await syncProposalToFirestore(target);
    const childItems = items.filter((i) => i.proposalId === proposalId);
    const itemResults = await Promise.all(childItems.map((it) => syncItemToFirestore(it)));
    const allOk = propRes.ok && itemResults.every((r) => r.ok);
    if (allOk) {
      setUnsyncedProposalIds((prev) => prev.filter((id) => id !== proposalId));
      showToast('Taslağınız başarıyla veritabanına kaydedildi.');
      return { ok: true };
    }
    const err = propRes.error || itemResults.find((r) => !r.ok)?.error;
    showToast(err || 'Veritabanına kaydedilemedi; güvenlik kurallarının güncel olduğundan emin olun.');
    return { ok: false, error: err };
  };

  const handleUserAddOwnDraftItem = async (data: {
    proposalId: string;
    itemNumber: number;
    title: string;
    content: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const parent = proposals.find((p) => p.id === data.proposalId);
    if (!parent || !citizen.uid || parent.authorUid !== citizen.uid) {
      return { ok: false, error: 'Yalnızca kendi taslak önerinize madde ekleyebilirsiniz.' };
    }
    const emptyVotes = { accept: 0, reject: 0, abstain: 0 };
    const newItem: ProposalItem = {
      id: 'item-' + Date.now(),
      proposalId: data.proposalId,
      itemNumber: data.itemNumber,
      title: data.title,
      content: data.content,
      status: 'draft',
      createdAt: new Date().toISOString().slice(0, 10),
      submittedBy: citizen.fullName,
      submitterUid: citizen.uid,
      isVerifiedSubmitter: citizen.tier === 4,
      votes: emptyVotes,
      votesByTier: distributeInitialVotesByTier(emptyVotes),
      commentsCount: 0,
      alternativesCount: 0,
    };
    const nextItems = [...items, newItem];
    setItems(nextItems);
    saveItems(nextItems);

    const updatedParent: Proposal = {
      ...parent,
      itemsCount: nextItems.filter((i) => i.proposalId === data.proposalId).length,
    };
    const nextProposals = proposals.map((p) => (p.id === data.proposalId ? updatedParent : p));
    setProposals(nextProposals);
    saveProposals(nextProposals);

    const res = await syncItemToFirestore(newItem);
    void syncProposalToFirestore(updatedParent);
    showToast(res.ok ? `Madde ${newItem.itemNumber} taslağa eklendi.` : res.error || 'Madde eklendi.');
    return res;
  };

  const handleUserUpdateOwnItem = async (
    updatedItem: ProposalItem
  ): Promise<{ ok: boolean; error?: string }> => {
    const existing = items.find((i) => i.id === updatedItem.id);
    if (!existing || !citizen.uid || existing.submitterUid !== citizen.uid) {
      return { ok: false, error: 'Yalnızca kendi taslak maddelerinizi düzenleyebilirsiniz.' };
    }
    const safeItem: ProposalItem = {
      ...updatedItem,
      submitterUid: existing.submitterUid,
      proposalId: existing.proposalId,
      status: existing.status === 'rejected' ? 'draft' : existing.status,
    };
    const nextItems = items.map((i) => (i.id === safeItem.id ? safeItem : i));
    setItems(nextItems);
    saveItems(nextItems);
    const res = await syncItemToFirestore(safeItem);
    showToast(res.ok ? `Madde ${safeItem.itemNumber} güncellendi.` : res.error || 'Madde güncellendi.');
    return res;
  };

  const handleUserDeleteOwnItem = async (
    itemId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = items.find((i) => i.id === itemId);
    if (!target || !citizen.uid || target.submitterUid !== citizen.uid) {
      return { ok: false, error: 'Yalnızca kendi taslak maddelerinizi silebilirsiniz.' };
    }
    if (target.status !== 'draft' && target.status !== 'rejected') {
      return { ok: false, error: 'Yayındaki veya onay bekleyen maddeler silinemez.' };
    }
    const nextItems = items.filter((i) => i.id !== itemId);
    setItems(nextItems);
    saveItems(nextItems);
    const parent = proposals.find((p) => p.id === target.proposalId);
    if (parent) {
      const updatedParent: Proposal = {
        ...parent,
        itemsCount: nextItems.filter((i) => i.proposalId === parent.id).length,
      };
      const nextProposals = proposals.map((p) => (p.id === parent.id ? updatedParent : p));
      setProposals(nextProposals);
      saveProposals(nextProposals);
      void syncProposalToFirestore(updatedParent);
    }
    const res = await deleteItemFromFirestore(itemId, []);
    showToast(res.ok ? 'Taslak madde silindi.' : res.error || 'Madde silindi.');
    return res;
  };

  const handleRejectProposal = async (
    id: string,
    reason: string
  ): Promise<RejectionEmailResult> => {
    const target = proposals.find((p) => p.id === id);
    const cleanReason =
      reason.trim() || 'Topluluk yayın ve moderasyon ilkelerine uygun bulunmadı.';
    if (!target) {
      return {
        ok: false,
        contentType: 'proposal',
        contentTitle: '',
        authorName: '',
        reason: cleanReason,
        emailVerified: false,
        queuedToMailCollection: false,
        error: 'İçerik bulunamadı.',
      };
    }
    await handleUpdateProposal({
      ...target,
      status: 'rejected',
      rejectionReason: cleanReason,
      rejectedAt: new Date().toISOString(),
    });
    const emailRes = await notifyAuthorOnRejection({
      authorUid: target.authorUid,
      authorName: target.authorName,
      contentType: target.kind === 'poll' ? 'poll' : 'proposal',
      contentId: target.id,
      contentTitle: target.title,
      reason: cleanReason,
    });
    showToast(
      emailRes.emailVerified
        ? `İçerik reddedildi; gerekçe ${emailRes.email} adresine bildirim kuyruğuna eklendi.`
        : 'İçerik reddedildi ve gerekçe kaydedildi.'
    );
    return emailRes;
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
    await handleUpdateItem({
      ...target,
      status: 'approved',
      rejectionReason: undefined,
      rejectedAt: undefined,
    });
  };

  const handleRejectItem = async (
    id: string,
    reason: string
  ): Promise<RejectionEmailResult> => {
    const target = items.find((i) => i.id === id);
    const cleanReason =
      reason.trim() || 'Topluluk yayın ve moderasyon ilkelerine uygun bulunmadı.';
    if (!target) {
      return {
        ok: false,
        contentType: 'item',
        contentTitle: '',
        authorName: '',
        reason: cleanReason,
        emailVerified: false,
        queuedToMailCollection: false,
        error: 'Madde bulunamadı.',
      };
    }
    await handleUpdateItem({
      ...target,
      status: 'rejected',
      rejectionReason: cleanReason,
      rejectedAt: new Date().toISOString(),
    });
    const emailRes = await notifyAuthorOnRejection({
      authorUid: target.submitterUid,
      authorName: target.submittedBy,
      contentType: 'item',
      contentId: target.id,
      contentTitle: `Madde ${target.itemNumber}: ${target.title}`,
      reason: cleanReason,
    });
    showToast(
      emailRes.emailVerified
        ? `Madde reddedildi; gerekçe ${emailRes.email} adresine bildirim kuyruğuna eklendi.`
        : 'Madde reddedildi ve gerekçe kaydedildi.'
    );
    return emailRes;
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
    await handleUpdateComment({
      ...target,
      status: 'approved',
      rejectionReason: undefined,
      rejectedAt: undefined,
    });
  };

  const handleRejectComment = async (
    id: string,
    reason: string
  ): Promise<RejectionEmailResult> => {
    const target = comments.find((c) => c.id === id);
    const cleanReason =
      reason.trim() || 'Topluluk yayın ve moderasyon ilkelerine uygun bulunmadı.';
    if (!target) {
      return {
        ok: false,
        contentType: 'comment',
        contentTitle: '',
        authorName: '',
        reason: cleanReason,
        emailVerified: false,
        queuedToMailCollection: false,
        error: 'Katkı bulunamadı.',
      };
    }
    await handleUpdateComment({
      ...target,
      status: 'rejected',
      rejectionReason: cleanReason,
      rejectedAt: new Date().toISOString(),
    });
    const emailRes = await notifyAuthorOnRejection({
      authorUid: target.authorUid,
      authorName: target.authorName,
      contentType: target.type === 'alternative' ? 'alternative' : 'comment',
      contentId: target.id,
      contentTitle: `${target.proposalTitle} · Madde ${target.itemNumber}`,
      reason: cleanReason,
    });
    showToast(
      emailRes.emailVerified
        ? `Katkı reddedildi; gerekçe ${emailRes.email} adresine bildirim kuyruğuna eklendi.`
        : 'Katkı reddedildi ve gerekçe kaydedildi.'
    );
    return emailRes;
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
        onOpenCreateProposal={() => openCreateContentModal()}
        onSignOut={handleSignOut}
        pendingCount={pendingCount}
        userDraftCount={userDraftCount}
        isAdminView={isAdminView && citizen.isAdmin === true}
        isUserPanelView={isUserPanelView && Boolean(citizen.uid || citizen.tier >= 2)}
        isDetailView={Boolean(currentSelectedProposal)}
        onToggleAdminView={() => {
          if (citizen.isAdmin !== true) {
            setIsAdminView(false);
            showToast('Yönetim paneline erişim yetkiniz bulunmuyor.');
            return;
          }
          setIsUserPanelView(false);
          setSelectedProposalId(null);
          setIsAdminView((prev) => !prev);
        }}
        onToggleUserPanel={() => {
          if (!citizen.uid && citizen.tier < 2) {
            openVerificationModal({ step: 2, authMode: 'login' });
            showToast('Panelim ekranına erişmek için üye girişi yapmanız gerekir.');
            return;
          }
          setIsAdminView(false);
          setSelectedProposalId(null);
          setIsUserPanelView((prev) => !prev);
        }}
        onGoHome={() => {
          setSelectedProposalId(null);
          setIsAdminView(false);
          setIsUserPanelView(false);
        }}
      />

      {/* Main Content (with bottom clearance for fixed mobile app navigation bar) */}
      <main className="flex-1 pb-24 md:pb-0">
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
            onApproveArchiveRequest={handleApproveArchiveRequest}
            onDismissArchiveRequest={handleDismissArchiveRequest}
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
            onOpenCreateProposal={() => openCreateContentModal()}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            onSelectProposal={(propId) => setSelectedProposalId(propId)}
            onClose={() => setIsAdminView(false)}
          />
        ) : isUserPanelView && Boolean(citizen.uid || citizen.tier >= 2) ? (
          <UserPanel
            citizen={citizen}
            proposals={proposals}
            items={items}
            comments={comments}
            appSettings={appSettings}
            unsyncedProposalIds={unsyncedProposalIds}
            onBackHome={() => setIsUserPanelView(false)}
            onOpenAdminPanel={
              citizen.isAdmin === true
                ? () => {
                    setIsUserPanelView(false);
                    setIsAdminView(true);
                  }
                : undefined
            }
            onOpenCreateContent={(kind) => openCreateContentModal(kind)}
            onSelectProposal={(propId) => {
              setIsUserPanelView(false);
              setSelectedProposalId(propId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onUpdateOwnProposal={handleUserUpdateOwnProposal}
            onSubmitProposalForApproval={handleUserSubmitProposalForApproval}
            onWithdrawProposalToDraft={handleUserWithdrawProposalToDraft}
            onRequestArchiveProposal={handleUserRequestArchiveProposal}
            onCancelArchiveRequest={handleUserCancelArchiveRequest}
            onRetrySyncProposal={handleRetrySyncProposal}
            onDeleteOwnProposal={handleUserDeleteOwnProposal}
            onAddOwnDraftItem={handleUserAddOwnDraftItem}
            onUpdateOwnItem={handleUserUpdateOwnItem}
            onDeleteOwnItem={handleUserDeleteOwnItem}
          />
        ) : currentSelectedProposal ? (
          currentSelectedProposal.kind === 'poll' ? (
            <PollDetail
              poll={currentSelectedProposal}
              citizen={citizen}
              userVote={userVotesMap[`poll_${currentSelectedProposal.id}`]}
              onBack={() => setSelectedProposalId(null)}
              onVotePoll={handleVotePoll}
              onOpenVerification={() => setIsVerificationOpen(true)}
            />
          ) : (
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
              onOpenVerification={(targetStep) =>
                openVerificationModal(targetStep ? { step: targetStep } : undefined)
              }
              onOpenAddItem={(propId) => {
                setAddItemProposalId(propId);
                setIsAddItemOpen(true);
              }}
            />
          )
        ) : (
          <>
            {/* ============ HERO SAHNESİ (Web'de %100 Tam Genişlik Üst Menüye Bitişik, Mobilde Kart) ============ */}
            <section className="relative overflow-hidden pt-3.5 pb-1 md:pt-0 md:pb-0">
              <div className="relative px-4 sm:px-7 md:px-0">
                <div className="relative overflow-hidden rounded-2xl border border-[#22382B] dark:border-[#2C4737] bg-[#141614] shadow-[0_10px_28px_-14px_rgba(13,74,47,0.48)] md:rounded-none md:border-x-0 md:border-t-0 md:border-b md:border-[#22382B] md:shadow-none">
                  {/* Brand black & Karar Yeşili ambient wash (consistent in both Light and Dark themes) */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    aria-hidden="true"
                    style={{
                      background:
                        'radial-gradient(110% 95% at 92% 0%, rgba(22, 107, 69, 0.48) 0%, rgba(13, 74, 47, 0.22) 45%, rgba(20, 22, 20, 0) 76%), linear-gradient(155deg, #101A14 0%, #141614 60%, #0E1712 100%)',
                    }}
                  />
                  {/* Subtle dark architectural gridlines on desktop */}
                  <div
                    className="hidden md:block absolute inset-0 pointer-events-none opacity-25"
                    aria-hidden="true"
                    style={{
                      backgroundImage:
                        'linear-gradient(rgba(143, 221, 180, 0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(143, 221, 180, 0.14) 1px, transparent 1px)',
                      backgroundSize: '44px 44px',
                      WebkitMaskImage:
                        'radial-gradient(82% 72% at 82% 10%, #000, transparent 74%)',
                      maskImage:
                        'radial-gradient(82% 72% at 82% 10%, #000, transparent 74%)',
                    }}
                  />

                  <div className="relative p-4 pb-3.5 space-y-2.5 md:max-w-6xl md:mx-auto md:px-7 md:pt-12 md:pb-10 md:space-y-5">
                    <h1 className="font-heading font-bold text-[21px] sm:text-3xl md:text-5xl text-[#F7F7F4] leading-[1.16] md:leading-[1.09] max-w-3xl [text-wrap:balance]">
                      Toplumsal kararları{' '}
                      <span className="relative inline-block whitespace-nowrap text-[#5CC08D]">
                        madde madde
                        <svg
                          viewBox="0 0 200 12"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          className="absolute -left-[2%] -right-[2%] -bottom-[0.12em] w-[104%] h-[0.22em] text-[#5CC08D]"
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

                    <p className="text-[13px] md:text-[17px] text-[#C8D2CB] leading-relaxed max-w-2xl">
                      {appSettings.heroDescription}
                    </p>

                    {/* Desktop CTAs: Direct Step-2 creation shortcuts for Poll & Proposal */}
                    <div className="hidden md:flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => openCreateContentModal('poll')}
                        className="px-5 h-10 rounded-xl text-sm font-semibold bg-[#166B45] hover:bg-[#1B7F52] text-[#F7F7F4] border border-[#5CC08D]/35 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <BarChart3 className="w-4 h-4 shrink-0" />
                        <span>Anket Ekle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateContentModal('proposal')}
                        className="px-5 h-10 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15 text-[#F7F7F4] border border-white/15 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <FolderOpen className="w-4 h-4 text-[#8FDDB4] shrink-0" />
                        <span>Öneri Ekle</span>
                      </button>
                    </div>
                  </div>

                  {/* Unified bottom strip: full-bleed on desktop with max-w-6xl aligned content */}
                  <div className="relative border-t border-white/10 bg-[#166B45]/25">
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 md:max-w-6xl md:mx-auto md:px-7 md:py-3.5">
                      <span className="text-[11px] md:text-xs font-bold uppercase tracking-wider text-[#8FDDB4] truncate">
                        {appSettings.platformSubtitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => openVerificationModal()}
                        className="inline-flex items-center gap-1.5 text-[11px] md:text-xs font-bold px-2.5 md:px-3 py-1 md:py-1.5 rounded-lg border border-[#5CC08D]/40 bg-[#166B45] hover:bg-[#1B7F52] text-[#F7F7F4] tabular-nums cursor-pointer shrink-0 active:scale-[0.98] transition-all"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[#8FDDB4] shrink-0" />
                        <span>Seviye {citizen.tier}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ============ ARŞİV KONSOLU, VİTRİN VE KLASÖR LİSTESİ ============ */}
            <section id="klasorler" className="py-3 md:py-7">
              <div className="max-w-6xl mx-auto px-4 sm:px-7 space-y-4 md:space-y-6">
                {/* Single-Row Compact Filter, Category Dropdown (before Search) & Sort Console */}
                <div className="memleket-card p-2.5 sm:p-3.5">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    {/* Category Dropdown right before Search Input on same line */}
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        aria-label="Kategoriye göre filtrele"
                        className="w-[126px] sm:w-[170px] shrink-0 h-10 px-2.5 sm:px-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)] cursor-pointer truncate"
                      >
                        <option value="all">
                          Tümü ({proposals.filter((p) => p.status === 'approved' || isAdminView).length})
                        </option>
                        {categories.map((cat) => {
                          const count = proposals.filter(
                            (p) => p.category === cat && (p.status === 'approved' || isAdminView)
                          ).length;
                          return (
                            <option key={cat} value={cat}>
                              {cat} ({count})
                            </option>
                          );
                        })}
                      </select>

                      <div className="relative flex-1 min-w-0">
                        <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          ref={searchInputRef}
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Dosya veya konu ara…"
                          aria-label="Dosyalarda ara"
                          className="w-full h-10 pl-9 pr-3 sm:pr-9 text-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)] transition-colors"
                        />
                        <kbd className="hidden md:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded px-1.5 py-0.5 pointer-events-none">
                          /
                        </kbd>
                      </div>
                    </div>

                    {/* Sort Dropdown */}
                    <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                      <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] sm:bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-muted)] shrink-0">
                        <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                      <select
                        value={sortOption}
                        onChange={(e) => setSortOption(e.target.value as ProposalSortOption)}
                        aria-label="Dosyaları sırala"
                        className="flex-1 sm:flex-initial min-w-0 h-9 sm:h-10 px-3 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-medium text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-secondary-solid)] cursor-pointer"
                      >
                        <option value="popular">En Çok Tartışılan</option>
                        <option value="votes_high">En Çok Oy Alan</option>
                        <option value="approval_high">Kabul Oranına Göre</option>
                        <option value="newest">En Yeni Eklenen</option>
                        <option value="items_high">Madde Sayısına Göre</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Featured Spotlight (Proposal OR Poll, admin-selectable via Yönetim -> Öneri ve Anketler) */}
                {featuredProposal &&
                  !searchQuery.trim() &&
                  selectedCategory === 'all' &&
                  contentKindFilter === 'all' && (() => {
                    const isFeaturedPoll = featuredProposal.kind === 'poll';
                    const featuredOptions = featuredProposal.pollOptions || [];
                    const sortedPollOptions = [...featuredOptions].sort((a, b) => b.votes - a.votes);
                    const previewOptions = sortedPollOptions.slice(0, 4);
                    const otherPollOptions = sortedPollOptions.slice(4);
                    const otherPollVotes = otherPollOptions.reduce((sum, o) => sum + o.votes, 0);
                    const pollTotalVotes =
                      featuredProposal.totalVotes > 0
                        ? featuredProposal.totalVotes
                        : sortedPollOptions.reduce((sum, o) => sum + o.votes, 0);

                    const formatPollPct = (votesCount: number) => {
                      if (pollTotalVotes <= 0 || votesCount <= 0) return '%0';
                      const raw = (votesCount / pollTotalVotes) * 100;
                      if (raw >= 10 || Math.abs(raw - Math.round(raw)) < 0.05) {
                        return `%${Math.round(raw)}`;
                      }
                      return `%${raw.toFixed(1)}`;
                    };

                    const donutSegments = [
                      ...previewOptions.map((opt) => ({
                        id: opt.id,
                        label: opt.shortName || opt.label,
                        color: opt.color || '#166B45',
                        votes: opt.votes,
                        pct: pollTotalVotes > 0 ? (opt.votes / pollTotalVotes) * 100 : 0,
                        isOther: false,
                      })),
                      ...(otherPollOptions.length > 0
                        ? [
                            {
                              id: '__other__',
                              label: 'Diğer',
                              color: '#94A3B8',
                              votes: otherPollVotes,
                              pct: pollTotalVotes > 0 ? (otherPollVotes / pollTotalVotes) * 100 : 0,
                              isOther: true,
                            },
                          ]
                        : []),
                    ];

                    const pollDonutRadius = 46;
                    const pollDonutCircumference = 2 * Math.PI * pollDonutRadius;
                    const activeDonutSlices = donutSegments.filter((seg) => seg.votes > 0);
                    let cumulativeArc = 0;
                    const leadingSegment = previewOptions[0];

                    return (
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
                        <div
                          className={`relative p-4 sm:p-8 grid grid-cols-1 gap-4 sm:gap-7 items-center ${
                            isFeaturedPoll ? 'lg:grid-cols-[1fr_320px]' : 'lg:grid-cols-[1fr_200px]'
                          }`}
                        >
                          <div className="space-y-3 sm:space-y-3.5 min-w-0">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start sm:items-center gap-3 min-w-0">
                                {isFeaturedPoll ? (
                                  <div
                                    className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 shadow-xs"
                                    style={{
                                      backgroundColor: 'var(--color-accent-secondary)',
                                      borderColor: 'var(--color-accent-secondary-border)',
                                      color: 'var(--color-accent-secondary-text)',
                                    }}
                                  >
                                    <BarChart3 className="w-6 h-6" />
                                  </div>
                                ) : (
                                  <FolderIcon itemsCount={featuredProposal.itemsCount} />
                                )}
                                <div className="min-w-0">
                                  <div
                                    className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-widest truncate"
                                    style={{ color: 'var(--color-accent-secondary-text)' }}
                                  >
                                    {isFeaturedPoll ? 'Öne Çıkan Anket' : 'Öne Çıkan Dosya'} ·{' '}
                                    {featuredProposal.category}
                                  </div>
                                  <h2 className="font-heading font-bold text-base sm:text-2xl text-[var(--color-text-primary)] leading-snug mt-0.5">
                                    {featuredProposal.title}
                                  </h2>
                                </div>
                              </div>

                              {/* Compact Inline Metric Badge on Mobile (< lg) */}
                              <div className="lg:hidden shrink-0 flex flex-col items-center justify-center w-14 h-14 rounded-2xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)] tabular-nums">
                                <span
                                  className="font-heading text-base font-bold leading-none"
                                  style={{ color: 'var(--color-accent-secondary-text)' }}
                                >
                                  {isFeaturedPoll
                                    ? pollTotalVotes > 0
                                      ? formatPollPct(leadingSegment?.votes || 0)
                                      : featuredOptions.length
                                    : `%${featuredProposal.approvalRate}`}
                                </span>
                                <span
                                  className="text-[9px] font-bold uppercase tracking-wider mt-0.5 opacity-80 truncate max-w-[48px]"
                                  style={{ color: 'var(--color-accent-secondary-text)' }}
                                >
                                  {isFeaturedPoll
                                    ? pollTotalVotes > 0
                                      ? leadingSegment?.shortName || 'Lider'
                                      : 'Şık'
                                    : 'Kabul'}
                                </span>
                              </div>
                            </div>

                            <p className="text-[13px] sm:text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-2xl line-clamp-2 sm:line-clamp-none">
                              {featuredProposal.summary}
                            </p>

                            {isFeaturedPoll && previewOptions.length > 0 && (
                              <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                  {previewOptions.map((opt) => (
                                    <div
                                      key={opt.id}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] font-semibold text-[var(--color-text-primary)]"
                                    >
                                      <PartyLogo
                                        logoId={opt.logoId}
                                        logoUrl={opt.logoUrl}
                                        shortName={opt.shortName}
                                        label={opt.label}
                                        color={opt.color || '#166B45'}
                                        size={20}
                                      />
                                      <span className="truncate max-w-[115px]">
                                        {opt.shortName || opt.label}
                                      </span>
                                      {pollTotalVotes > 0 && (
                                        <span className="text-[10.5px] font-bold text-[var(--color-accent-secondary-text)] tabular-nums">
                                          {formatPollPct(opt.votes)}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                  {otherPollOptions.length > 0 && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/70 text-[11px] font-semibold text-[var(--color-text-muted)]">
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: '#94A3B8' }}
                                      />
                                      <span>
                                        Diğer ({otherPollOptions.length})
                                        {pollTotalVotes > 0 ? ` · ${formatPollPct(otherPollVotes)}` : ''}
                                      </span>
                                    </span>
                                  )}
                                </div>

                                {/* Mobile Stacked Distribution Bar (< lg) */}
                                {pollTotalVotes > 0 && (
                                  <div className="lg:hidden w-full h-2 rounded-full overflow-hidden flex bg-[var(--color-surface-subtle)] border border-[var(--color-border)]/50">
                                    {activeDonutSlices.map((seg) => (
                                      <div
                                        key={seg.id}
                                        style={{
                                          width: `${Math.max(2, seg.pct)}%`,
                                          backgroundColor: seg.color,
                                        }}
                                        title={`${seg.label}: ${formatPollPct(seg.votes)}`}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {!isFeaturedPoll && featuredSampleItem && (
                              <blockquote
                                className="hidden sm:block px-4 py-3 rounded-r-xl bg-[var(--color-surface-subtle)] border-l-[3px] font-serif-official text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-2xl"
                                style={{ borderLeftColor: 'var(--color-accent-secondary-solid)' }}
                              >
                                Madde {featuredSampleItem.itemNumber}: “{featuredSampleItem.content}”
                              </blockquote>
                            )}

                            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
                              <button
                                type="button"
                                onClick={() => setSelectedProposalId(featuredProposal.id)}
                                className="memleket-btn-decision w-full sm:w-auto justify-center px-4 h-10 sm:h-9 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>
                                  {isFeaturedPoll
                                    ? 'Ankete Katıl ve Oy Ver'
                                    : 'Klasörü İncele ve Oyla'}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[11.5px] sm:text-xs text-[var(--color-text-muted)] tabular-nums">
                                {isFeaturedPoll
                                  ? `${featuredOptions.length} seçenek · ${pollTotalVotes.toLocaleString('tr-TR')} oy`
                                  : `${featuredProposal.itemsCount} madde · ${featuredProposal.totalVotes.toLocaleString('tr-TR')} oy`}
                                {(!isFeaturedPoll || pollTotalVotes > 0) && (
                                  <>
                                    {' · '}
                                    <strong style={{ color: 'var(--color-accent-secondary-text)' }}>
                                      %{proposalTrustMap[featuredProposal.id] || 75} doğrulanmış
                                    </strong>
                                  </>
                                )}
                              </span>
                            </div>
                          </div>

                          {/* Right Visual Gauge: Multi-Segment Poll Donut (Top 4 + Diğer) OR Proposal Approval Ring */}
                          {isFeaturedPoll ? (
                            <div className="hidden lg:flex items-center gap-5 lg:border-l lg:border-[var(--color-border)] lg:pl-6">
                              {/* Multi-Segment SVG Donut */}
                              <div className="relative w-[132px] h-[132px] shrink-0">
                                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                                  <circle
                                    cx="60"
                                    cy="60"
                                    r={pollDonutRadius}
                                    fill="none"
                                    stroke="var(--color-surface-subtle)"
                                    strokeWidth="12"
                                  />
                                  {activeDonutSlices.length === 0 ? (
                                    <circle
                                      cx="60"
                                      cy="60"
                                      r={pollDonutRadius}
                                      fill="none"
                                      stroke="var(--color-accent-secondary-solid)"
                                      strokeWidth="12"
                                      strokeDasharray="6 6"
                                      opacity="0.35"
                                    />
                                  ) : activeDonutSlices.length === 1 ? (
                                    <circle
                                      cx="60"
                                      cy="60"
                                      r={pollDonutRadius}
                                      fill="none"
                                      stroke={activeDonutSlices[0].color}
                                      strokeWidth="12"
                                      className="transition-all duration-700"
                                    />
                                  ) : (
                                    activeDonutSlices.map((seg) => {
                                      const rawLen =
                                        (seg.votes / pollTotalVotes) * pollDonutCircumference;
                                      const visibleLen = Math.max(2.5, rawLen - 2.6);
                                      const dashOffset = -cumulativeArc;
                                      cumulativeArc += rawLen;
                                      return (
                                        <circle
                                          key={seg.id}
                                          cx="60"
                                          cy="60"
                                          r={pollDonutRadius}
                                          fill="none"
                                          stroke={seg.color}
                                          strokeWidth="12"
                                          strokeLinecap="butt"
                                          strokeDasharray={`${visibleLen} ${
                                            pollDonutCircumference - visibleLen
                                          }`}
                                          strokeDashoffset={dashOffset}
                                          className="transition-all duration-700"
                                        />
                                      );
                                    })
                                  )}
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                                  <span className="font-heading text-[22px] font-bold text-[var(--color-text-primary)] leading-none tabular-nums">
                                    {pollTotalVotes > 0
                                      ? formatPollPct(leadingSegment?.votes || 0)
                                      : featuredOptions.length}
                                  </span>
                                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] mt-1 truncate max-w-[78px]">
                                    {pollTotalVotes > 0
                                      ? leadingSegment?.shortName || 'Lider'
                                      : 'Aktif Parti'}
                                  </span>
                                </div>
                              </div>

                              {/* Compact Top 4 + Diğer Breakdown Legend */}
                              <div className="flex-1 min-w-0 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                                  İlk 4 ve Diğer
                                </div>
                                <div className="space-y-1.5">
                                  {donutSegments.map((seg) => (
                                    <div
                                      key={seg.id}
                                      className="flex items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: seg.color }}
                                        />
                                        <span
                                          className={`truncate ${
                                            seg.isOther
                                              ? 'text-[var(--color-text-muted)] font-medium'
                                              : 'text-[var(--color-text-primary)] font-semibold'
                                          }`}
                                        >
                                          {seg.label}
                                        </span>
                                      </div>
                                      <span
                                        className={`tabular-nums shrink-0 font-bold ${
                                          seg.votes > 0
                                            ? 'text-[var(--color-text-primary)]'
                                            : 'text-[var(--color-text-muted)]'
                                        }`}
                                      >
                                        {formatPollPct(seg.votes)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="hidden lg:flex flex-col items-center">
                              <div className="relative w-40 h-40">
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
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                                  <span className="font-heading text-3xl font-bold text-[var(--color-text-primary)] tabular-nums">
                                    %{featuredProposal.approvalRate}
                                  </span>
                                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                                    Ortalama Kabul
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                {/* Single-Column List Header with Öneri / Anket Quick Filter */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-baseline gap-2">
                      <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
                        Öneriler ve Anketler
                      </h2>
                      <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                        ({filteredAndSortedProposals.length})
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
                      {(
                        [
                          { id: 'all', label: 'Tümü' },
                          { id: 'proposal', label: 'Öneriler' },
                          { id: 'poll', label: 'Anketler' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setContentKindFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                            contentKindFilter === tab.id
                              ? 'bg-[var(--color-accent-secondary)] text-[var(--color-accent-secondary-text)]'
                              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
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

            {/* ============ EDİTORYAL CTA KUTUSU (Masaüstü) ============ */}
            <section className="hidden md:block py-14">
              <div className="max-w-6xl mx-auto px-7">
                <div
                  className="relative overflow-hidden rounded-3xl px-12 py-14 space-y-5"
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
                    <h2 className="font-heading font-bold text-4xl leading-tight">
                      Sıradaki kararı birlikte yazalım.
                    </h2>
                    <p className="text-base opacity-80 leading-relaxed">
                      Kademeli doğrulamanı tamamla; açık maddeleri oku, oyunu yüksek güven sınıfında ver, itirazın
                      varsa alternatif madde taslağını bırak.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsVerificationOpen(true)}
                        className="justify-center px-5 h-10 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-95"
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
                          className="justify-center px-5 h-10 rounded-xl text-sm font-semibold border border-current/35 hover:bg-white/10 transition-colors cursor-pointer"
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

      {/* ============ ZENGİN 4 SÜTUNLU ALT BİLGİ (Yalnızca Masaüstü md+) ============ */}
      <footer className="hidden md:block border-t border-[var(--color-border)] bg-[var(--color-surface)] mt-auto">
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
                    onClick={() => openCreateContentModal('proposal')}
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

      {/* Toast Feedback (raised above fixed mobile bottom navigation bar) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:max-w-lg bottom-[76px] md:bottom-6 z-50 px-4 py-3 md:py-2.5 rounded-2xl md:rounded-full shadow-xl flex items-center gap-2.5 text-xs sm:text-sm font-semibold"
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
        appSettings={appSettings}
        maxTier2PerDevice={appSettings.tier2MaxAccountsPerDevice}
        initialStep={verificationModalOptions.step}
        initialAuthMode={verificationModalOptions.authMode}
        onSaveProfile={handleSaveProfile}
        onSignOut={handleSignOut}
      />

      <CreateProposalModal
        isOpen={isCreateProposalOpen}
        onClose={() => {
          setIsCreateProposalOpen(false);
          setCreateModalInitialKind(null);
        }}
        citizen={citizen}
        categories={appSettings.categories}
        defaultTags={appSettings.defaultTags}
        minTierToPropose={appSettings.minTierToPropose}
        initialKind={createModalInitialKind}
        onOpenVerification={() =>
          openVerificationModal({
            step: appSettings.minTierToPropose,
            authMode: 'register',
          })
        }
        onSubmitContent={handleCreateContent}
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
          minTierToPropose={appSettings.minTierToPropose}
          onOpenVerification={() =>
            openVerificationModal({
              step: appSettings.minTierToPropose,
              authMode: 'register',
            })
          }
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
