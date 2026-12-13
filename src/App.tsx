/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {Cloud, Printer, User as UserIcon} from 'lucide-react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {AccountModal} from './components/AccountModal';
import {AuthPage} from './components/AuthPage';
import {BusinessCardBack} from './components/BusinessCardBack';
import {BusinessCardFront} from './components/BusinessCardFront';
import {CardLibraryView} from './components/CardLibraryView';
import {CloudSaveModal} from './components/CloudSaveModal';
import {CustomizerPanel} from './components/CustomizerPanel';
import {FeedbackSection} from './components/FeedbackSection';
import {InteractiveCardStage} from './components/InteractiveCardStage';
import {NfcWriteGuideModal} from './components/NfcWriteGuideModal';
import {PrintSheetView} from './components/PrintSheetView';
import {ProtectedRoute} from './components/ProtectedRoute';
import {UploadRedesignView} from './components/UploadRedesignView';
import {
  CARD_DIMENSIONS,
  CURATED_PALETTES,
  DEFAULT_CARD_DATA,
  STARTER_PRESETS,
} from './data/palettes';
import {auth} from './firebase';
import {
  clearUserLocalStorage,
  deleteCardFromFirestore,
  ensureUserProfile,
  fetchUserCards,
  refreshCurrentUser,
  saveCardToFirestore,
} from './services/firebaseService';
import type {
  BusinessCardData,
  CardDesignConfig,
  CardSide,
  ColorPalette,
  PrintSheetMode,
  StageViewMode,
  UploadedCardAnalysis,
  UserProfileData,
  WorkspaceTab,
} from './types/card';
import {downloadSvgAsHighResPng} from './utils/pngExport';
import {
  type AppRoute,
  isAuthRoute,
  isProtectedRoute,
  parseAppRoute,
  type ProtectedAppRoute,
  ROUTE_LABELS,
  ROUTE_TO_TAB,
  TAB_TO_ROUTE,
} from './utils/routing';
import {sanitizeFilename} from './utils/sanitization';
import {generateBackCardSvg, generateFrontCardSvg} from './utils/svgExport';
import {buildVCardPayload, downloadTextFile} from './utils/vcard';

const LIBRARY_STORAGE_PREFIX = 'card_atelier_library_v2_';

interface PersistedLibrary {
  cards: CardDesignConfig[];
  activeCardId: string;
}

function createCardId(): string {
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function serializeForCloudSync(card: CardDesignConfig): string {
  const {customLogoDataUrl: _ignoredLogo, ...cloudFields} = card;
  return JSON.stringify(cloudFields);
}

function getDefaultLibraryState(): PersistedLibrary {
  return {
    cards: [STARTER_PRESETS[0]],
    activeCardId: STARTER_PRESETS[0].id,
  };
}

function loadUserLibraryState(uid: string): PersistedLibrary {
  try {
    const raw = window.localStorage.getItem(`${LIBRARY_STORAGE_PREFIX}${uid}`);
    if (!raw) {
      return getDefaultLibraryState();
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLibrary>;
    if (Array.isArray(parsed.cards) && parsed.cards.length > 0) {
      const validActive = parsed.cards.some((c) => c.id === parsed.activeCardId)
        ? (parsed.activeCardId as string)
        : parsed.cards[0].id;
      return {
        cards: parsed.cards,
        activeCardId: validActive,
      };
    }
  } catch {
    // Fallback cleanly on invalid localStorage state
  }
  return getDefaultLibraryState();
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const initialLibrary = useMemo(() => getDefaultLibraryState(), []);

  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    parseAppRoute(window.location.pathname),
  );
  const [intendedRoute, setIntendedRoute] = useState<ProtectedAppRoute | null>(() => {
    const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/' || pathname === '/signin' || pathname === '/signup') {
      return null;
    }
    const parsed = parseAppRoute(pathname);
    return isProtectedRoute(parsed) ? parsed : null;
  });
  const [cards, setCards] = useState<CardDesignConfig[]>(initialLibrary.cards);
  const [activeCardId, setActiveCardId] = useState<string>(
    initialLibrary.activeCardId,
  );
  const [activeSide, setActiveSide] = useState<CardSide>('front');
  const [viewMode, setViewMode] = useState<StageViewMode>('flip');
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [printMode, setPrintMode] = useState<PrintSheetMode>('pair');
  const [showCropMarks, setShowCropMarks] = useState<boolean>(true);
  const [uploadedAnalysis, setUploadedAnalysis] =
    useState<UploadedCardAnalysis | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);

  // Firebase Auth & Cloud Sync State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isCloudSaveOpen, setIsCloudSaveOpen] = useState(false);
  const [isNfcGuideOpen, setIsNfcGuideOpen] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudBannerError, setCloudBannerError] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const skipNextAutoSyncRef = useRef<boolean>(false);
  const isDeletingAccountRef = useRef<boolean>(false);
  const lastSyncedSnapshotRef = useRef<Map<string, string>>(new Map());

  const handleBeforeAccountDelete = useCallback(() => {
    isDeletingAccountRef.current = true;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    lastSyncedSnapshotRef.current.clear();
    setCloudBannerError(null);
  }, []);

  const navigateTo = useCallback((route: AppRoute, replace = false) => {
    setCurrentRoute(route);
    if (window.location.pathname !== route) {
      if (replace) {
        window.history.replaceState(null, '', route);
      } else {
        window.history.pushState(null, '', route);
      }
    }
  }, []);

  const setWorkspaceTab = useCallback(
    (tab: WorkspaceTab) => {
      navigateTo(TAB_TO_ROUTE[tab]);
    },
    [navigateTo],
  );

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = parseAppRoute(window.location.pathname);
      if (!currentUser && isProtectedRoute(nextRoute)) {
        setIntendedRoute(nextRoute);
        navigateTo('/signin', true);
        return;
      }
      setCurrentRoute(nextRoute);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser, navigateTo]);

  // Route Protection Guard: redirect unauthenticated visitors to /signin
  // and restore any requested principal route once authenticated.
  useEffect(() => {
    if (!authReady) return;
    if (!currentUser && !isAuthRoute(currentRoute)) {
      if (isProtectedRoute(currentRoute) && window.location.pathname !== '/') {
        setIntendedRoute(currentRoute);
      }
      navigateTo('/signin', true);
    } else if (currentUser && isAuthRoute(currentRoute)) {
      const destination = intendedRoute ?? '/studio';
      setIntendedRoute(null);
      navigateTo(destination, true);
    }
  }, [authReady, currentUser, currentRoute, intendedRoute, navigateTo]);

  // Keep page title, robots directive, and canonical URL synchronized with active route for SEO
  useEffect(() => {
    const isPublicAuth = currentRoute === '/signin' || currentRoute === '/signup';
    if (currentRoute === '/signin') {
      document.title = 'Sign In · Card Atelier';
    } else if (currentRoute === '/signup') {
      document.title = 'Create Account · Card Atelier';
    } else if (isProtectedRoute(currentRoute)) {
      document.title = `${ROUTE_LABELS[currentRoute]} · Card Atelier`;
    }

    const robotsMeta = document.querySelector('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.setAttribute(
        'content',
        isPublicAuth ? 'index, follow' : 'noindex, nofollow',
      );
    }

    const canonicalUrl = `${window.location.origin}${currentRoute}`;
    let canonicalLink = document.querySelector(
      'link[rel="canonical"]',
    ) as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    const ogUrlMeta = document.querySelector('meta[property="og:url"]');
    if (ogUrlMeta) {
      ogUrlMeta.setAttribute('content', canonicalUrl);
    }
  }, [currentRoute]);

  const workspaceTab: WorkspaceTab = ROUTE_TO_TAB[currentRoute] ?? 'studio';

  const activeConfig = useMemo(
    () => cards.find((c) => c.id === activeCardId) ?? cards[0],
    [cards, activeCardId],
  );

  const activePalette = useMemo(() => {
    if (activeConfig.useCustomPalette && activeConfig.customPalette) {
      return activeConfig.customPalette;
    }
    return (
      CURATED_PALETTES.find((item) => item.id === activeConfig.paletteId) ??
      CURATED_PALETTES[0]
    );
  }, [activeConfig]);

  const activeDimension = useMemo(
    () =>
      CARD_DIMENSIONS.find((d) => d.id === activeConfig.dimensionId) ??
      CARD_DIMENSIONS[0],
    [activeConfig.dimensionId],
  );

  const syncCloudWorkspace = useCallback(async (user: User) => {
    if (!user.emailVerified || isDeletingAccountRef.current) return;
    const cached = loadUserLibraryState(user.uid);
    setIsSyncingCloud(true);
    setCloudBannerError(null);
    try {
      const [profile, cloudCards] = await Promise.all([
        ensureUserProfile(user),
        fetchUserCards(user.uid),
      ]);
      setUserProfile(profile);

      if (cloudCards.length > 0) {
        const cachedLogoMap = new Map<string, string>();
        cached.cards.forEach((cachedCard) => {
          if (cachedCard.customLogoDataUrl) {
            cachedLogoMap.set(cachedCard.id, cachedCard.customLogoDataUrl);
          }
        });
        const mergedCards = cloudCards.map((cloudCard) => {
          const localLogo = cachedLogoMap.get(cloudCard.id);
          return localLogo
            ? {...cloudCard, customLogoDataUrl: localLogo}
            : cloudCard;
        });

        lastSyncedSnapshotRef.current.clear();
        mergedCards.forEach((c) => {
          lastSyncedSnapshotRef.current.set(c.id, serializeForCloudSync(c));
        });
        skipNextAutoSyncRef.current = true;
        setCards(mergedCards);
        setActiveCardId(mergedCards[0].id);
      } else {
        const initialCard: CardDesignConfig = {
          ...STARTER_PRESETS[0],
          id: createCardId(),
          ownerId: user.uid,
          sourceType: 'created',
          updatedAt: new Date().toISOString(),
        };
        await saveCardToFirestore(user.uid, initialCard);
        lastSyncedSnapshotRef.current.set(
          initialCard.id,
          serializeForCloudSync(initialCard),
        );
        skipNextAutoSyncRef.current = true;
        setCards([initialCard]);
        setActiveCardId(initialCard.id);
      }
      setCloudBannerError(null);
    } catch {
      setUserProfile((prev) =>
        prev ?? {
          uid: user.uid,
          displayName: user.displayName ?? 'User',
          businessName: '',
          email: user.email ?? '',
        },
      );
      setCloudBannerError(
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'You appear to be offline. Changes are saved locally and will sync once connected.'
          : 'Unable to sync cards from cloud storage. Your local edits are preserved.',
      );
    } finally {
      setIsSyncingCloud(false);
    }
  }, []);

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setIsEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      setCloudBannerError(null);

      if (!user) {
        if (syncTimerRef.current !== null) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        isDeletingAccountRef.current = false;
        lastSyncedSnapshotRef.current.clear();
        clearUserLocalStorage();
        const defaults = getDefaultLibraryState();
        skipNextAutoSyncRef.current = true;
        setUserProfile(null);
        setIsAccountModalOpen(false);
        setCards(defaults.cards);
        setActiveCardId(defaults.activeCardId);
        setUploadedAnalysis(null);
        setCloudBannerError(null);
        return;
      }

      isDeletingAccountRef.current = false;
      const cached = loadUserLibraryState(user.uid);
      skipNextAutoSyncRef.current = true;
      setCards(cached.cards);
      setActiveCardId(cached.activeCardId);

      if (!user.emailVerified) {
        setUserProfile({
          uid: user.uid,
          displayName: user.displayName ?? 'User',
          businessName: '',
          email: user.email ?? '',
        });
        return;
      }

      await syncCloudWorkspace(user);
    });

    return unsubscribe;
  }, [syncCloudWorkspace]);

  const handleVerificationRefreshed = useCallback(
    async (verifiedUser: User) => {
      setIsEmailVerified(Boolean(verifiedUser.emailVerified));
      if (verifiedUser.emailVerified) {
        await syncCloudWorkspace(verifiedUser);
      }
    },
    [syncCloudWorkspace],
  );

  // Automatically detect when an Email/Password user verifies their inbox link in another tab
  useEffect(() => {
    if (!currentUser || isEmailVerified) return;

    const checkVerification = async () => {
      if (isDeletingAccountRef.current) return;
      try {
        const refreshed = await refreshCurrentUser();
        if (refreshed?.emailVerified) {
          await handleVerificationRefreshed(refreshed);
        } else if (refreshed?.displayName) {
          setUserProfile((prev) =>
            prev
              ? {...prev, displayName: refreshed.displayName ?? prev.displayName}
              : prev,
          );
        }
      } catch {
        // Ignore transient network errors during background focus check
      }
    };

    const onWindowFocus = () => {
      void checkVerification();
    };
    const timer = window.setTimeout(() => {
      void checkVerification();
    }, 900);

    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [currentUser, isEmailVerified, handleVerificationRefreshed]);

  // Automatically re-sync when browser regains network connectivity
  useEffect(() => {
    if (!currentUser || !isEmailVerified) return;
    const handleOnline = () => {
      if (isDeletingAccountRef.current) return;
      void syncCloudWorkspace(currentUser);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [currentUser, isEmailVerified, syncCloudWorkspace]);

  // Persist locally in user-scoped offline cache when authenticated (skipped during deletion)
  useEffect(() => {
    if (!currentUser || isDeletingAccountRef.current) return;
    try {
      const payload: PersistedLibrary = {cards, activeCardId};
      window.localStorage.setItem(
        `${LIBRARY_STORAGE_PREFIX}${currentUser.uid}`,
        JSON.stringify(payload),
      );
    } catch {
      // Ignore storage errors cleanly
    }
  }, [cards, activeCardId, currentUser]);

  // Debounced Firestore sync when authenticated & verified (skips no-op card switches)
  useEffect(() => {
    if (
      !authReady ||
      !currentUser ||
      !isEmailVerified ||
      isDeletingAccountRef.current
    ) {
      return;
    }

    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }

    const cardToSync = activeConfig;
    const serialized = serializeForCloudSync(cardToSync);
    if (lastSyncedSnapshotRef.current.get(cardToSync.id) === serialized) {
      return;
    }

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    const uid = currentUser.uid;

    syncTimerRef.current = window.setTimeout(async () => {
      if (isDeletingAccountRef.current) return;
      setIsSyncingCloud(true);
      try {
        await saveCardToFirestore(uid, cardToSync);
        lastSyncedSnapshotRef.current.set(cardToSync.id, serialized);
        setCloudBannerError(null);
      } catch {
        if (!isDeletingAccountRef.current) {
          setCloudBannerError(
            'Cloud save paused. Check connection or verification.',
          );
        }
      } finally {
        setIsSyncingCloud(false);
      }
    }, 1500);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [activeConfig, authReady, currentUser, isEmailVerified]);

  const updateActiveCard = useCallback(
    (updater: (prev: CardDesignConfig) => CardDesignConfig) => {
      setCards((prevCards) =>
        prevCards.map((card) =>
          card.id === activeConfig.id ? updater(card) : card,
        ),
      );
    },
    [activeConfig.id],
  );

  const persistCardImmediately = async (card: CardDesignConfig) => {
    if (!currentUser || !isEmailVerified || isDeletingAccountRef.current) {
      return;
    }
    setIsSyncingCloud(true);
    try {
      await saveCardToFirestore(currentUser.uid, card);
      lastSyncedSnapshotRef.current.set(card.id, serializeForCloudSync(card));
    } catch {
      setCloudBannerError('Could not save card to cloud.');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleExportFrontSvg = () => {
    const svg = generateFrontCardSvg(
      activeConfig,
      activePalette,
      activeDimension,
    );
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(
      svg,
      `${slug}-front-${activeDimension.id}.svg`,
      'image/svg+xml',
    );
  };

  const handleExportBackSvg = () => {
    const svg = generateBackCardSvg(
      activeConfig,
      activePalette,
      activeDimension,
    );
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(
      svg,
      `${slug}-back-${activeDimension.id}.svg`,
      'image/svg+xml',
    );
  };

  const handleExportFrontPng = async () => {
    setIsExportingPng(true);
    try {
      const svg = generateFrontCardSvg(
        activeConfig,
        activePalette,
        activeDimension,
      );
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadSvgAsHighResPng(
        svg,
        activeDimension,
        `${slug}-front-300dpi.png`,
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportBackPng = async () => {
    setIsExportingPng(true);
    try {
      const svg = generateBackCardSvg(
        activeConfig,
        activePalette,
        activeDimension,
      );
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadSvgAsHighResPng(
        svg,
        activeDimension,
        `${slug}-back-300dpi.png`,
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadVCard = () => {
    const vcard = buildVCardPayload(
      activeConfig.data,
      activeConfig.linkShortcuts ?? [],
    );
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(vcard, `${slug}.vcf`, 'text/vcard;charset=utf-8');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCreateBlankCard = () => {
    const newId = createCardId();
    const blank: CardDesignConfig = {
      ...STARTER_PRESETS[0],
      id: newId,
      ownerId: currentUser?.uid,
      sourceType: 'created',
      title: 'New Business Card',
      updatedAt: new Date().toISOString(),
      data: {
        fullName: userProfile?.displayName || 'Alex Rivera',
        primaryRole: 'Product Designer',
        secondaryRole: 'Brand Strategy',
        companyName: userProfile?.businessName || 'Meridian Studio',
        companyTagline: 'Design & Engineering',
        phone: '+1 555 234 5678',
        email: userProfile?.email || 'alex@meridian.studio',
        location: 'Montreal, Canada',
        website: 'www.meridian.studio',
      },
    };
    setCards((prev) => [blank, ...prev]);
    setActiveCardId(newId);
    setWorkspaceTab('studio');
    void persistCardImmediately(blank);
  };

  const handleDuplicateCard = (id: string) => {
    const source = cards.find((c) => c.id === id);
    if (!source) return;
    const copyId = createCardId();
    const cloned: CardDesignConfig = {
      ...source,
      id: copyId,
      ownerId: currentUser?.uid,
      updatedAt: new Date().toISOString(),
      data: {
        ...source.data,
        fullName: `${source.data.fullName} (Copy)`,
      },
    };
    setCards((prev) => [cloned, ...prev]);
    setActiveCardId(copyId);
    void persistCardImmediately(cloned);
  };

  const handleDeleteCard = async (id: string) => {
    if (cards.length <= 1) return;
    const remaining = cards.filter((c) => c.id !== id);
    lastSyncedSnapshotRef.current.delete(id);
    setCards(remaining);
    if (activeCardId === id) {
      setActiveCardId(remaining[0].id);
    }
    if (currentUser && isEmailVerified) {
      try {
        await deleteCardFromFirestore(id);
      } catch {
        setCloudBannerError('Failed to delete card from cloud.');
      }
    }
  };

  const handleLoadTemplate = (preset: CardDesignConfig) => {
    const newId = createCardId();
    const created: CardDesignConfig = {
      ...preset,
      id: newId,
      ownerId: currentUser?.uid,
      sourceType: 'created',
      updatedAt: new Date().toISOString(),
    };
    setCards((prev) => [created, ...prev]);
    setActiveCardId(newId);
    setWorkspaceTab('studio');
    void persistCardImmediately(created);
  };

  const handleApplyRedesignedPalette = (
    nextPalette: ColorPalette,
    useCustom: boolean,
  ) => {
    updateActiveCard((prev) => ({
      ...prev,
      sourceType: 'redesigned',
      updatedAt: new Date().toISOString(),
      useCustomPalette: useCustom,
      paletteId: useCustom ? prev.paletteId : nextPalette.id,
      customPalette: useCustom ? nextPalette : prev.customPalette,
    }));
  };

  const handleUpdateDataFromUpload = (nextData: BusinessCardData) => {
    updateActiveCard((prev) => ({
      ...prev,
      sourceType: 'redesigned',
      updatedAt: new Date().toISOString(),
      data: nextData,
    }));
  };

  const handleResetCurrent = () => {
    updateActiveCard((prev) => ({
      ...STARTER_PRESETS[0],
      id: prev.id,
      ownerId: prev.ownerId,
      updatedAt: new Date().toISOString(),
      data: DEFAULT_CARD_DATA,
    }));
  };

  const authMode = currentRoute === '/signup' ? 'signup' : 'signin';
  const multiUpCount = activeDimension.id === 'square-modern' ? 6 : 8;
  const accountButtonLabel =
    userProfile?.displayName || currentUser?.displayName || 'Account';

  return (
    <ProtectedRoute
      authReady={authReady}
      user={currentUser}
      fallback={
        <AuthPage
          mode={authMode}
          redirectedFrom={intendedRoute}
          onSwitchMode={(nextMode) =>
            navigateTo(nextMode === 'signup' ? '/signup' : '/signin')
          }
        />
      }
    >
      {currentUser && (
      <div className="min-h-screen bg-[#F6F7F8] text-[#171A1D]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-[#F6F7F8]/95 backdrop-blur-sm border-b border-[#E2E6EA]">
        <div className="max-w-[1340px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setWorkspaceTab('studio')}
            className="font-display text-lg font-semibold tracking-tight text-[#171A1D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Card Atelier
          </button>

          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                {id: 'studio', label: 'Design Studio'},
                {id: 'redesign', label: 'Upload & Redesign'},
                {id: 'library', label: 'Card Manager'},
                {id: 'print', label: 'Print & Export'},
              ] as const
            ).map((item) => {
              const isActive = workspaceTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWorkspaceTab(item.id)}
                  className={`relative whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1.5 ${
                    isActive
                      ? 'text-[#171A1D]'
                      : 'text-[#5A626A] hover:text-[#171A1D]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={
                        prefersReducedMotion
                          ? {duration: 0}
                          : {type: 'spring', stiffness: 420, damping: 34}
                      }
                      className="absolute left-0 right-0 -bottom-px h-0.5 bg-[#1E2D2A] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setIsAccountModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[180px]"
          >
            <UserIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{accountButtonLabel}</span>
          </button>
        </div>

        {/* Mobile Compact Tab Bar */}
        <div className="md:hidden border-t border-[#E2E6EA] px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              {id: 'studio', label: 'Studio'},
              {id: 'redesign', label: 'Redesign'},
              {id: 'library', label: 'Cards'},
              {id: 'print', label: 'Print'},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setWorkspaceTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceTab === item.id
                  ? 'bg-[#1E2D2A] text-white'
                  : 'text-[#5A626A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Protected Workspace */}
      <main className="no-print max-w-[1340px] mx-auto px-6 py-8">
        <AnimatePresence>
          {!isEmailVerified && (
            <motion.div
              key="verify-banner"
              initial={prefersReducedMotion ? false : {opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, y: -6}}
              transition={{duration: prefersReducedMotion ? 0 : 0.16}}
              className="mb-6 rounded-xl border border-[#FDE68A] bg-[#FEFCE8] px-4 py-3 text-xs text-[#854D0E] flex flex-wrap items-center justify-between gap-3"
            >
              <span>
                Your email address is not yet verified. Verify via your inbox link to enable cloud synchronization across devices.
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => void refreshCurrentUser().then((u) => u && handleVerificationRefreshed(u))}
                  className="font-semibold text-[#713F12] underline cursor-pointer"
                >
                  Refresh Status
                </button>
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(true)}
                  className="font-semibold text-[#713F12] underline cursor-pointer"
                >
                  Account Settings
                </button>
              </div>
            </motion.div>
          )}

          {cloudBannerError && (
            <motion.div
              key="cloud-error-banner"
              initial={prefersReducedMotion ? false : {opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, y: -6}}
              transition={{duration: prefersReducedMotion ? 0 : 0.16}}
              className="mb-6 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-4"
            >
              <span>{cloudBannerError}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => void syncCloudWorkspace(currentUser)}
                  disabled={isSyncingCloud}
                  className="font-semibold underline cursor-pointer disabled:opacity-60"
                >
                  {isSyncingCloud ? 'Retrying...' : 'Retry Sync'}
                </button>
                <button
                  type="button"
                  onClick={() => setCloudBannerError(null)}
                  className="font-medium underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={workspaceTab}
            initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
            animate={{opacity: 1, y: 0}}
            exit={prefersReducedMotion ? undefined : {opacity: 0, y: -6}}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            {workspaceTab === 'studio' && (
              <section className="flex flex-col gap-6">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A1D] [text-wrap:balance]">
                      {activeConfig.data.fullName || 'Business Card Studio'}
                    </h1>
                    <p className="mt-1 text-sm text-[#5A626A]">
                      Create, customize, and export print-ready business cards with live vCard QR codes.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#5A626A]">
                    <span>{activePalette.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeDimension.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    {isEmailVerified && (
                      <span className="inline-flex items-center gap-1 text-[#1E2D2A] font-medium">
                        <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isSyncingCloud ? 'Saving...' : 'Saved to cloud'}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsCloudSaveOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE0E5] bg-white font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cloud Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkspaceTab('print')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE0E5] bg-white font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-7 xl:col-span-8">
                    <InteractiveCardStage
                      config={activeConfig}
                      palette={activePalette}
                      dimension={activeDimension}
                      activeSide={activeSide}
                      onSideChange={setActiveSide}
                      viewMode={viewMode}
                      onViewModeChange={setViewMode}
                      showGuides={showGuides}
                      onToggleGuides={() => setShowGuides((prev) => !prev)}
                      onOpenNfcGuide={() => setIsNfcGuideOpen(true)}
                    />
                  </div>

                  <div className="lg:col-span-5 xl:col-span-4">
                    <CustomizerPanel
                      config={activeConfig}
                      activePalette={activePalette}
                      activeDimension={activeDimension}
                      onUpdateConfig={updateActiveCard}
                      onExportFrontSvg={handleExportFrontSvg}
                      onExportBackSvg={handleExportBackSvg}
                      onExportFrontPng={handleExportFrontPng}
                      onExportBackPng={handleExportBackPng}
                      onDownloadVCard={handleDownloadVCard}
                      onOpenCloudSave={() => setIsCloudSaveOpen(true)}
                      onOpenNfcGuide={() => setIsNfcGuideOpen(true)}
                      onOpenPrintTab={() => setWorkspaceTab('print')}
                      onResetCurrent={handleResetCurrent}
                      isExportingPng={isExportingPng}
                    />
                  </div>
                </div>
              </section>
            )}

            {workspaceTab === 'redesign' && (
              <UploadRedesignView
                config={activeConfig}
                palette={activePalette}
                dimension={activeDimension}
                uploadedAnalysis={uploadedAnalysis}
                onAnalysisReady={setUploadedAnalysis}
                onApplyPalette={handleApplyRedesignedPalette}
                onUpdateData={handleUpdateDataFromUpload}
                onOpenStudio={() => setWorkspaceTab('studio')}
              />
            )}

            {workspaceTab === 'library' && (
              <CardLibraryView
                cards={cards}
                activeCardId={activeConfig.id}
                user={currentUser}
                isSyncing={isSyncingCloud}
                onSelectCard={(id) => {
                  setActiveCardId(id);
                  setWorkspaceTab('studio');
                }}
                onCreateBlankCard={handleCreateBlankCard}
                onStartRedesignUpload={() => setWorkspaceTab('redesign')}
                onDuplicateCard={handleDuplicateCard}
                onDeleteCard={(id) => void handleDeleteCard(id)}
                onLoadTemplate={handleLoadTemplate}
                onOpenAccount={() => setIsAccountModalOpen(true)}
              />
            )}

            {workspaceTab === 'print' && (
              <PrintSheetView
                config={activeConfig}
                palette={activePalette}
                dimension={activeDimension}
                printMode={printMode}
                onPrintModeChange={setPrintMode}
                showCropMarks={showCropMarks}
                onToggleCropMarks={() => setShowCropMarks((prev) => !prev)}
                onSelectDimension={(dimensionId) =>
                  updateActiveCard((prev) => ({...prev, dimensionId}))
                }
                onExportFrontSvg={handleExportFrontSvg}
                onExportBackSvg={handleExportBackSvg}
                onExportFrontPng={handleExportFrontPng}
                onExportBackPng={handleExportBackPng}
                onOpenCloudSave={() => setIsCloudSaveOpen(true)}
                onPrint={handlePrint}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* User Feedback & Comment Section */}
      <FeedbackSection
        user={currentUser}
        profile={userProfile}
        defaultCompanyName={activeConfig.data.companyName}
        onOpenAccount={() => setIsAccountModalOpen(true)}
      />

      {/* Quiet Footer */}
      <footer className="no-print border-t border-[#E2E6EA] mt-4">
        <div className="max-w-[1340px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5A626A]">
          <span>
            Card Atelier · {cards.length} Saved{' '}
            {cards.length === 1 ? 'Card' : 'Cards'} · {activeDimension.label}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('feedback-section')
                  ?.scrollIntoView({
                    behavior: prefersReducedMotion ? 'auto' : 'smooth',
                  })
              }
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Feedback
            </button>
            <button
              type="button"
              onClick={handleExportFrontPng}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Front 300 DPI PNG
            </button>
            <button
              type="button"
              onClick={handleExportFrontSvg}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Front Vector SVG
            </button>
            <button
              type="button"
              onClick={handleDownloadVCard}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              Export vCard
            </button>
          </div>
        </div>
      </footer>

      {/* Account Settings, Sign-Out & Account Deletion Modal */}
      {isAccountModalOpen && (
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          user={currentUser}
          profile={userProfile}
          savedCardsCount={cards.length}
          onProfileUpdated={setUserProfile}
          onVerificationRefreshed={handleVerificationRefreshed}
          onBeforeAccountDelete={handleBeforeAccountDelete}
        />
      )}

      {/* Cloud Storage Export Modal (Google Drive & iCloud/Files) */}
      <CloudSaveModal
        isOpen={isCloudSaveOpen}
        onClose={() => setIsCloudSaveOpen(false)}
        config={activeConfig}
        palette={activePalette}
        dimension={activeDimension}
      />

      {/* Step-by-Step NFC Writing Guide Modal */}
      <NfcWriteGuideModal
        isOpen={isNfcGuideOpen}
        onClose={() => setIsNfcGuideOpen(false)}
        config={activeConfig}
      />

      {/* Exact Physical Millimeter Print Sheet (Rendered Only During window.print) */}
      <div className="hidden print-only-sheet" aria-hidden="true">
        {printMode === 'pair' ? (
          <div className="flex flex-col items-center gap-[12mm] pt-[12mm]">
            <div
              style={{
                width: `${activeDimension.widthMm}mm`,
                height: `${activeDimension.heightMm}mm`,
              }}
              className={
                showCropMarks
                  ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                  : ''
              }
            >
              <BusinessCardFront
                config={activeConfig}
                palette={activePalette}
                dimension={activeDimension}
              />
            </div>

            <div
              style={{
                width: `${activeDimension.widthMm}mm`,
                height: `${activeDimension.heightMm}mm`,
              }}
              className={
                showCropMarks
                  ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                  : ''
              }
            >
              <BusinessCardBack
                config={activeConfig}
                palette={activePalette}
                dimension={activeDimension}
              />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-[6mm] justify-items-center pt-[6mm]">
              {Array.from({length: multiUpCount}).map((_, idx) => (
                <div
                  key={`front-${idx}`}
                  style={{
                    width: `${activeDimension.widthMm}mm`,
                    height: `${activeDimension.heightMm}mm`,
                  }}
                  className={
                    showCropMarks
                      ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                      : ''
                  }
                >
                  <BusinessCardFront
                    config={activeConfig}
                    palette={activePalette}
                    dimension={activeDimension}
                  />
                </div>
              ))}
            </div>

            <div className="print-page-break grid grid-cols-2 gap-[6mm] justify-items-center pt-[6mm]">
              {Array.from({length: multiUpCount}).map((_, idx) => (
                <div
                  key={`back-${idx}`}
                  style={{
                    width: `${activeDimension.widthMm}mm`,
                    height: `${activeDimension.heightMm}mm`,
                  }}
                  className={
                    showCropMarks
                      ? 'outline outline-1 outline-dashed outline-[#9CA3AF]'
                      : ''
                  }
                >
                  <BusinessCardBack
                    config={activeConfig}
                    palette={activePalette}
                    dimension={activeDimension}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      </div>
      )}
    </ProtectedRoute>
  );
}
