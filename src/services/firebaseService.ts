import {
  createUserWithEmailAndPassword,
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
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {CardDesignConfig, ColorPalette, UserProfileData} from '../types/card';
import {sanitizeText} from '../utils/sanitization';

const knownPersistedCardIds = new Set<string>();
const inFlightProfileEnsure = new Map<string, Promise<UserProfileData>>();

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

export function formatFirebaseAuthError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as {code?: string}).code);
    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Try signing in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password should be at least 6 characters long.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password. Please check your credentials.';
      case 'auth/popup-closed-by-user':
        return 'Sign-in popup was closed before completing.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is not yet enabled in the Firebase Console (Authentication → Sign-in method). You can sign in right away with Google or enable Email/Password in Firebase Console.';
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
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );
  await updateProfile(credential.user, {displayName: safeName});
  await sendEmailVerification(credential.user);
  if (credential.user.emailVerified) {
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
  knownPersistedCardIds.clear();
  inFlightProfileEnsure.clear();
  await signOut(auth);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) return;
  await sendEmailVerification(auth.currentUser);
}

export async function refreshCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  if (auth.currentUser.emailVerified) {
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
        const data = snap.data();
        return {
          uid: String(data.uid ?? user.uid),
          displayName: String(data.displayName ?? user.displayName ?? 'User'),
          businessName: String(data.businessName ?? ''),
          email: String(data.email ?? user.email ?? ''),
        };
      }

      const displayName =
        sanitizeText(user.displayName ?? '', 80).trim() ||
        sanitizeText(user.email?.split('@')[0] ?? 'User', 80) ||
        'User';
      const safeEmail = sanitizeText(user.email ?? '', 120);
      const safeBusiness = sanitizeText(businessName ?? '', 80);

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
      await updateDoc(docRef, {
        displayName: safeName,
        businessName: safeBusiness,
        email: safeEmail,
        updatedAt: serverTimestamp(),
      });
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

      return {
        id: String(raw.id ?? docSnap.id),
        ownerId: String(raw.ownerId ?? uid),
        title: String(raw.title ?? raw.data?.fullName ?? 'Untitled Card'),
        sourceType: raw.sourceType === 'redesigned' ? 'redesigned' : 'created',
        updatedAt: updatedTs,
        createdAt: createdTs,
        data: {
          fullName: String(raw.data?.fullName ?? ''),
          primaryRole: String(raw.data?.primaryRole ?? ''),
          secondaryRole: String(raw.data?.secondaryRole ?? ''),
          companyName: String(raw.data?.companyName ?? ''),
          companyTagline: String(raw.data?.companyTagline ?? ''),
          phone: String(raw.data?.phone ?? ''),
          email: String(raw.data?.email ?? ''),
          location: String(raw.data?.location ?? ''),
          website: String(raw.data?.website ?? ''),
        },
        paletteId: String(raw.paletteId ?? 'slate-sage'),
        useCustomPalette: Boolean(raw.useCustomPalette),
        customPalette: raw.customPalette as ColorPalette | undefined,
        dimensionId: String(raw.dimensionId ?? 'eu-standard'),
        layoutId: raw.layoutId ?? 'minimal-split',
        fontPairingId: raw.fontPairingId ?? 'jakarta-dm',
        emblemId: raw.emblemId ?? 'aperture',
        backVariant: raw.backVariant === 'tonal' ? 'tonal' : 'inverse',
        includeQrOnBack: raw.includeQrOnBack !== false,
        qrMode: raw.qrMode === 'website' ? 'website' : 'vcard',
        subtleGradient: raw.subtleGradient !== false,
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
    updatedAt: serverTimestamp(),
  };

  if (card.useCustomPalette && card.customPalette) {
    baseFields.customPalette = normalizeCustomPaletteForFirestore(
      card.customPalette,
    );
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
        updatedAt: serverTimestamp(),
      };
      if (baseFields.customPalette) {
        updatePayload.customPalette = baseFields.customPalette;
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

export async function deleteCardFromFirestore(cardId: string): Promise<void> {
  const safeId = sanitizeCardId(cardId);
  const path = `cards/${safeId}`;
  try {
    await deleteDoc(doc(db, 'cards', safeId));
    knownPersistedCardIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
