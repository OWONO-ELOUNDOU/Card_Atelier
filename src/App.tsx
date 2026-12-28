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
import {
  Cloud,
  Globe,
  Link2,
  Printer,
  Redo2,
  Undo2,
  User as UserIcon,
} from 'lucide-react';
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
import {PublicCardView} from './components/PublicCardView';
import {ShareCardModal} from './components/ShareCardModal';
import {ThemeToggle} from './components/ThemeToggle';
import {
  ToastContainer,
  type ToastItem,
  type ToastTone,
} from './components/ToastContainer';
import {UploadRedesignView} from './components/UploadRedesignView';
import {
  CARD_DIMENSIONS,
  CURATED_PALETTES,
  DEFAULT_CARD_DATA,
  DEFAULT_NFC_CONFIG,
  STARTER_PRESETS,
} from './data/palettes';
import {auth} from './firebase';
import {useLanguage} from './i18n/LanguageContext';
import {
  clearUserLocalStorage,
  deleteCardAvatarFromFirestore,
  deleteCardFromFirestore,
  deleteCardLogoFromFirestore,
  ensureUserProfile,
  fetchUserCardAvatars,
  fetchUserCardLogos,
  fetchUserCards,
  fetchUserPublicCardLinks,
  peekPendingBusinessName,
  publishPublicCard,
  refreshCurrentUser,
  resolveUserDisplayName,
  saveCardAvatarToFirestore,
  saveCardLogoToFirestore,
  saveCardToFirestore,
  unpublishPublicCard,
} from './services/firebaseService';
import type {
  BusinessCardData,
  CardDesignConfig,
  CardLinkShortcut,
  CardSide,
  ColorPalette,
  FontPairingId,
  PrintSheetMode,
  StageViewMode,
  UploadedCardAnalysis,
  UserProfileData,
  WorkspaceTab,
} from './types/card';
import {
  downloadCardMultiUpPdf,
  downloadCardPrintPdf,
} from './utils/pdfExport';
import {
  downloadCardBackPng,
  downloadCardFrontPng,
} from './utils/pngExport';
import {
  type AppRoute,
  extractPublicCardId,
  isAuthRoute,
  isProtectedRoute,
  isPublicCardRoute,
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
  const {
    customLogoDataUrl: _ignoredLogo,
    customAvatarDataUrl: _ignoredAvatar,
    ...cloudFields
  } = card;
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

const MAX_HISTORY_STEPS = 30;
const HISTORY_COALESCE_MS = 450;

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const {locale, toggleLocale, t} = useLanguage();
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
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [previewFontPairingId, setPreviewFontPairingId] =
    useState<FontPairingId | null>(null);

  // Firebase Auth & Cloud Sync State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isCloudSaveOpen, setIsCloudSaveOpen] = useState(false);
  const [isNfcGuideOpen, setIsNfcGuideOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isPublishingShare, setIsPublishingShare] = useState(false);
  const [publicShareMap, setPublicShareMap] = useState<Record<string, string>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [historyMeta, setHistoryMeta] = useState<{
    canUndo: boolean;
    canRedo: boolean;
  }>({canUndo: false, canRedo: false});
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudBannerError, setCloudBannerError] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const skipNextAutoSyncRef = useRef<boolean>(false);
  const isDeletingAccountRef = useRef<boolean>(false);
  const lastSyncedSnapshotRef = useRef<Map<string, string>>(new Map());
  const lastSyncedLogoRef = useRef<Map<string, string>>(new Map());
  const lastSyncedAvatarRef = useRef<Map<string, string>>(new Map());
  const historyPastRef = useRef<Map<string, CardDesignConfig[]>>(new Map());
  const historyFutureRef = useRef<Map<string, CardDesignConfig[]>>(new Map());
  const lastHistoryPushAtRef = useRef<number>(0);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (
      tone: ToastTone,
      message: string,
      options?: {actionLabel?: string; onAction?: () => void},
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          tone,
          message,
          actionLabel: options?.actionLabel,
          onAction: options?.onAction,
        },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    },
    [],
  );

  const syncHistoryMeta = useCallback((cardId: string) => {
    const past = historyPastRef.current.get(cardId) ?? [];
    const future = historyFutureRef.current.get(cardId) ?? [];
    setHistoryMeta({
      canUndo: past.length > 0,
      canRedo: future.length > 0,
    });
  }, []);

  const handleBeforeAccountDelete = useCallback(() => {
    isDeletingAccountRef.current = true;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    lastSyncedSnapshotRef.current.clear();
    lastSyncedLogoRef.current.clear();
    lastSyncedAvatarRef.current.clear();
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
  // while keeping public shared digital card pages (/c/:shareId) openly accessible.
  useEffect(() => {
    if (!authReady) return;
    if (isPublicCardRoute(currentRoute)) return;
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

  const stagePreviewConfig = useMemo(
    () =>
      previewFontPairingId
        ? {...activeConfig, fontPairingId: previewFontPairingId}
        : activeConfig,
    [activeConfig, previewFontPairingId],
  );

  useEffect(() => {
    setPreviewFontPairingId(null);
    syncHistoryMeta(activeCardId);
  }, [activeCardId, syncHistoryMeta]);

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
      const [profile, cloudCards, cloudLogos, cloudAvatars, shareLinksMap] = await Promise.all([
        ensureUserProfile(user),
        fetchUserCards(user.uid),
        fetchUserCardLogos(user.uid).catch(() => new Map<string, string>()),
        fetchUserCardAvatars(user.uid).catch(() => new Map<string, string>()),
        fetchUserPublicCardLinks(user.uid).catch(() => new Map<string, string>()),
      ]);
      const shareObj: Record<string, string> = {};
      shareLinksMap.forEach((sId, cId) => {
        shareObj[cId] = sId;
      });
      setPublicShareMap(shareObj);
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
      const cachedAvatarMap = new Map<string, string>();
      cached.cards.forEach((cachedCard) => {
        if (cachedCard.customLogoDataUrl) {
          cachedLogoMap.set(cachedCard.id, cachedCard.customLogoDataUrl);
        }
        if (cachedCard.customAvatarDataUrl) {
          cachedAvatarMap.set(cachedCard.id, cachedCard.customAvatarDataUrl);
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
            card.customAvatarDataUrl ||
            card.useCustomPalette ||
            card.sourceType === 'redesigned' ||
            (card.linkShortcuts && card.linkShortcuts.length > 0),
        );
        return hasEdits || Boolean(card.ownerId && card.ownerId === user.uid);
      };

      if (cloudCards.length > 0) {
        const cardsToPersist: CardDesignConfig[] = [];
        const logosToPersist: Array<{cardId: string; dataUrl: string}> = [];
        const avatarsToPersist: Array<{cardId: string; dataUrl: string}> = [];
        const cloudIdSet = new Set(cloudCards.map((c) => c.id));

        const mergedCloudCards = cloudCards.map((cloudCard) => {
          const cloudLogo = cloudLogos.get(cloudCard.id);
          const localLogo = cachedLogoMap.get(cloudCard.id);
          const effectiveLogo = cloudLogo ?? localLogo;
          if (!cloudLogo && localLogo && localLogo.length <= 90_000) {
            logosToPersist.push({cardId: cloudCard.id, dataUrl: localLogo});
          }
          const cloudAvatar = cloudAvatars.get(cloudCard.id);
          const localAvatar = cachedAvatarMap.get(cloudCard.id);
          const effectiveAvatar = cloudAvatar ?? localAvatar;
          if (!cloudAvatar && localAvatar && localAvatar.length <= 90_000) {
            avatarsToPersist.push({cardId: cloudCard.id, dataUrl: localAvatar});
          }
          const withMedia: CardDesignConfig = {
            ...cloudCard,
            ...(effectiveLogo ? {customLogoDataUrl: effectiveLogo} : {}),
            ...(effectiveAvatar ? {customAvatarDataUrl: effectiveAvatar} : {}),
          };
          if (shouldPersonalizeCard(withMedia, resolvedName, resolvedEmail)) {
            const personalized = personalizeCard(
              withMedia,
              resolvedName,
              resolvedEmail,
              resolvedBusiness,
              {id: withMedia.id, ownerId: user.uid},
            );
            cardsToPersist.push(personalized);
            return personalized;
          }
          return withMedia;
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
            if (owned.customAvatarDataUrl && owned.customAvatarDataUrl.length <= 90_000) {
              avatarsToPersist.push({cardId: owned.id, dataUrl: owned.customAvatarDataUrl});
            }
            return owned;
          });

        const mergedCards = [...localOnlyCards, ...mergedCloudCards];

        lastSyncedSnapshotRef.current.clear();
        lastSyncedLogoRef.current.clear();
        lastSyncedAvatarRef.current.clear();
        mergedCards.forEach((c) => {
          lastSyncedSnapshotRef.current.set(c.id, serializeForCloudSync(c));
          lastSyncedLogoRef.current.set(c.id, c.customLogoDataUrl ?? '');
          lastSyncedAvatarRef.current.set(c.id, c.customAvatarDataUrl ?? '');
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
        if (avatarsToPersist.length > 0) {
          await Promise.allSettled(
            avatarsToPersist.map(({cardId, dataUrl}) =>
              saveCardAvatarToFirestore(user.uid, cardId, dataUrl),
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
        const avatarUploads = initialCards
          .filter(
            (card) =>
              card.customAvatarDataUrl && card.customAvatarDataUrl.length <= 90_000,
          )
          .map((card) =>
            saveCardAvatarToFirestore(
              user.uid,
              card.id,
              card.customAvatarDataUrl as string,
            ),
          );
        if (avatarUploads.length > 0) {
          await Promise.allSettled(avatarUploads);
        }

        lastSyncedSnapshotRef.current.clear();
        lastSyncedLogoRef.current.clear();
        lastSyncedAvatarRef.current.clear();
        initialCards.forEach((card) => {
          lastSyncedSnapshotRef.current.set(
            card.id,
            serializeForCloudSync(card),
          );
          lastSyncedLogoRef.current.set(card.id, card.customLogoDataUrl ?? '');
          lastSyncedAvatarRef.current.set(card.id, card.customAvatarDataUrl ?? '');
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
        lastSyncedAvatarRef.current.clear();
        historyPastRef.current.clear();
        historyFutureRef.current.clear();
        setHistoryMeta({canUndo: false, canRedo: false});
        setPublicShareMap({});
        clearUserLocalStorage();
        const defaults = getDefaultLibraryState();
        skipNextAutoSyncRef.current = true;
        setUserProfile(null);
        setIsAccountModalOpen(false);
        setIsShareModalOpen(false);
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

  // Sync profile portrait changes separately into /cardAvatars/{cardId}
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
    const nextAvatar = activeConfig.customAvatarDataUrl ?? '';
    const prevSynced = lastSyncedAvatarRef.current.get(cardId);

    if (prevSynced === undefined && !nextAvatar) {
      return;
    }
    if (prevSynced === nextAvatar) {
      return;
    }

    const uid = currentUser.uid;
    let cancelled = false;

    const syncAvatar = async () => {
      try {
        if (nextAvatar) {
          if (nextAvatar.length > 90_000) return;
          await saveCardAvatarToFirestore(uid, cardId, nextAvatar);
        } else {
          await deleteCardAvatarFromFirestore(cardId);
        }
        if (!cancelled) {
          lastSyncedAvatarRef.current.set(cardId, nextAvatar);
        }
      } catch {
        if (!cancelled && !isDeletingAccountRef.current) {
          setCloudBannerError(
            'Profile portrait could not sync to cloud storage. Local copy is preserved.',
          );
        }
      }
    };

    void syncAvatar();
    return () => {
      cancelled = true;
    };
  }, [
    activeConfig.id,
    activeConfig.customAvatarDataUrl,
    authReady,
    currentUser,
    isEmailVerified,
  ]);

  const updateActiveCard = useCallback(
    (updater: (prev: CardDesignConfig) => CardDesignConfig) => {
      const now = Date.now();
      const shouldPushSnapshot =
        now - lastHistoryPushAtRef.current >= HISTORY_COALESCE_MS;
      lastHistoryPushAtRef.current = now;

      setCards((prevCards) =>
        prevCards.map((card) => {
          if (card.id !== activeConfig.id) return card;
          const next = updater(card);
          if (next === card) return card;
          if (shouldPushSnapshot) {
            const past = historyPastRef.current.get(card.id) ?? [];
            const nextPast = [...past.slice(-(MAX_HISTORY_STEPS - 1)), card];
            historyPastRef.current.set(card.id, nextPast);
            historyFutureRef.current.set(card.id, []);
            window.queueMicrotask(() => syncHistoryMeta(card.id));
          } else if ((historyFutureRef.current.get(card.id) ?? []).length > 0) {
            historyFutureRef.current.set(card.id, []);
            window.queueMicrotask(() => syncHistoryMeta(card.id));
          }
          return next;
        }),
      );
    },
    [activeConfig.id, syncHistoryMeta],
  );

  const handleUndo = useCallback(() => {
    const cardId = activeConfig.id;
    const past = historyPastRef.current.get(cardId) ?? [];
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    historyPastRef.current.set(cardId, past.slice(0, -1));
    const future = historyFutureRef.current.get(cardId) ?? [];
    historyFutureRef.current.set(cardId, [
      ...future.slice(-(MAX_HISTORY_STEPS - 1)),
      activeConfig,
    ]);
    lastHistoryPushAtRef.current = 0;
    setCards((prev) =>
      prev.map((card) => (card.id === cardId ? previous : card)),
    );
    syncHistoryMeta(cardId);
    notify('info', t.undoneToast);
  }, [activeConfig, syncHistoryMeta, notify, t.undoneToast]);

  const handleRedo = useCallback(() => {
    const cardId = activeConfig.id;
    const future = historyFutureRef.current.get(cardId) ?? [];
    if (future.length === 0) return;
    const next = future[future.length - 1];
    historyFutureRef.current.set(cardId, future.slice(0, -1));
    const past = historyPastRef.current.get(cardId) ?? [];
    historyPastRef.current.set(cardId, [
      ...past.slice(-(MAX_HISTORY_STEPS - 1)),
      activeConfig,
    ]);
    lastHistoryPushAtRef.current = 0;
    setCards((prev) =>
      prev.map((card) => (card.id === cardId ? next : card)),
    );
    syncHistoryMeta(cardId);
    notify('info', t.redoneToast);
  }, [activeConfig, syncHistoryMeta, notify, t.redoneToast]);

  // Global Undo/Redo keyboard shortcuts (skipped inside text inputs so native typing undo works)
  useEffect(() => {
    if (isPublicCardRoute(currentRoute) || !currentUser) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentRoute, currentUser, handleUndo, handleRedo]);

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
      if (card.customAvatarDataUrl && card.customAvatarDataUrl.length <= 90_000) {
        await saveCardAvatarToFirestore(
          currentUser.uid,
          card.id,
          card.customAvatarDataUrl,
        );
        lastSyncedAvatarRef.current.set(card.id, card.customAvatarDataUrl);
      } else {
        lastSyncedAvatarRef.current.set(card.id, '');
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
    notify('success', t.exportStartedToast('Front SVG'));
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
    notify('success', t.exportStartedToast('Back SVG'));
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
      notify('success', t.exportStartedToast('Front 300 DPI PNG'));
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
      notify('success', t.exportStartedToast('Back 300 DPI PNG'));
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportPdfSingle = async () => {
    setIsExportingPdf(true);
    try {
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadCardPrintPdf(
        activeConfig,
        activePalette,
        activeDimension,
        `${slug}-${activeDimension.id}-print.pdf`,
        {showCropMarks},
      );
      notify('success', t.exportStartedToast('Print PDF'));
    } catch {
      notify('error', t.shareErrorToast);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportPdfMultiUp = async () => {
    setIsExportingPdf(true);
    try {
      const slug = sanitizeFilename(activeConfig.data.fullName);
      await downloadCardMultiUpPdf(
        activeConfig,
        activePalette,
        activeDimension,
        `${slug}-a4-sheet.pdf`,
        {showCropMarks},
      );
      notify('success', t.exportStartedToast('A4 Sheet PDF'));
    } catch {
      notify('error', t.shareErrorToast);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadVCard = () => {
    const vcard = buildVCardPayload(
      activeConfig.data,
      activeConfig.linkShortcuts ?? [],
    );
    const slug = sanitizeFilename(activeConfig.data.fullName);
    downloadTextFile(vcard, `${slug}.vcf`, 'text/vcard;charset=utf-8');
    notify('success', t.exportStartedToast('vCard (.vcf)'));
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
    notify('success', t.cardCreatedToast);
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
    notify('success', t.cardDuplicatedToast);
    void persistCardImmediately(cloned);
  };

  const handleDeleteCard = async (id: string) => {
    if (cards.length <= 1) return;
    const targetCard = cards.find((c) => c.id === id);
    const targetName = targetCard?.data.fullName || targetCard?.title || 'Card';
    const existingShareId = publicShareMap[id];
    const remaining = cards.filter((c) => c.id !== id);
    lastSyncedSnapshotRef.current.delete(id);
    lastSyncedLogoRef.current.delete(id);
    lastSyncedAvatarRef.current.delete(id);
    historyPastRef.current.delete(id);
    historyFutureRef.current.delete(id);
    setCards(remaining);
    if (existingShareId) {
      setPublicShareMap((prev) => {
        const next = {...prev};
        delete next[id];
        return next;
      });
    }
    if (activeCardId === id) {
      setActiveCardId(remaining[0].id);
    }
    notify('success', t.cardDeletedToast(targetName));
    if (currentUser && isEmailVerified) {
      try {
        await deleteCardFromFirestore(id);
      } catch {
        setCloudBannerError('Failed to delete card from cloud.');
      }
      if (existingShareId) {
        try {
          await unpublishPublicCard(existingShareId);
        } catch {
          // Best-effort cleanup of public link
        }
      }
    }
  };

  const handlePublishPublicCard = async (
    desiredSlug?: string,
  ): Promise<{
    shareId?: string;
    error?: 'SLUG_TAKEN' | 'SLUG_INVALID' | 'UNKNOWN';
  }> => {
    if (!currentUser || !isEmailVerified) {
      notify('error', t.shareRequiresVerification);
      return {error: 'UNKNOWN'};
    }
    setIsPublishingShare(true);
    try {
      const existing = publicShareMap[activeConfig.id];
      const nextShareId = await publishPublicCard(
        currentUser.uid,
        activeConfig,
        existing,
        desiredSlug,
      );
      setPublicShareMap((prev) => ({
        ...prev,
        [activeConfig.id]: nextShareId,
      }));
      notify('success', existing ? t.shareUpdatedToast : t.sharePublishedToast);
      return {shareId: nextShareId};
    } catch (err) {
      if (err instanceof Error && err.message === 'SLUG_TAKEN') {
        return {error: 'SLUG_TAKEN'};
      }
      if (err instanceof Error && err.message === 'SLUG_INVALID') {
        return {error: 'SLUG_INVALID'};
      }
      notify('error', t.shareErrorToast);
      return {error: 'UNKNOWN'};
    } finally {
      setIsPublishingShare(false);
    }
  };

  const handleUnpublishPublicCard = async () => {
    const shareId = publicShareMap[activeConfig.id];
    if (!shareId || !currentUser || !isEmailVerified) return;
    setIsPublishingShare(true);
    try {
      await unpublishPublicCard(shareId);
      setPublicShareMap((prev) => {
        const next = {...prev};
        delete next[activeConfig.id];
        return next;
      });
      notify('info', t.shareUnpublishedToast);
    } catch {
      notify('error', t.shareErrorToast);
    } finally {
      setIsPublishingShare(false);
    }
  };

  const handleUseShareUrlForQrAndNfc = (publicUrl: string) => {
    const shortcutId = 'digital-card-link';
    updateActiveCard((prev) => {
      const currentShortcuts: CardLinkShortcut[] = prev.linkShortcuts ?? [];
      const filtered = currentShortcuts.filter((s) => s.id !== shortcutId);
      const nextShortcut: CardLinkShortcut = {
        id: shortcutId,
        label: 'Digital Card',
        url: publicUrl.slice(0, 200),
        kind: 'portfolio',
      };
      const nextShortcuts = [nextShortcut, ...filtered].slice(0, 4);
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        linkShortcuts: nextShortcuts,
        nfcConfig: {
          ...(prev.nfcConfig ?? DEFAULT_NFC_CONFIG),
          enabled: true,
          tapAction: 'shortcut',
          primaryShortcutId: shortcutId,
        },
      };
    });
    notify('success', t.sharePublishedToast);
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
    notify('success', t.templateLoadedToast);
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
  const accountButtonLabel = resolvedAccountName || t.account;

  const publicShareId = extractPublicCardId(currentRoute);
  if (publicShareId) {
    return (
      <PublicCardView
        shareId={publicShareId}
        onOpenAtelier={() => navigateTo(currentUser ? '/studio' : '/signin')}
      />
    );
  }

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
                {id: 'studio', label: t.navStudio},
                {id: 'redesign', label: t.navRedesign},
                {id: 'library', label: t.navLibrary},
                {id: 'print', label: t.navPrint},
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
                      className="nav-active-indicator absolute left-0 right-0 -bottom-px h-0.5 bg-[#1E2D2A] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />

            <button
              type="button"
              onClick={toggleLocale}
              aria-label={
                locale === 'en' ? 'Passer en français' : 'Switch to English'
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'en' ? 'FR' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAccountModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[180px]"
            >
              <UserIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{accountButtonLabel || t.account}</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Tab Bar */}
        <div className="md:hidden border-t border-[#E2E6EA] px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              {id: 'studio', label: t.navStudioShort},
              {id: 'redesign', label: t.navRedesignShort},
              {id: 'library', label: t.navLibraryShort},
              {id: 'print', label: t.navPrintShort},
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
              <span>{t.verifyBanner}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => void refreshCurrentUser().then((u) => u && handleVerificationRefreshed(u))}
                  className="font-semibold text-[#713F12] underline cursor-pointer"
                >
                  {t.refreshStatus}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(true)}
                  className="font-semibold text-[#713F12] underline cursor-pointer"
                >
                  {t.accountSettings}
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
                  {isSyncingCloud ? t.retrying : t.retrySync}
                </button>
                <button
                  type="button"
                  onClick={() => setCloudBannerError(null)}
                  className="font-medium underline cursor-pointer"
                >
                  {t.dismiss}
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
                      {t.studioSubtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A626A]">
                    <span className="hidden sm:inline">{activePalette.name}</span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline font-mono tabular-nums">
                      {activeDimension.label}
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    {isEmailVerified && (
                      <span className="inline-flex items-center gap-1 text-[#1E2D2A] font-medium mr-1">
                        <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isSyncingCloud ? t.saving : t.savedToCloud}</span>
                      </span>
                    )}

                    <div
                      role="group"
                      aria-label={`${t.undo} / ${t.redo}`}
                      className="inline-flex items-center rounded-lg border border-[#DCE0E5] bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={!historyMeta.canUndo}
                        title={t.undoTooltip}
                        aria-label={t.undo}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden xl:inline">{t.undo}</span>
                      </button>
                      <span className="w-px h-4 bg-[#E2E6EA]" aria-hidden="true" />
                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={!historyMeta.canRedo}
                        title={t.redoTooltip}
                        aria-label={t.redo}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden xl:inline">{t.redo}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsShareModalOpen(true)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
                        publicShareMap[activeConfig.id]
                          ? 'border-[#1E2D2A] bg-[#EEF4F1] text-[#1E2D2A]'
                          : 'border-[#DCE0E5] bg-white text-[#171A1D] hover:bg-[#F5F7F8]'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.shareLink}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCloudSaveOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE0E5] bg-white font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.cloudSave}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkspaceTab('print')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE0E5] bg-white font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.print}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-7 xl:col-span-8">
                    <InteractiveCardStage
                      config={stagePreviewConfig}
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
                      onExportPdfSingle={() => void handleExportPdfSingle()}
                      onExportPdfMultiUp={() => void handleExportPdfMultiUp()}
                      isExportingPdf={isExportingPdf}
                      onDownloadVCard={handleDownloadVCard}
                      onOpenCloudSave={() => setIsCloudSaveOpen(true)}
                      onOpenNfcGuide={() => setIsNfcGuideOpen(true)}
                      onOpenPrintTab={() => setWorkspaceTab('print')}
                      onResetCurrent={handleResetCurrent}
                      onPreviewFontPairing={setPreviewFontPairingId}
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
                onNotify={notify}
              />
            )}

            {workspaceTab === 'library' && (
              <CardLibraryView
                cards={cards}
                activeCardId={activeConfig.id}
                publicShareMap={publicShareMap}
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
                onExportPdfSingle={() => void handleExportPdfSingle()}
                onExportPdfMultiUp={() => void handleExportPdfMultiUp()}
                isExportingPdf={isExportingPdf}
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
            Card Atelier · {t.savedCardsCount(cards.length)} · {activeDimension.label}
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
              {t.footerFeedback}
            </button>
            <button
              type="button"
              onClick={handleExportFrontPng}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              {t.footerFrontPng}
            </button>
            <button
              type="button"
              onClick={handleExportFrontSvg}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              {t.footerFrontSvg}
            </button>
            <button
              type="button"
              onClick={handleDownloadVCard}
              className="hover:text-[#171A1D] transition-colors cursor-pointer"
            >
              {t.footerExportVCard}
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

      {/* Public Shareable Digital Card Link Modal */}
      <ShareCardModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        config={activeConfig}
        shareId={publicShareMap[activeConfig.id]}
        isEmailVerified={isEmailVerified}
        isPublishing={isPublishingShare}
        onPublish={handlePublishPublicCard}
        onUnpublish={handleUnpublishPublicCard}
        onUseShareUrlForQrAndNfc={handleUseShareUrlForQrAndNfc}
        onCopied={() => notify('success', t.shareLinkCopiedToast)}
      />

      {/* Non-blocking Toast Notifications */}
      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        dismissLabel={t.dismiss}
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
