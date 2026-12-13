import {initializeApp} from 'firebase/app';
import {getAuth, GoogleAuthProvider} from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  setLogLevel,
} from 'firebase/firestore/lite';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Use Firestore Lite (stateless HTTPS REST over fetch) so proxied, iframe,
// or strict-firewall browsers never stall for 10s on WebChannel Listen streams.
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Surfaces structured Firestore permission/operation diagnostics
 * and rethrows for boundary handling.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const isNavigatorOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  if (!isNavigatorOffline) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  setLogLevel('silent');
  try {
    await getDoc(doc(db, 'test', 'connection'));
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as {code?: string}).code)
        : '';
    const isNavigatorOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    if (
      !isNavigatorOffline &&
      code !== 'permission-denied' &&
      error instanceof Error &&
      (error.message.includes('not-found') ||
        error.message.includes('the client is offline'))
    ) {
      console.error('Please check your Firebase configuration.');
    }
  } finally {
    setLogLevel('error');
  }
}

void testConnection();
