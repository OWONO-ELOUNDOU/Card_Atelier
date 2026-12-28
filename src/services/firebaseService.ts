import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore/lite';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {DEFAULT_NFC_CONFIG, MAX_LINK_SHORTCUTS} from '../data/palettes';
import type {
  AvatarStyle,
  CardDesignConfig,
  CardLinkShortcut,
  ColorPalette,
  LinkShortcutKind,
  NfcConfig,
  NfcTapAction,
  UserFeedbackInput,
  UserFeedbackRecord,
  UserProfileData,
} from '../types/card';
import {normalizeAvatarStyle} from '../utils/avatarStyle';
import {
  sanitizeHexColor,
  sanitizeText,
  sanitizeWebsiteUrl,
} from '../utils/sanitization';

const knownPersistedCardIds = new Set<string>();
const knownPersistedLogoIds = new Set<string>();
const knownPersistedAvatarIds = new Set<string>();
const inFlightProfileEnsure = new Map<string, Promise<UserProfileData>>();
const LIBRARY_STORAGE_PREFIX = 'card_atelier_library_v2_';
const PENDING_BIZ_PREFIX = 'card_atelier_pending_biz_';
const PENDING_SIGNUP_PREFIX = 'card_atelier_pending_signup_';
const SAFE_LOGO_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_CLOUD_LOGO_LENGTH = 90_000;

export interface PendingSignupData {
  displayName: string;
  businessName: string;
}

function normalizeEmailKey(email?: string | null): string {
  return (email ?? '').trim().toLowerCase();
}

export function savePendingSignupData(
  email: string,
  displayName: string,
  businessName: string,
): void {
  const emailKey = normalizeEmailKey(email);
  if (!emailKey) return;
  try {
    const payload: PendingSignupData = {
      displayName: sanitizeText(displayName.trim(), 80),
      businessName: sanitizeText(businessName.trim(), 80),
    };
    window.sessionStorage.setItem(
      `${PENDING_SIGNUP_PREFIX}${emailKey}`,
      JSON.stringify(payload),
    );
  } catch {
    // Ignore storage errors cleanly
  }
}

export function peekPendingSignupData(
  email?: string | null,
): PendingSignupData | null {
  const emailKey = normalizeEmailKey(email);
  if (!emailKey) return null;
  try {
    const raw = window.sessionStorage.getItem(
      `${PENDING_SIGNUP_PREFIX}${emailKey}`,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSignupData>;
    return {
      displayName:
        typeof parsed.displayName === 'string' ? parsed.displayName : '',
      businessName:
        typeof parsed.businessName === 'string' ? parsed.businessName : '',
    };
  } catch {
    return null;
  }
}

function consumePendingSignupData(
  email?: string | null,
): PendingSignupData | null {
  const data = peekPendingSignupData(email);
  clearPendingSignupData(email);
  return data;
}

function clearPendingSignupData(email?: string | null): void {
  try {
    const emailKey = normalizeEmailKey(email);
    if (emailKey) {
      window.sessionStorage.removeItem(`${PENDING_SIGNUP_PREFIX}${emailKey}`);
      return;
    }
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(PENDING_SIGNUP_PREFIX)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

function savePendingBusinessName(uid: string, businessName: string): void {
  if (!businessName) return;
  try {
    window.sessionStorage.setItem(`${PENDING_BIZ_PREFIX}${uid}`, businessName);
  } catch {
    // Ignore storage errors cleanly
  }
}

export function peekPendingBusinessName(
  uid?: string | null,
  email?: string | null,
): string {
  try {
    if (uid) {
      const byUid = window.sessionStorage.getItem(`${PENDING_BIZ_PREFIX}${uid}`);
      if (byUid) return byUid;
    }
  } catch {
    // Ignore storage errors cleanly
  }
  return peekPendingSignupData(email)?.businessName ?? '';
}

function consumePendingBusinessName(
  uid: string,
  email?: string | null,
): string {
  const pendingSignup = consumePendingSignupData(email);
  try {
    const key = `${PENDING_BIZ_PREFIX}${uid}`;
    const value = window.sessionStorage.getItem(key) ?? '';
    if (value) {
      window.sessionStorage.removeItem(key);
    }
    return value || pendingSignup?.businessName || '';
  } catch {
    return pendingSignup?.businessName ?? '';
  }
}

function clearPendingBusinessName(uid?: string): void {
  try {
    if (uid) {
      window.sessionStorage.removeItem(`${PENDING_BIZ_PREFIX}${uid}`);
      return;
    }
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(PENDING_BIZ_PREFIX)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

/**
 * Resolves the best human-readable name for a signed-in user across profile state,
 * Firebase Auth displayName, pending signup form data, and email prefix.
 */
export function resolveUserDisplayName(
  user: User | null,
  profile?: UserProfileData | null,
): string {
  const profileName = profile?.displayName?.trim() ?? '';
  if (profileName && profileName.toLowerCase() !== 'user') {
    return profileName;
  }
  const authName = user?.displayName?.trim() ?? '';
  if (authName && authName.toLowerCase() !== 'user') {
    return authName;
  }
  const pendingName = peekPendingSignupData(user?.email)?.displayName?.trim() ?? '';
  if (pendingName && pendingName.toLowerCase() !== 'user') {
    return pendingName;
  }
  const emailPrefix = user?.email?.split('@')[0]?.trim() ?? '';
  if (emailPrefix) {
    return sanitizeText(emailPrefix, 80).trim();
  }
  return profileName || authName || '';
}

const VALID_DIMENSIONS = new Set([
  'eu-standard',
  'us-standard',
  'jp-standard',
  'square-modern',
]);
const VALID_LAYOUTS = new Set([
  'minimal-split',
  'architectural',
  'centered-editorial',
  'executive-column',
]);
const VALID_FONTS = new Set([
  'jakarta-dm',
  'outfit-jakarta',
  'cormorant-dm',
  'playfair-inter',
  'space-dm',
  'merriweather-jakarta',
  'jetbrains-inter',
  'space-jetbrains',
]);
const VALID_EMBLEMS = new Set(['aperture', 'prism', 'monolith', 'lattice']);
const VALID_SHORTCUT_KINDS = new Set<LinkShortcutKind>([
  'linkedin',
  'github',
  'portfolio',
  'booking',
  'whatsapp',
  'custom',
]);
const VALID_NFC_ACTIONS = new Set<NfcTapAction>([
  'vcard',
  'website',
  'shortcut',
]);

export function clearUserLocalStorage(uid?: string, email?: string | null): void {
  clearPendingBusinessName(uid);
  clearPendingSignupData(email);
  try {
    window.localStorage.removeItem('card_atelier_library_v2');
    if (uid) {
      window.localStorage.removeItem(`${LIBRARY_STORAGE_PREFIX}${uid}`);
    } else {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const key = window.localStorage.key(i);
        if (key?.startsWith(LIBRARY_STORAGE_PREFIX)) {
          window.localStorage.removeItem(key);
        }
      }
    }
  } catch {
    // Ignore storage removal errors
  }
}

function normalizeCardDataForFirestore(card: CardDesignConfig) {
  return {
    fullName: sanitizeText(card.data.fullName, 60),
    primaryRole: sanitizeText(card.data.primaryRole, 60),
    secondaryRole: sanitizeText(card.data.secondaryRole, 60),
    companyName: sanitizeText(card.data.companyName, 50),
    companyTagline: sanitizeText(card.data.companyTagline, 70),
    phone: sanitizeText(card.data.phone, 50),
    email: sanitizeText(card.data.email, 80),
    location: sanitizeText(card.data.location, 60),
    website: sanitizeText(card.data.website, 80),
  };
}

function normalizeCustomPaletteForFirestore(palette: ColorPalette) {
  return {
    id: sanitizeText(palette.id, 40),
    name: sanitizeText(palette.name, 60),
    description: sanitizeText(palette.description, 140),
    primary: sanitizeText(palette.primary, 16),
    secondary: sanitizeText(palette.secondary, 16),
    mutedText: sanitizeText(palette.mutedText, 16),
    gradientStart: sanitizeText(palette.gradientStart, 16),
    gradientEnd: sanitizeText(palette.gradientEnd, 16),
    borderColor: sanitizeText(palette.borderColor, 16),
    backGradientStart: sanitizeText(palette.backGradientStart, 16),
    backGradientEnd: sanitizeText(palette.backGradientEnd, 16),
    backText: sanitizeText(palette.backText, 16),
    backMutedText: sanitizeText(palette.backMutedText, 16),
    contrastRatio: sanitizeText(palette.contrastRatio, 16),
    ...(typeof palette.isDarkFront === 'boolean'
      ? {isDarkFront: palette.isDarkFront}
      : {}),
  };
}

function sanitizeCardId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `card-${Date.now()}`;
}

function sanitizeShortcutId(rawId: unknown, index: number): string {
  const cleaned = String(rawId ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 64);
  return cleaned || `lnk-${index + 1}`;
}

function normalizeLinkShortcutsForFirestore(
  shortcuts?: CardLinkShortcut[],
): CardLinkShortcut[] {
  if (!Array.isArray(shortcuts)) return [];
  const normalized: CardLinkShortcut[] = [];
  for (
    let i = 0;
    i < shortcuts.length && normalized.length < MAX_LINK_SHORTCUTS;
    i += 1
  ) {
    const item = shortcuts[i];
    if (!item || typeof item !== 'object') continue;
    const safeLabel = sanitizeText(String(item.label ?? ''), 32).trim();
    const safeUrl = sanitizeWebsiteUrl(String(item.url ?? ''));
    if (!safeLabel || !safeUrl) continue;
    const safeKind: LinkShortcutKind = VALID_SHORTCUT_KINDS.has(item.kind)
      ? item.kind
      : 'custom';
    normalized.push({
      id: sanitizeShortcutId(item.id, i),
      label: safeLabel,
      url: safeUrl.slice(0, 200),
      kind: safeKind,
    });
  }
  return normalized;
}

function normalizeNfcConfigForFirestore(nfc?: Partial<NfcConfig>): NfcConfig {
  const source = nfc ?? DEFAULT_NFC_CONFIG;
  const safeAction: NfcTapAction =
    source.tapAction && VALID_NFC_ACTIONS.has(source.tapAction)
      ? source.tapAction
      : 'vcard';
  const rawPrimaryId =
    typeof source.primaryShortcutId === 'string'
      ? source.primaryShortcutId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64)
      : '';

  return {
    enabled: source.enabled !== false,
    tapInstruction: sanitizeText(
      String(source.tapInstruction ?? DEFAULT_NFC_CONFIG.tapInstruction),
      60,
    ),
    tapAction: safeAction,
    showBadgeOnBack: source.showBadgeOnBack !== false,
    ...(rawPrimaryId ? {primaryShortcutId: rawPrimaryId} : {}),
  };
}

export function formatFirebaseAuthError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as {code?: string}).code);
    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Try signing in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password should be at least 8 characters long.';
      case 'auth/missing-password':
        return 'Please enter your password.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Please check your credentials.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Contact support for assistance.';
      case 'auth/popup-closed-by-user':
        return 'Sign-in popup was closed before completing.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method).';
      case 'auth/network-request-failed':
        return 'Network connection interrupted while reaching authentication servers. Please try again.';
      case 'auth/requires-recent-login':
        return 'For security, please re-authenticate before deleting your account.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment before trying again.';
      default:
        return 'Authentication could not be completed. Please try again.';
    }
  }
  return error instanceof Error ? error.message : 'Authentication error.';
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signUpWithEmail(
  displayName: string,
  businessName: string,
  email: string,
  password: string,
): Promise<User> {
  const safeName = sanitizeText(displayName.trim(), 80) || 'User';
  const safeBusiness = sanitizeText(businessName.trim(), 80);
  // Save before creating the Auth user so onAuthStateChanged reads the real name immediately
  savePendingSignupData(email, safeName, safeBusiness);
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );
  } catch (error) {
    clearPendingSignupData(email);
    throw error;
  }
  await updateProfile(credential.user, {displayName: safeName});
  if (safeBusiness) {
    savePendingBusinessName(credential.user.uid, safeBusiness);
  }
  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Allow user to resend verification link from Account Settings if throttled
  }
  if (credential.user.emailVerified) {
    await credential.user.getIdToken(true);
    await ensureUserProfile(credential.user, safeBusiness);
  }
  return credential.user;
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<User> {
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );
  if (credential.user.emailVerified) {
    await ensureUserProfile(credential.user);
  }
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email;
  knownPersistedCardIds.clear();
  knownPersistedLogoIds.clear();
  knownPersistedAvatarIds.clear();
  inFlightProfileEnsure.clear();
  clearUserLocalStorage(uid, email);
  await signOut(auth);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) return;
  await sendEmailVerification(auth.currentUser);
}

/**
 * Reloads the authenticated Firebase user and refreshes their JWT ID token when
 * email verification completes so Firestore security rules authorize writes immediately.
 */
export async function refreshCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  if (auth.currentUser.emailVerified) {
    await auth.currentUser.getIdToken(true);
    await ensureUserProfile(auth.currentUser);
  }
  return auth.currentUser;
}

export function ensureUserProfile(
  user: User,
  businessName?: string,
): Promise<UserProfileData> {
  const existingTask = inFlightProfileEnsure.get(user.uid);
  if (existingTask) {
    return existingTask;
  }

  const task = (async (): Promise<UserProfileData> => {
    const path = `users/${user.uid}`;
    const docRef = doc(db, 'users', user.uid);
    let currentOp = OperationType.GET;
    try {
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const pendingBusiness = peekPendingBusinessName(user.uid, user.email);
        const pendingName = peekPendingSignupData(user.email)?.displayName ?? '';
        consumePendingBusinessName(user.uid, user.email);
        const data = snap.data();
        const storedName = String(data.displayName ?? '').trim();
        const resolvedName =
          storedName && storedName.toLowerCase() !== 'user'
            ? storedName
            : sanitizeText(user.displayName ?? pendingName, 80).trim() ||
              sanitizeText(user.email?.split('@')[0] ?? 'User', 80) ||
              'User';
        const storedBusiness = String(data.businessName ?? '').trim();
        return {
          uid: String(data.uid ?? user.uid),
          displayName: resolvedName,
          businessName: storedBusiness || pendingBusiness,
          email: String(data.email ?? user.email ?? ''),
        };
      }

      const pendingSignup = peekPendingSignupData(user.email);
      const displayName =
        sanitizeText(user.displayName ?? '', 80).trim() ||
        sanitizeText(pendingSignup?.displayName ?? '', 80).trim() ||
        sanitizeText(user.email?.split('@')[0] ?? 'User', 80) ||
        'User';
      const safeEmail = sanitizeText(user.email ?? '', 120);
      const pendingBusiness = user.emailVerified
        ? consumePendingBusinessName(user.uid, user.email)
        : peekPendingBusinessName(user.uid, user.email);
      const safeBusiness = sanitizeText(businessName ?? pendingBusiness, 80);

      if (user.emailVerified) {
        currentOp = OperationType.WRITE;
        await setDoc(docRef, {
          uid: user.uid,
          displayName,
          businessName: safeBusiness,
          email: safeEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return {
        uid: user.uid,
        displayName,
        businessName: safeBusiness,
        email: safeEmail,
      };
    } catch (error) {
      handleFirestoreError(error, currentOp, path);
    } finally {
      inFlightProfileEnsure.delete(user.uid);
    }
  })();

  inFlightProfileEnsure.set(user.uid, task);
  return task;
}

export async function updateUserAccountProfile(
  user: User,
  displayName: string,
  businessName: string,
): Promise<UserProfileData> {
  const safeName = sanitizeText(displayName.trim(), 80) || 'User';
  const safeBusiness = sanitizeText(businessName.trim(), 80);
  const safeEmail = sanitizeText(user.email ?? '', 120);

  await updateProfile(user, {displayName: safeName});

  if (!user.emailVerified) {
    savePendingSignupData(user.email ?? '', safeName, safeBusiness);
    if (safeBusiness) {
      savePendingBusinessName(user.uid, safeBusiness);
    }
    return {
      uid: user.uid,
      displayName: safeName,
      businessName: safeBusiness,
      email: safeEmail,
    };
  }

  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      const existingData = existing.data();
      const updatePayload: Record<string, unknown> = {
        displayName: safeName,
        businessName: safeBusiness,
        email: safeEmail,
        updatedAt: serverTimestamp(),
      };
      if ('emailNotificationsEnabled' in existingData) {
        updatePayload.emailNotificationsEnabled = deleteField();
      }
      await updateDoc(docRef, updatePayload);
    } else {
      await setDoc(docRef, {
        uid: user.uid,
        displayName: safeName,
        businessName: safeBusiness,
        email: safeEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      uid: user.uid,
      displayName: safeName,
      businessName: safeBusiness,
      email: safeEmail,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserCards(uid: string): Promise<CardDesignConfig[]> {
  const path = 'cards';
  try {
    const cardsQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snapshot = await getDocs(cardsQuery);
    const items: CardDesignConfig[] = snapshot.docs.map((docSnap) => {
      knownPersistedCardIds.add(docSnap.id);
      const raw = docSnap.data();
      const updatedTs =
        raw.updatedAt instanceof Timestamp
          ? raw.updatedAt.toDate().toISOString()
          : new Date().toISOString();
      const createdTs =
        raw.createdAt instanceof Timestamp
          ? raw.createdAt.toDate().toISOString()
          : updatedTs;

      const rawPalette = raw.customPalette as Partial<ColorPalette> | undefined;
      const sanitizedCustomPalette: ColorPalette | undefined = rawPalette
        ? {
            id: sanitizeText(String(rawPalette.id ?? 'custom'), 40),
            name: sanitizeText(String(rawPalette.name ?? 'Custom Palette'), 60),
            description: sanitizeText(String(rawPalette.description ?? ''), 140),
            primary: sanitizeHexColor(String(rawPalette.primary ?? '#1E2D2A'), '#1E2D2A'),
            secondary: sanitizeHexColor(String(rawPalette.secondary ?? '#5D7D74'), '#5D7D74'),
            mutedText: sanitizeHexColor(String(rawPalette.mutedText ?? '#51605C'), '#51605C'),
            gradientStart: sanitizeHexColor(String(rawPalette.gradientStart ?? '#FCFDFC'), '#FCFDFC'),
            gradientEnd: sanitizeHexColor(String(rawPalette.gradientEnd ?? '#EDF2EF'), '#EDF2EF'),
            borderColor: sanitizeHexColor(String(rawPalette.borderColor ?? '#D6E0DC'), '#D6E0DC'),
            backGradientStart: sanitizeHexColor(String(rawPalette.backGradientStart ?? '#1E2D2A'), '#1E2D2A'),
            backGradientEnd: sanitizeHexColor(String(rawPalette.backGradientEnd ?? '#2A3F3A'), '#2A3F3A'),
            backText: sanitizeHexColor(String(rawPalette.backText ?? '#F4F7F5'), '#F4F7F5'),
            backMutedText: sanitizeHexColor(String(rawPalette.backMutedText ?? '#ADC2BB'), '#ADC2BB'),
            contrastRatio: sanitizeText(String(rawPalette.contrastRatio ?? '12.0:1'), 16),
            ...(typeof rawPalette.isDarkFront === 'boolean'
              ? {isDarkFront: rawPalette.isDarkFront}
              : {}),
          }
        : undefined;

      const dimensionId = VALID_DIMENSIONS.has(String(raw.dimensionId))
        ? String(raw.dimensionId)
        : 'eu-standard';
      const layoutId = VALID_LAYOUTS.has(String(raw.layoutId))
        ? (raw.layoutId as CardDesignConfig['layoutId'])
        : 'minimal-split';
      const fontPairingId = VALID_FONTS.has(String(raw.fontPairingId))
        ? (raw.fontPairingId as CardDesignConfig['fontPairingId'])
        : 'jakarta-dm';
      const emblemId = VALID_EMBLEMS.has(String(raw.emblemId))
        ? (raw.emblemId as CardDesignConfig['emblemId'])
        : 'aperture';

      const nfcConfig = normalizeNfcConfigForFirestore(
        raw.nfcConfig && typeof raw.nfcConfig === 'object'
          ? (raw.nfcConfig as Partial<NfcConfig>)
          : undefined,
      );
      const linkShortcuts = normalizeLinkShortcutsForFirestore(
        Array.isArray(raw.linkShortcuts)
          ? (raw.linkShortcuts as CardLinkShortcut[])
          : undefined,
      );

      return {
        id: sanitizeCardId(String(raw.id ?? docSnap.id)),
        ownerId: String(raw.ownerId ?? uid),
        title: sanitizeText(String(raw.title ?? raw.data?.fullName ?? 'Untitled Card'), 100),
        sourceType: raw.sourceType === 'redesigned' ? 'redesigned' : 'created',
        updatedAt: updatedTs,
        createdAt: createdTs,
        data: {
          fullName: sanitizeText(String(raw.data?.fullName ?? ''), 60),
          primaryRole: sanitizeText(String(raw.data?.primaryRole ?? ''), 60),
          secondaryRole: sanitizeText(String(raw.data?.secondaryRole ?? ''), 60),
          companyName: sanitizeText(String(raw.data?.companyName ?? ''), 50),
          companyTagline: sanitizeText(String(raw.data?.companyTagline ?? ''), 70),
          phone: sanitizeText(String(raw.data?.phone ?? ''), 50),
          email: sanitizeText(String(raw.data?.email ?? ''), 80),
          location: sanitizeText(String(raw.data?.location ?? ''), 60),
          website: sanitizeText(String(raw.data?.website ?? ''), 80),
        },
        paletteId: sanitizeText(String(raw.paletteId ?? 'slate-sage'), 40),
        useCustomPalette: Boolean(raw.useCustomPalette),
        customPalette: sanitizedCustomPalette,
        dimensionId,
        layoutId,
        fontPairingId,
        emblemId,
        backVariant: raw.backVariant === 'tonal' ? 'tonal' : 'inverse',
        includeQrOnBack: raw.includeQrOnBack !== false,
        qrMode: raw.qrMode === 'website' ? 'website' : 'vcard',
        subtleGradient: raw.subtleGradient !== false,
        nfcConfig,
        linkShortcuts,
        ...(raw.avatarStyle && typeof raw.avatarStyle === 'object'
          ? {avatarStyle: normalizeAvatarStyle(raw.avatarStyle as Partial<AvatarStyle>)}
          : {}),
      };
    });

    return items.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCardToFirestore(
  uid: string,
  card: CardDesignConfig,
): Promise<void> {
  const safeId = sanitizeCardId(card.id);
  const path = `cards/${safeId}`;
  const docRef = doc(db, 'cards', safeId);

  const safeTitle =
    sanitizeText(
      card.data.fullName || card.title || 'Untitled Card',
      100,
    ).trim() || 'Untitled Card';

  const baseFields: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    title: safeTitle,
    sourceType: card.sourceType === 'redesigned' ? 'redesigned' : 'created',
    data: normalizeCardDataForFirestore(card),
    paletteId: sanitizeText(card.paletteId, 40),
    useCustomPalette: Boolean(card.useCustomPalette),
    dimensionId: card.dimensionId,
    layoutId: card.layoutId,
    fontPairingId: card.fontPairingId,
    emblemId: card.emblemId,
    backVariant: card.backVariant,
    includeQrOnBack: Boolean(card.includeQrOnBack),
    qrMode: card.qrMode,
    subtleGradient: Boolean(card.subtleGradient),
    nfcConfig: normalizeNfcConfigForFirestore(card.nfcConfig),
    linkShortcuts: normalizeLinkShortcutsForFirestore(card.linkShortcuts),
    updatedAt: serverTimestamp(),
  };

  if (card.useCustomPalette && card.customPalette) {
    baseFields.customPalette = normalizeCustomPaletteForFirestore(
      card.customPalette,
    );
  }
  if (card.avatarStyle) {
    baseFields.avatarStyle = normalizeAvatarStyle(card.avatarStyle);
  }

  try {
    let existsInCloud = knownPersistedCardIds.has(safeId);
    if (!existsInCloud) {
      const existingSnap = await getDoc(docRef);
      existsInCloud = existingSnap.exists();
    }

    if (existsInCloud) {
      const updatePayload: Record<string, unknown> = {
        title: baseFields.title,
        sourceType: baseFields.sourceType,
        data: baseFields.data,
        paletteId: baseFields.paletteId,
        useCustomPalette: baseFields.useCustomPalette,
        dimensionId: baseFields.dimensionId,
        layoutId: baseFields.layoutId,
        fontPairingId: baseFields.fontPairingId,
        emblemId: baseFields.emblemId,
        backVariant: baseFields.backVariant,
        includeQrOnBack: baseFields.includeQrOnBack,
        qrMode: baseFields.qrMode,
        subtleGradient: baseFields.subtleGradient,
        nfcConfig: baseFields.nfcConfig,
        linkShortcuts: baseFields.linkShortcuts,
        updatedAt: serverTimestamp(),
      };
      if (baseFields.customPalette) {
        updatePayload.customPalette = baseFields.customPalette;
      }
      if (baseFields.avatarStyle) {
        updatePayload.avatarStyle = baseFields.avatarStyle;
      }
      await updateDoc(docRef, updatePayload);
      knownPersistedCardIds.add(safeId);
    } else {
      await setDoc(docRef, {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
      knownPersistedCardIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserCardLogos(
  uid: string,
): Promise<Map<string, string>> {
  const path = 'cardLogos';
  try {
    const logosQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snapshot = await getDocs(logosQuery);
    const map = new Map<string, string>();
    snapshot.docs.forEach((docSnap) => {
      const raw = docSnap.data();
      const cardId = sanitizeCardId(String(raw.cardId ?? docSnap.id));
      const dataUrl = typeof raw.dataUrl === 'string' ? raw.dataUrl : '';
      if (
        dataUrl.length >= 30 &&
        dataUrl.length <= MAX_CLOUD_LOGO_LENGTH &&
        SAFE_LOGO_DATA_URL_REGEX.test(dataUrl)
      ) {
        knownPersistedLogoIds.add(cardId);
        map.set(cardId, dataUrl);
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCardLogoToFirestore(
  uid: string,
  cardId: string,
  dataUrl: string,
): Promise<void> {
  if (
    dataUrl.length < 30 ||
    dataUrl.length > MAX_CLOUD_LOGO_LENGTH ||
    !SAFE_LOGO_DATA_URL_REGEX.test(dataUrl)
  ) {
    throw new Error('Custom logo exceeds the supported format or size for cloud sync.');
  }

  const safeId = sanitizeCardId(cardId);
  const path = `cardLogos/${safeId}`;
  const docRef = doc(db, 'cardLogos', safeId);

  try {
    let existsInCloud = knownPersistedLogoIds.has(safeId);
    if (!existsInCloud) {
      const snap = await getDoc(docRef);
      existsInCloud = snap.exists();
    }

    if (existsInCloud) {
      await updateDoc(docRef, {
        dataUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        cardId: safeId,
        ownerId: uid,
        dataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    knownPersistedLogoIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCardLogoFromFirestore(
  cardId: string,
): Promise<void> {
  const safeId = sanitizeCardId(cardId);
  const path = `cardLogos/${safeId}`;
  const docRef = doc(db, 'cardLogos', safeId);

  try {
    if (!knownPersistedLogoIds.has(safeId)) {
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        return;
      }
    }
    await deleteDoc(docRef);
    knownPersistedLogoIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCardAvatars(
  uid: string,
): Promise<Map<string, string>> {
  const path = 'cardAvatars';
  try {
    const avatarsQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snapshot = await getDocs(avatarsQuery);
    const map = new Map<string, string>();
    snapshot.docs.forEach((docSnap) => {
      const raw = docSnap.data();
      const cardId = sanitizeCardId(String(raw.cardId ?? docSnap.id));
      const dataUrl = typeof raw.dataUrl === 'string' ? raw.dataUrl : '';
      if (
        dataUrl.length >= 30 &&
        dataUrl.length <= MAX_CLOUD_LOGO_LENGTH &&
        SAFE_LOGO_DATA_URL_REGEX.test(dataUrl)
      ) {
        knownPersistedAvatarIds.add(cardId);
        map.set(cardId, dataUrl);
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCardAvatarToFirestore(
  uid: string,
  cardId: string,
  dataUrl: string,
): Promise<void> {
  if (
    dataUrl.length < 30 ||
    dataUrl.length > MAX_CLOUD_LOGO_LENGTH ||
    !SAFE_LOGO_DATA_URL_REGEX.test(dataUrl)
  ) {
    throw new Error('Profile portrait exceeds the supported format or size for cloud sync.');
  }

  const safeId = sanitizeCardId(cardId);
  const path = `cardAvatars/${safeId}`;
  const docRef = doc(db, 'cardAvatars', safeId);

  try {
    let existsInCloud = knownPersistedAvatarIds.has(safeId);
    if (!existsInCloud) {
      const snap = await getDoc(docRef);
      existsInCloud = snap.exists();
    }

    if (existsInCloud) {
      await updateDoc(docRef, {
        dataUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        cardId: safeId,
        ownerId: uid,
        dataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    knownPersistedAvatarIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCardAvatarFromFirestore(
  cardId: string,
): Promise<void> {
  const safeId = sanitizeCardId(cardId);
  const path = `cardAvatars/${safeId}`;
  const docRef = doc(db, 'cardAvatars', safeId);

  try {
    if (!knownPersistedAvatarIds.has(safeId)) {
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        return;
      }
    }
    await deleteDoc(docRef);
    knownPersistedAvatarIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteCardFromFirestore(cardId: string): Promise<void> {
  const safeId = sanitizeCardId(cardId);
  const path = `cards/${safeId}`;
  try {
    await deleteDoc(doc(db, 'cards', safeId));
    knownPersistedCardIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  try {
    await deleteCardLogoFromFirestore(safeId);
  } catch {
    // Best-effort logo cleanup should not block card deletion confirmation
  }
  try {
    await deleteCardAvatarFromFirestore(safeId);
  } catch {
    // Best-effort avatar cleanup should not block card deletion confirmation
  }
}

export async function fetchUserFeedback(
  uid: string,
): Promise<UserFeedbackRecord[]> {
  const path = 'feedback';
  try {
    const feedbackQuery = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(20),
    );
    const snapshot = await getDocs(feedbackQuery);
    const items: UserFeedbackRecord[] = snapshot.docs.map((docSnap) => {
      const raw = docSnap.data();
      const createdAt =
        raw.createdAt instanceof Timestamp
          ? raw.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return {
        id: sanitizeCardId(String(raw.id ?? docSnap.id)),
        ownerId: String(raw.ownerId ?? uid),
        fullName: sanitizeText(String(raw.fullName ?? ''), 80),
        email: sanitizeText(String(raw.email ?? ''), 120),
        companyName: sanitizeText(String(raw.companyName ?? ''), 80),
        message: sanitizeText(String(raw.message ?? ''), 1000),
        createdAt,
      };
    });
    return items.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitUserFeedback(
  uid: string,
  input: UserFeedbackInput,
): Promise<UserFeedbackRecord> {
  const safeName = sanitizeText(input.fullName.trim(), 80).trim();
  const safeEmail = sanitizeText(input.email.trim(), 120).trim();
  const safeCompany = sanitizeText(input.companyName.trim(), 80).trim();
  const safeMessage = sanitizeText(input.message.trim(), 1000).trim();

  if (!safeName) {
    throw new Error('Please enter your full name.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (safeMessage.length < 5) {
    throw new Error('Please enter a feedback message of at least 5 characters.');
  }

  const safeId = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `feedback/${safeId}`;

  try {
    await setDoc(doc(db, 'feedback', safeId), {
      id: safeId,
      ownerId: uid,
      fullName: safeName,
      email: safeEmail,
      companyName: safeCompany,
      message: safeMessage,
      createdAt: serverTimestamp(),
    });
    return {
      id: safeId,
      ownerId: uid,
      fullName: safeName,
      email: safeEmail,
      companyName: safeCompany,
      message: safeMessage,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserFeedback(feedbackId: string): Promise<void> {
  const safeId = sanitizeCardId(feedbackId);
  const path = `feedback/${safeId}`;
  try {
    await deleteDoc(doc(db, 'feedback', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Permanently deletes the user's Firestore data (all owned cards, feedback, and profile),
 * wipes browser caches, and deletes the Firebase Authentication account.
 * Performs re-authentication BEFORE deleting Firestore documents so cancelled
 * or invalid re-authentication never causes partial data loss.
 */
export async function deleteUserAccount(
  user: User,
  passwordForReauth?: string,
): Promise<void> {
  const hasPasswordProvider = user.providerData.some(
    (p) => p.providerId === 'password',
  );
  const hasGoogleProvider = user.providerData.some(
    (p) => p.providerId === 'google.com',
  );

  // Step 1: Ensure recent authentication prior to mutating Firestore records
  if (hasPasswordProvider && user.email) {
    if (!passwordForReauth) {
      throw new Error('Please enter your current password to confirm account deletion.');
    }
    const credential = EmailAuthProvider.credential(user.email, passwordForReauth);
    await reauthenticateWithCredential(user, credential);
  } else if (hasGoogleProvider) {
    const lastSignInMs = user.metadata.lastSignInTime
      ? Date.parse(user.metadata.lastSignInTime)
      : 0;
    const sessionAgeMs = Date.now() - lastSignInMs;
    if (!lastSignInMs || sessionAgeMs > 180_000) {
      await reauthenticateWithPopup(user, googleProvider);
    }
  }

  // Step 2: Purge all Firestore records owned by the user while auth token is still valid
  if (user.emailVerified) {
    const ownerCollections = ['cards', 'cardLogos', 'cardAvatars', 'publicCards', 'feedback'] as const;
    for (const colName of ownerCollections) {
      const colRef = collection(db, colName);
      let hasMore = true;
      while (hasMore) {
        let snapshot;
        try {
          snapshot = await getDocs(
            query(colRef, where('ownerId', '==', user.uid), limit(100)),
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, colName);
        }

        if (snapshot.empty) {
          hasMore = false;
          break;
        }

        const batch = writeBatch(db);
        snapshot.docs.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, colName);
        }
        hasMore = snapshot.size === 100;
      }
    }

    const userDocPath = `users/${user.uid}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, userDocPath);
    }
  }

  // Step 3: Clear all in-memory tracking & browser-local user data before deleting auth user
  knownPersistedCardIds.clear();
  knownPersistedLogoIds.clear();
  knownPersistedAvatarIds.clear();
  inFlightProfileEnsure.clear();
  clearUserLocalStorage(user.uid, user.email);

  // Step 4: Permanently remove Firebase Auth account
  try {
    await deleteUser(user);
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      String((error as {code?: string}).code) === 'auth/requires-recent-login' &&
      hasGoogleProvider
    ) {
      await reauthenticateWithPopup(user, googleProvider);
      await deleteUser(user);
      return;
    }
    throw error;
  }
}

/**
 * Generates a readable, collision-resistant public shareId slug from a card's name.
 */
export function generateShareId(fullName: string): string {
  const base = fullName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base || 'card'}-${suffix}`;
}

const RESERVED_PUBLIC_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'signin',
  'signup',
  'studio',
  'redesign',
  'library',
  'print',
  'card',
  'cards',
  'public',
  'account',
]);

/**
 * Normalizes a user-chosen public card slug into lowercase URL-safe characters.
 */
export function sanitizePublicSlug(rawId: string): string {
  return rawId
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function sanitizeShareId(rawId: string): string {
  return sanitizePublicSlug(rawId);
}

/**
 * Checks whether a desired public card slug is valid and available without
 * exposing owner identifiers or document contents.
 */
export async function checkPublicSlugAvailable(
  rawSlug: string,
  currentShareId?: string,
): Promise<boolean> {
  const slug = sanitizePublicSlug(rawSlug);
  if (slug.length < 3 || slug.length > 80 || RESERVED_PUBLIC_SLUGS.has(slug)) {
    return false;
  }
  if (currentShareId && slug === sanitizePublicSlug(currentShareId)) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'publicCards', slug));
    return !snap.exists();
  } catch {
    return false;
  }
}

function mapRawToPublicCard(
  shareId: string,
  raw: Record<string, unknown>,
): CardDesignConfig {
  const updatedTs =
    raw.updatedAt instanceof Timestamp
      ? raw.updatedAt.toDate().toISOString()
      : new Date().toISOString();
  const publishedTs =
    raw.publishedAt instanceof Timestamp
      ? raw.publishedAt.toDate().toISOString()
      : updatedTs;

  const rawData =
    raw.data && typeof raw.data === 'object'
      ? (raw.data as Record<string, unknown>)
      : {};
  const rawPalette = raw.customPalette as Partial<ColorPalette> | undefined;
  const sanitizedCustomPalette: ColorPalette | undefined = rawPalette
    ? {
        id: sanitizeText(String(rawPalette.id ?? 'custom'), 40),
        name: sanitizeText(String(rawPalette.name ?? 'Custom Palette'), 60),
        description: sanitizeText(String(rawPalette.description ?? ''), 140),
        primary: sanitizeHexColor(String(rawPalette.primary ?? '#1E2D2A'), '#1E2D2A'),
        secondary: sanitizeHexColor(String(rawPalette.secondary ?? '#5D7D74'), '#5D7D74'),
        mutedText: sanitizeHexColor(String(rawPalette.mutedText ?? '#51605C'), '#51605C'),
        gradientStart: sanitizeHexColor(String(rawPalette.gradientStart ?? '#FCFDFC'), '#FCFDFC'),
        gradientEnd: sanitizeHexColor(String(rawPalette.gradientEnd ?? '#EDF2EF'), '#EDF2EF'),
        borderColor: sanitizeHexColor(String(rawPalette.borderColor ?? '#D6E0DC'), '#D6E0DC'),
        backGradientStart: sanitizeHexColor(String(rawPalette.backGradientStart ?? '#1E2D2A'), '#1E2D2A'),
        backGradientEnd: sanitizeHexColor(String(rawPalette.backGradientEnd ?? '#2A3F3A'), '#2A3F3A'),
        backText: sanitizeHexColor(String(rawPalette.backText ?? '#F4F7F5'), '#F4F7F5'),
        backMutedText: sanitizeHexColor(String(rawPalette.backMutedText ?? '#ADC2BB'), '#ADC2BB'),
        contrastRatio: sanitizeText(String(rawPalette.contrastRatio ?? '12.0:1'), 16),
        ...(typeof rawPalette.isDarkFront === 'boolean'
          ? {isDarkFront: rawPalette.isDarkFront}
          : {}),
      }
    : undefined;

  const dimensionId = VALID_DIMENSIONS.has(String(raw.dimensionId))
    ? String(raw.dimensionId)
    : 'eu-standard';
  const layoutId = VALID_LAYOUTS.has(String(raw.layoutId))
    ? (raw.layoutId as CardDesignConfig['layoutId'])
    : 'minimal-split';
  const fontPairingId = VALID_FONTS.has(String(raw.fontPairingId))
    ? (raw.fontPairingId as CardDesignConfig['fontPairingId'])
    : 'jakarta-dm';
  const emblemId = VALID_EMBLEMS.has(String(raw.emblemId))
    ? (raw.emblemId as CardDesignConfig['emblemId'])
    : 'aperture';
  const logoDataUrl =
    typeof raw.logoDataUrl === 'string' &&
    raw.logoDataUrl.length >= 30 &&
    raw.logoDataUrl.length <= MAX_CLOUD_LOGO_LENGTH &&
    SAFE_LOGO_DATA_URL_REGEX.test(raw.logoDataUrl)
      ? raw.logoDataUrl
      : undefined;
  const avatarDataUrl =
    typeof raw.avatarDataUrl === 'string' &&
    raw.avatarDataUrl.length >= 30 &&
    raw.avatarDataUrl.length <= MAX_CLOUD_LOGO_LENGTH &&
    SAFE_LOGO_DATA_URL_REGEX.test(raw.avatarDataUrl)
      ? raw.avatarDataUrl
      : undefined;
  const avatarStyle =
    raw.avatarStyle && typeof raw.avatarStyle === 'object'
      ? normalizeAvatarStyle(raw.avatarStyle as Partial<AvatarStyle>)
      : undefined;

  return {
    id: sanitizeCardId(String(raw.cardId ?? shareId)),
    title: sanitizeText(String(rawData.fullName ?? 'Digital Card'), 100),
    sourceType: 'created',
    createdAt: publishedTs,
    updatedAt: updatedTs,
    data: {
      fullName: sanitizeText(String(rawData.fullName ?? ''), 60),
      primaryRole: sanitizeText(String(rawData.primaryRole ?? ''), 60),
      secondaryRole: sanitizeText(String(rawData.secondaryRole ?? ''), 60),
      companyName: sanitizeText(String(rawData.companyName ?? ''), 50),
      companyTagline: sanitizeText(String(rawData.companyTagline ?? ''), 70),
      phone: sanitizeText(String(rawData.phone ?? ''), 50),
      email: sanitizeText(String(rawData.email ?? ''), 80),
      location: sanitizeText(String(rawData.location ?? ''), 60),
      website: sanitizeText(String(rawData.website ?? ''), 80),
    },
    paletteId: sanitizeText(String(raw.paletteId ?? 'slate-sage'), 40),
    useCustomPalette: Boolean(raw.useCustomPalette),
    customPalette: sanitizedCustomPalette,
    dimensionId,
    layoutId,
    fontPairingId,
    emblemId,
    customLogoDataUrl: logoDataUrl,
    customAvatarDataUrl: avatarDataUrl,
    ...(avatarStyle ? {avatarStyle} : {}),
    backVariant: raw.backVariant === 'tonal' ? 'tonal' : 'inverse',
    includeQrOnBack: raw.includeQrOnBack !== false,
    qrMode: raw.qrMode === 'website' ? 'website' : 'vcard',
    subtleGradient: raw.subtleGradient !== false,
    nfcConfig: normalizeNfcConfigForFirestore(
      raw.nfcConfig && typeof raw.nfcConfig === 'object'
        ? (raw.nfcConfig as Partial<NfcConfig>)
        : undefined,
    ),
    linkShortcuts: normalizeLinkShortcutsForFirestore(
      Array.isArray(raw.linkShortcuts)
        ? (raw.linkShortcuts as CardLinkShortcut[])
        : undefined,
    ),
  };
}

/**
 * Loads a single published digital business card by exact shareId (no auth required).
 */
export async function fetchPublicCardByShareId(
  shareId: string,
): Promise<CardDesignConfig | null> {
  const safeShareId = sanitizeShareId(shareId);
  if (safeShareId.length < 3 || safeShareId.length > 80) {
    return null;
  }
  const path = `publicCards/${safeShareId}`;
  try {
    const snap = await getDoc(doc(db, 'publicCards', safeShareId));
    if (!snap.exists()) {
      return null;
    }
    return mapRawToPublicCard(safeShareId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Returns a map of `cardId -> shareId` for all public cards owned by the signed-in user.
 */
export async function fetchUserPublicCardLinks(
  uid: string,
): Promise<Map<string, string>> {
  const path = 'publicCards';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snapshot = await getDocs(q);
    const map = new Map<string, string>();
    snapshot.docs.forEach((docSnap) => {
      const raw = docSnap.data();
      const cardId = typeof raw.cardId === 'string' ? sanitizeCardId(raw.cardId) : '';
      const shareId = sanitizeShareId(String(raw.shareId ?? docSnap.id));
      if (cardId && shareId.length >= 3) {
        map.set(cardId, shareId);
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Publishes, updates, or migrates an opt-in public digital business card snapshot
 * under `/publicCards/{shareId}`. When renaming a slug, creates the new doc before
 * removing the old doc so the live link never breaks on failure.
 */
export async function publishPublicCard(
  uid: string,
  card: CardDesignConfig,
  existingShareId?: string,
  desiredSlug?: string,
): Promise<string> {
  const safeCardId = sanitizeCardId(card.id);
  const sanitizedExisting = existingShareId
    ? sanitizeShareId(existingShareId)
    : undefined;
  const hasDesiredSlug =
    typeof desiredSlug === 'string' && desiredSlug.trim().length > 0;
  const safeShareId = hasDesiredSlug
    ? sanitizeShareId(desiredSlug)
    : sanitizedExisting || generateShareId(card.data.fullName || card.title);

  if (
    safeShareId.length < 3 ||
    safeShareId.length > 80 ||
    RESERVED_PUBLIC_SLUGS.has(safeShareId)
  ) {
    throw new Error('SLUG_INVALID');
  }

  const isRenaming = Boolean(
    sanitizedExisting && sanitizedExisting !== safeShareId,
  );

  const path = `publicCards/${safeShareId}`;
  const docRef = doc(db, 'publicCards', safeShareId);

  const safeLogo =
    card.customLogoDataUrl &&
    card.customLogoDataUrl.length >= 30 &&
    card.customLogoDataUrl.length <= MAX_CLOUD_LOGO_LENGTH &&
    SAFE_LOGO_DATA_URL_REGEX.test(card.customLogoDataUrl)
      ? card.customLogoDataUrl
      : undefined;

  const safeAvatar =
    card.customAvatarDataUrl &&
    card.customAvatarDataUrl.length >= 30 &&
    card.customAvatarDataUrl.length <= MAX_CLOUD_LOGO_LENGTH &&
    SAFE_LOGO_DATA_URL_REGEX.test(card.customAvatarDataUrl)
      ? card.customAvatarDataUrl
      : undefined;

  const safeAvatarStyle = card.avatarStyle
    ? normalizeAvatarStyle(card.avatarStyle)
    : undefined;

  const baseFields: Record<string, unknown> = {
    shareId: safeShareId,
    cardId: safeCardId,
    ownerId: uid,
    data: normalizeCardDataForFirestore(card),
    paletteId: sanitizeText(card.paletteId, 40),
    useCustomPalette: Boolean(card.useCustomPalette),
    dimensionId: card.dimensionId,
    layoutId: card.layoutId,
    fontPairingId: card.fontPairingId,
    emblemId: card.emblemId,
    backVariant: card.backVariant,
    includeQrOnBack: Boolean(card.includeQrOnBack),
    qrMode: card.qrMode,
    subtleGradient: Boolean(card.subtleGradient),
    nfcConfig: normalizeNfcConfigForFirestore(card.nfcConfig),
    linkShortcuts: normalizeLinkShortcutsForFirestore(card.linkShortcuts),
    updatedAt: serverTimestamp(),
  };

  if (card.useCustomPalette && card.customPalette) {
    baseFields.customPalette = normalizeCustomPaletteForFirestore(card.customPalette);
  }
  if (safeLogo) {
    baseFields.logoDataUrl = safeLogo;
  }
  if (safeAvatar) {
    baseFields.avatarDataUrl = safeAvatar;
  }
  if (safeAvatarStyle) {
    baseFields.avatarStyle = safeAvatarStyle;
  }

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      if (isRenaming || (!sanitizedExisting && hasDesiredSlug)) {
        throw new Error('SLUG_TAKEN');
      }
      const existingData = existingSnap.data();
      const updatePayload: Record<string, unknown> = {
        data: baseFields.data,
        paletteId: baseFields.paletteId,
        useCustomPalette: baseFields.useCustomPalette,
        dimensionId: baseFields.dimensionId,
        layoutId: baseFields.layoutId,
        fontPairingId: baseFields.fontPairingId,
        emblemId: baseFields.emblemId,
        backVariant: baseFields.backVariant,
        includeQrOnBack: baseFields.includeQrOnBack,
        qrMode: baseFields.qrMode,
        subtleGradient: baseFields.subtleGradient,
        nfcConfig: baseFields.nfcConfig,
        linkShortcuts: baseFields.linkShortcuts,
        updatedAt: serverTimestamp(),
      };
      if (baseFields.customPalette) {
        updatePayload.customPalette = baseFields.customPalette;
      } else if ('customPalette' in existingData) {
        updatePayload.customPalette = deleteField();
      }
      if (safeLogo) {
        updatePayload.logoDataUrl = safeLogo;
      } else if ('logoDataUrl' in existingData) {
        updatePayload.logoDataUrl = deleteField();
      }
      if (safeAvatar) {
        updatePayload.avatarDataUrl = safeAvatar;
      } else if ('avatarDataUrl' in existingData) {
        updatePayload.avatarDataUrl = deleteField();
      }
      if (safeAvatarStyle) {
        updatePayload.avatarStyle = safeAvatarStyle;
      }
      await updateDoc(docRef, updatePayload);
    } else {
      await setDoc(docRef, {
        ...baseFields,
        publishedAt: serverTimestamp(),
      });
    }

    if (isRenaming && sanitizedExisting) {
      try {
        await deleteDoc(doc(db, 'publicCards', sanitizedExisting));
      } catch {
        // Best-effort removal of previous slug once the new slug is safely live
      }
    }

    return safeShareId;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'SLUG_TAKEN' || error.message === 'SLUG_INVALID')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Removes a published digital business card from `/publicCards/{shareId}`.
 */
export async function unpublishPublicCard(shareId: string): Promise<void> {
  const safeShareId = sanitizeShareId(shareId);
  if (safeShareId.length < 3 || safeShareId.length > 80) return;
  const path = `publicCards/${safeShareId}`;
  try {
    await deleteDoc(doc(db, 'publicCards', safeShareId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

