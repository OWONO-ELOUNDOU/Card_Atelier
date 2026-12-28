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
  deleteCardLogoFromFirestore,
  ensureUserProfile,
  fetchUserCardLogos,
  fetchUserCards,
  peekPendingBusinessName,
  refreshCurrentUser,
  resolveUserDisplayName,
  saveCardLogoToFirestore,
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
import {
  downloadCardBackPng,
  downloadCardFrontPng,
} from './utils/pngExport';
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
import {sanitizeFilename, sanitizeText} from './utils/sanitization';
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

function isDefaultCardOwner(
  userDisplayName: string,
  userEmail: string,
): boolean {
  const normalizedDefaultName = DEFAULT_CARD_DATA.fullName.trim().toLowerCase();
  const normalizedDefaultEmail = DEFAULT_CARD_DATA.email.trim().toLowerCase();
  const normalizedUserName = userDisplayName.trim().toLowerCase();
  const normalizedUserEmail = userEmail.trim().toLowerCase();
  return (
    normalizedUserName === normalizedDefaultName ||
    normalizedUserEmail === 'owonohermann54@gmail.com' ||
    normalizedUserEmail === normalizedDefaultEmail
  );
}

function shouldPersonalizeCard(
  card: CardDesignConfig,
  userDisplayName: string,
  userEmail: string,
): boolean {
  if (!userDisplayName.trim() && !userEmail.trim()) {
    return false;
  }
  if (isDefaultCardOwner(userDisplayName, userEmail)) {
    return false;
  }
  const normalizedCardName = card.data.fullName.trim().toLowerCase();
  const normalizedDefaultName = DEFAULT_CARD_DATA.fullName.trim().toLowerCase();
  const normalizedCardEmail = card.data.email.trim().toLowerCase();
  const normalizedDefaultEmail = DEFAULT_CARD_DATA.email.trim().toLowerCase();
  return (
    card.id === STARTER_PRESETS[0].id ||
    (normalizedCardName === normalizedDefaultName &&
      normalizedCardEmail === normalizedDefaultEmail)
  );
}

function buildPersonalizedCardData(
  userDisplayName: string,
  userEmail: string,
  userBusinessName: string,
): BusinessCardData {
  const safeName = sanitizeText(userDisplayName.trim(), 60);
  const safeEmail = sanitizeText(userEmail.trim(), 80);
  const safeBusiness = sanitizeText(userBusinessName.trim(), 50);

  if (isDefaultCardOwner(safeName, safeEmail)) {
    return {
      ...DEFAULT_CARD_DATA,
      fullName: safeName || DEFAULT_CARD_DATA.fullName,
      email: safeEmail || DEFAULT_CARD_DATA.email,
      companyName: safeBusiness || DEFAULT_CARD_DATA.companyName,
    };
  }

  return {
    fullName: safeName,
    primaryRole: '',
    secondaryRole: '',
    companyName: safeBusiness,
    companyTagline: '',
    phone: '',
    email: safeEmail,
    location: '',
    website: '',
  };
}

function personalizeCard(
  baseCard: CardDesignConfig,
  userDisplayName: string,
  userEmail: string,
  userBusinessName: string,
  options?: {id?: string; ownerId?: string},
): CardDesignConfig {
  const data = buildPersonalizedCardData(
    userDisplayName,
    userEmail,
    userBusinessName,
  );
  const safeTitle = sanitizeText(
    data.companyName
      ? `${data.fullName || 'Business Card'} · ${data.companyName}`
      : data.fullName || 'Business Card',
    100,
  ).trim() || 'Business Card';

  return {
    ...baseCard,
    id: options?.id ?? (baseCard.id === STARTER_PRESETS[0].id ? createCardId() : baseCard.id),
    ownerId: options?.ownerId ?? baseCard.ownerId,
    title: safeTitle,
    sourceType: baseCard.sourceType ?? 'created',
    updatedAt: new Date().toISOString(),
    data,
  };
}

function getDefaultLibraryState(
  userDisplayName = '',
  userEmail = '',
  userBusinessName = '',
  ownerId?: string,
): PersistedLibrary {
  if (userDisplayName.trim() || userEmail.trim()) {
    const starter = personalizeCard(
      STARTER_PRESETS[0],
      userDisplayName,
      userEmail,
      userBusinessName,
      {id: createCardId(), ownerId},
    );
    return {
      cards: [starter],
      activeCardId: starter.id,
    };
  }
  return {
    cards: [STARTER_PRESETS[0]],
    activeCardId: STARTER_PRESETS[0].id,
  };
}

function loadUserLibraryState(
  uid: string,
  userDisplayName = '',
  userEmail = '',
  userBusinessName = '',
): PersistedLibrary {
  try {
    const raw = window.localStorage.getItem(`${LIBRARY_STORAGE_PREFIX}${uid}`);
    if (!raw) {
      return getDefaultLibraryState(
        userDisplayName,
        userEmail,
        userBusinessName,
        uid,
      );
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLibrary>;
    if (Array.isArray(parsed.cards) && parsed.cards.length > 0) {
      const normalizedCards = parsed.cards.map((card) =>
        shouldPersonalizeCard(card, userDisplayName, userEmail)
          ? personalizeCard(card, userDisplayName, userEmail, userBusinessName, {
              id: card.id === STARTER_PRESETS[0].id ? createCardId() : card.id,
              ownerId: card.ownerId ?? uid,
            })
          : card,
      );
      const validActive = normalizedCards.some((c) => c.id === parsed.activeCardId)
        ? (parsed.activeCardId as string)
        : normalizedCards[0].id;
      return {
        cards: normalizedCards,
        activeCardId: validActive,
      };
    }
  } catch {
    // Fallback cleanly on invalid localStorage state
  }
  return getDefaultLibraryState(
    userDisplayName,
    userEmail,
    userBusinessName,
    uid,
  );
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
  const lastSyncedLogoRef = useRef<Map<string, string>>(new Map());

  const handleBeforeAccountDelete = useCallback(() => {
    isDeletingAccountRef.current = true;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    lastSyncedSnapshotRef.current.clear();
    lastSyncedLogoRef.current.clear();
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
    const fallbackName = resolveUserDisplayName(user);
    const fallbackBusiness = peekPendingBusinessName(user.uid, user.email);
    const cached = loadUserLibraryState(
      user.uid,
      fallbackName,
      user.email ?? '',
      fallbackBusiness,
    );
    setIsSyncingCloud(true);
    setCloudBannerError(null);
    try {
      const [profile, cloudCards, cloudLogos] = await Promise.all([
        ensureUserProfile(user),
        fetchUserCards(user.uid),
        fetchUserCardLogos(user.uid).catch(() => new Map<string, string>()),
      ]);
      const resolvedName = resolveUserDisplayName(user, profile);
      const resolvedEmail = profile.email || user.email || '';
      const resolvedBusiness = profile.businessName || fallbackBusiness;
      setUserProfile({
        ...profile,
        displayName: resolvedName || profile.displayName,
        businessName: resolvedBusiness,
        email: resolvedEmail,
      });

      const cachedLogoMap = new Map<string, string>();
      cached.cards.forEach((cachedCard) => {
        if (cachedCard.customLogoDataUrl) {
          cachedLogoMap.set(cachedCard.id, cachedCard.customLogoDataUrl);
        }
      });

      const isMeaningfulLocalCard = (card: CardDesignConfig): boolean => {
        if (card.id === STARTER_PRESETS[0].id) return false;
        const hasEdits = Boolean(
          card.data.primaryRole.trim() ||
            card.data.secondaryRole.trim() ||
            card.data.companyTagline.trim() ||
            card.data.phone.trim() ||
            card.data.location.trim() ||
            card.data.website.trim() ||
            card.customLogoDataUrl ||
            card.useCustomPalette ||
            card.sourceType === 'redesigned' ||
            (card.linkShortcuts && card.linkShortcuts.length > 0),
        );
        return hasEdits || Boolean(card.ownerId && card.ownerId === user.uid);
      };

      if (cloudCards.length > 0) {
        const cardsToPersist: CardDesignConfig[] = [];
        const logosToPersist: Array<{cardId: string; dataUrl: string}> = [];
        const cloudIdSet = new Set(cloudCards.map((c) => c.id));

        const mergedCloudCards = cloudCards.map((cloudCard) => {
          const cloudLogo = cloudLogos.get(cloudCard.id);
          const localLogo = cachedLogoMap.get(cloudCard.id);
          const effectiveLogo = cloudLogo ?? localLogo;
          if (!cloudLogo && localLogo && localLogo.length <= 90_000) {
            logosToPersist.push({cardId: cloudCard.id, dataUrl: localLogo});
          }
          const withLogo = effectiveLogo
            ? {...cloudCard, customLogoDataUrl: effectiveLogo}
            : cloudCard;
          if (shouldPersonalizeCard(withLogo, resolvedName, resolvedEmail)) {
            const personalized = personalizeCard(
              withLogo,
              resolvedName,
              resolvedEmail,
              resolvedBusiness,
              {id: withLogo.id, ownerId: user.uid},
            );
            cardsToPersist.push(personalized);
            return personalized;
          }
          return withLogo;
        });

        // Merge any locally created cards that have not yet been uploaded
        const localOnlyCards = cached.cards
          .filter((c) => !cloudIdSet.has(c.id) && isMeaningfulLocalCard(c))
          .map((c) => {
            const owned = {...c, ownerId: user.uid};
            cardsToPersist.push(owned);
            if (owned.customLogoDataUrl && owned.customLogoDataUrl.length <= 90_000) {
              logosToPersist.push({cardId: owned.id, dataUrl: owned.customLogoDataUrl});
            }
            return owned;
          });

        const mergedCards = [...localOnlyCards, ...mergedCloudCards];

        lastSyncedSnapshotRef.current.clear();
        lastSyncedLogoRef.current.clear();
        mergedCards.forEach((c) => {
          lastSyncedSnapshotRef.current.set(c.id, serializeForCloudSync(c));
          lastSyncedLogoRef.current.set(c.id, c.customLogoDataUrl ?? '');
        });
        skipNextAutoSyncRef.current = true;
        setCards(mergedCards);
        setActiveCardId(mergedCards[0].id);

        if (cardsToPersist.length > 0) {
          await Promise.all(
            cardsToPersist.map((card) => saveCardToFirestore(user.uid, card)),
          );
        }
        if (logosToPersist.length > 0) {
          await Promise.allSettled(
            logosToPersist.map(({cardId, dataUrl}) =>
              saveCardLogoToFirestore(user.uid, cardId, dataUrl),
            ),
          );
        }
      } else {
        const localEdits = cached.cards.filter(isMeaningfulLocalCard);
        const initialCards =
          localEdits.length > 0
            ? localEdits.map((c) => ({...c, ownerId: user.uid}))
            : [
                personalizeCard(
                  STARTER_PRESETS[0],
                  resolvedName,
                  resolvedEmail,
                  resolvedBusiness,
                  {id: createCardId(), ownerId: user.uid},
                ),
              ];

        await Promise.all(
          initialCards.map((card) => saveCardToFirestore(user.uid, card)),
        );
        const logoUploads = initialCards
          .filter(
            (card) =>
              card.customLogoDataUrl && card.customLogoDataUrl.length <= 90_000,
          )
          .map((card) =>
            saveCardLogoToFirestore(
              user.uid,
              card.id,
              card.customLogoDataUrl as string,
            ),
          );
        if (logoUploads.length > 0) {
          await Promise.allSettled(logoUploads);
        }

        lastSyncedSnapshotRef.current.clear();
        lastSyncedLogoRef.current.clear();
        initialCards.forEach((card) => {
          lastSyncedSnapshotRef.current.set(
            card.id,
            serializeForCloudSync(card),
          );
          lastSyncedLogoRef.current.set(card.id, card.customLogoDataUrl ?? '');
        });
        skipNextAutoSyncRef.current = true;
        setCards(initialCards);
        setActiveCardId(initialCards[0].id);
      }
      setCloudBannerError(null);
    } catch {
      setUserProfile((prev) =>
        prev ?? {
          uid: user.uid,
          displayName: fallbackName || 'User',
          businessName: fallbackBusiness,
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
        lastSyncedLogoRef.current.clear();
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
      const resolvedName = resolveUserDisplayName(user);
      const resolvedBusiness = peekPendingBusinessName(user.uid, user.email);
      const cached = loadUserLibraryState(
        user.uid,
        resolvedName,
        user.email ?? '',
        resolvedBusiness,
      );
      skipNextAutoSyncRef.current = true;
      setCards(cached.cards);
      setActiveCardId(cached.activeCardId);

      if (!user.emailVerified) {
        setUserProfile({
          uid: user.uid,
          displayName: resolvedName || 'User',
          businessName: resolvedBusiness,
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
        } else if (refreshed) {
          const nextName = resolveUserDisplayName(refreshed);
          const nextBusiness = peekPendingBusinessName(
            refreshed.uid,
            refreshed.email,
          );
          if (nextName) {
            setUserProfile((prev) =>
              prev
                ? {
                    ...prev,
                    displayName: nextName,
                    businessName: prev.businessName || nextBusiness,
                  }
                : {
                    uid: refreshed.uid,
                    displayName: nextName,
                    businessName: nextBusiness,
                    email: refreshed.email ?? '',
                  },
            );
            setCards((prevCards) =>
              prevCards.map((card) =>
                shouldPersonalizeCard(card, nextName, refreshed.email ?? '')
                  ? personalizeCard(
                      card,
                      nextName,
                      refreshed.email ?? '',
                      nextBusiness,
                      {id: card.id, ownerId: refreshed.uid},
                    )
                  : card,
              ),
            );
          }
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

  // Sync custom logos only when the active card's logo image actually changes
  useEffect(() => {
    if (
      !authReady ||
      !currentUser ||
      !isEmailVerified ||
      isDeletingAccountRef.current
    ) {
      return;
    }

    const cardId = activeConfig.id;
    const nextLogo = activeConfig.customLogoDataUrl ?? '';
    const prevSynced = lastSyncedLogoRef.current.get(cardId);

    // Avoid redundant writes when nothing changed or before initial sync records state
    if (prevSynced === undefined && !nextLogo) {
      return;
    }
    if (prevSynced === nextLogo) {
      return;
    }

    const uid = currentUser.uid;
    let cancelled = false;

    const syncLogo = async () => {
      try {
        if (nextLogo) {
          if (nextLogo.length > 90_000) return;
          await saveCardLogoToFirestore(uid, cardId, nextLogo);
        } else {
          await deleteCardLogoFromFirestore(cardId);
        }
        if (!cancelled) {
          lastSyncedLogoRef.current.set(cardId, nextLogo);
        }
      } catch {
        if (!cancelled && !isDeletingAccountRef.current) {
          setCloudBannerError(
            'Custom logo could not sync to cloud storage. Local copy is preserved.',
          );
        }
      }
    };

    void syncLogo();
    return () => {
      cancelled = true;
    };
  }, [
    activeConfig.id,
    activeConfig.customLogoDataUrl,
    authReady,
    currentUser,
    isEmailVerified,
  ]);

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
      if (card.customLogoDataUrl && card.customLogoDataUrl.length <= 90_000) {
        await saveCardLogoToFirestore(
          currentUser.uid,
          card.id,
          card.customLogoDataUrl,
        );
        lastSyncedLogoRef.current.set(card.id, card.customLogoDataUrl);
      } else {
        lastSyncedLogoRef.current.set(card.id, '');
      }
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
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadCardFrontPng(
        activeConfig,
        activePalette,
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
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadCardBackPng(
        activeConfig,
        activePalette,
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
    const resolvedName = resolveUserDisplayName(currentUser, userProfile);
    const resolvedEmail = userProfile?.email || currentUser?.email || '';
    const resolvedBusiness =
      userProfile?.businessName ||
      peekPendingBusinessName(currentUser?.uid, currentUser?.email);
    const blank = personalizeCard(
      STARTER_PRESETS[0],
      resolvedName,
      resolvedEmail,
      resolvedBusiness,
      {id: newId, ownerId: currentUser?.uid},
    );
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
    lastSyncedLogoRef.current.delete(id);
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
    const resolvedName = resolveUserDisplayName(currentUser, userProfile);
    const resolvedEmail = userProfile?.email || currentUser?.email || '';
    const resolvedBusiness =
      userProfile?.businessName ||
      peekPendingBusinessName(currentUser?.uid, currentUser?.email);
    updateActiveCard((prev) =>
      personalizeCard(
        STARTER_PRESETS[0],
        resolvedName,
        resolvedEmail,
        resolvedBusiness,
        {id: prev.id, ownerId: prev.ownerId},
      ),
    );
  };

  const authMode = currentRoute === '/signup' ? 'signup' : 'signin';
  const multiUpCount = activeDimension.id === 'square-modern' ? 6 : 8;
  const resolvedAccountName = resolveUserDisplayName(currentUser, userProfile);
  const accountButtonLabel = resolvedAccountName || 'Account';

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
                      {activeConfig.data.fullName || resolvedAccountName || 'Business Card Studio'}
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
          onProfileUpdated={(nextProfile) => {
            setUserProfile(nextProfile);
            setCards((prevCards) =>
              prevCards.map((card) =>
                shouldPersonalizeCard(card, nextProfile.displayName, nextProfile.email)
                  ? personalizeCard(
                      card,
                      nextProfile.displayName,
                      nextProfile.email,
                      nextProfile.businessName,
                      {id: card.id, ownerId: card.ownerId ?? currentUser.uid},
                    )
                  : card,
              ),
            );
          }}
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
