import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
} from 'firebase/auth';
import {auth} from '../firebase';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {
  blobToBase64,
  renderCardBackToPngBlob,
  renderCardFrontToPngBlob,
} from '../utils/pngExport';
import {sanitizeFilename} from '../utils/sanitization';
import {generateBackCardSvg, generateFrontCardSvg} from '../utils/svgExport';
import {buildVCardPayload} from '../utils/vcard';

export type CloudExportBundle = 'complete' | 'print-png' | 'vector-svg' | 'vcard';

export interface CloudUploadFile {
  filename: string;
  mimeType: 'image/png' | 'image/svg+xml' | 'text/vcard';
  content: string;
  encoding: 'utf8' | 'base64';
  blob: Blob;
}

export interface CloudSaveResult {
  files: {name: string; url?: string}[];
  folderUrl?: string;
}

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DRIVE_FOLDER_NAME = 'Card Atelier';

// Keep Google Drive OAuth token strictly in memory (never in localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedDriveAccessToken = null;
  }
});

function createDriveProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope(DRIVE_SCOPE);
  provider.setCustomParameters({prompt: 'consent'});
  return provider;
}

export function isGoogleDriveConnected(): boolean {
  return Boolean(cachedDriveAccessToken);
}

export function disconnectGoogleDrive(): void {
  cachedDriveAccessToken = null;
}

/**
 * Obtains a Google Drive access token in memory using Firebase Auth popup consent,
 * preserving the currently authenticated Firebase user.
 */
export async function connectGoogleDrive(): Promise<boolean> {
  const user = auth.currentUser;
  const driveProvider = createDriveProvider();

  try {
    let result;
    if (!user) {
      result = await signInWithPopup(auth, driveProvider);
    } else if (user.providerData.some((p) => p.providerId === 'google.com')) {
      result = await reauthenticateWithPopup(user, driveProvider);
    } else {
      result = await linkWithPopup(user, driveProvider);
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Google Drive permission was granted without an access token. Please try connecting again.',
      );
    }

    cachedDriveAccessToken = credential.accessToken;
    return true;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as {code?: string}).code)
        : '';
    if (code === 'auth/popup-closed-by-user') {
      throw new Error('Google Drive authorization popup was closed.');
    }
    if (code === 'auth/credential-already-in-use') {
      throw new Error(
        'That Google account already has its own Card Atelier sign-in. Sign out of your email/password session, sign back in with Google, and connect Drive there—or pick a different Google account.',
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'Popup was blocked by the browser. Allow popups for this site and try again.',
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not authorized for Google OAuth popups yet. Use Save / Share Bundle or contact the app administrator.',
      );
    }
    throw error instanceof Error
      ? error
      : new Error('Unable to connect Google Drive.');
  }
}

async function ensureDriveFolder(accessToken: string): Promise<{
  id: string;
  webViewLink?: string;
}> {
  const query = `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchResp = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&pageSize=1`,
    {
      headers: {Authorization: `Bearer ${accessToken}`},
    },
  );

  if (searchResp.status === 401) {
    cachedDriveAccessToken = null;
    throw new Error('Google Drive session expired. Please reconnect.');
  }

  if (!searchResp.ok) {
    throw new Error('Unable to access Google Drive folders.');
  }

  const searchJson = (await searchResp.json()) as {
    files?: {id: string; name: string; webViewLink?: string}[];
  };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0];
  }

  const createResp = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
  );

  if (!createResp.ok) {
    throw new Error('Could not create Card Atelier folder in Google Drive.');
  }

  return (await createResp.json()) as {id: string; webViewLink?: string};
}

/**
 * Checks whether any target filenames already exist inside the app's Google Drive folder
 * so explicit user confirmation can be requested before overwriting existing Drive files.
 */
export async function checkExistingDriveFiles(
  filenames: string[],
): Promise<{folderId: string; existingMap: Record<string, string>}> {
  if (!cachedDriveAccessToken) {
    throw new Error('Google Drive is not connected.');
  }

  const folder = await ensureDriveFolder(cachedDriveAccessToken);
  const listResp = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${folder.id}' in parents and trashed=false`)}&fields=files(id,name)&pageSize=100`,
    {
      headers: {Authorization: `Bearer ${cachedDriveAccessToken}`},
    },
  );

  if (!listResp.ok) {
    return {folderId: folder.id, existingMap: {}};
  }

  const listJson = (await listResp.json()) as {
    files?: {id: string; name: string}[];
  };
  const wanted = new Set(filenames);
  const existingMap: Record<string, string> = {};
  for (const item of listJson.files ?? []) {
    if (wanted.has(item.name)) {
      existingMap[item.name] = item.id;
    }
  }
  return {folderId: folder.id, existingMap};
}

function buildMultipartDriveBody(
  metadata: Record<string, unknown>,
  file: CloudUploadFile,
  boundary: string,
): Blob {
  const headerPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${file.mimeType}\r\n\r\n`;

  const footerPart = `\r\n--${boundary}--`;
  return new Blob([headerPart, file.blob, footerPart], {
    type: `multipart/related; boundary=${boundary}`,
  });
}

/**
 * Saves business card files into the user's "Card Atelier" Google Drive folder.
 */
export async function saveFilesToGoogleDrive(
  files: CloudUploadFile[],
  options?: {
    folderId?: string;
    overwriteMap?: Record<string, string>;
  },
): Promise<CloudSaveResult> {
  if (!cachedDriveAccessToken) {
    await connectGoogleDrive();
  }
  const accessToken = cachedDriveAccessToken;
  if (!accessToken) {
    throw new Error('Google Drive is not connected.');
  }

  const folder = options?.folderId
    ? {
        id: options.folderId,
        webViewLink: `https://drive.google.com/drive/folders/${options.folderId}`,
      }
    : await ensureDriveFolder(accessToken);

  const uploaded: {name: string; url?: string}[] = [];

  for (const file of files) {
    const existingFileId = options?.overwriteMap?.[file.filename];
    const boundary = `card_atelier_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const metadata = existingFileId
      ? {name: file.filename}
      : {name: file.filename, parents: [folder.id]};

    const endpoint = existingFileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,webViewLink`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink`;

    const resp = await fetch(endpoint, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: buildMultipartDriveBody(metadata, file, boundary),
    });

    if (resp.status === 401) {
      cachedDriveAccessToken = null;
      throw new Error('Google Drive session expired. Please reconnect.');
    }

    if (!resp.ok) {
      throw new Error(`Failed to upload ${file.filename} to Google Drive.`);
    }

    const result = (await resp.json()) as {name?: string; webViewLink?: string};
    uploaded.push({
      name: result.name || file.filename,
      url: result.webViewLink,
    });
  }

  return {
    files: uploaded,
    folderUrl:
      folder.webViewLink ||
      `https://drive.google.com/drive/folders/${folder.id}`,
  };
}

/**
 * Uses OS Share Sheet (e.g. iCloud Drive / Files on macOS & iOS) when available,
 * or saves files directly so users can drop into any synced cloud folder.
 */
export async function saveFilesToDeviceOrShare(
  files: CloudUploadFile[],
  cardTitle: string,
): Promise<'shared' | 'downloaded'> {
  const fileObjects = files.map(
    (f) => new File([f.blob], f.filename, {type: f.mimeType}),
  );

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({files: fileObjects})
  ) {
    await navigator.share({
      title: `${cardTitle} · Card Atelier`,
      files: fileObjects,
    });
    return 'shared';
  }

  for (const file of files) {
    const url = URL.createObjectURL(file.blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }
  return 'downloaded';
}

/**
 * Generates the selected business card export files ready for cloud storage upload.
 */
export async function buildCloudExportFiles(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  bundle: CloudExportBundle,
): Promise<CloudUploadFile[]> {
  const slug = sanitizeFilename(config.data.fullName || config.title);
  const files: CloudUploadFile[] = [];

  if (bundle === 'complete' || bundle === 'vector-svg') {
    const frontSvg = generateFrontCardSvg(config, palette, dimension);
    const backSvg = generateBackCardSvg(config, palette, dimension);
    files.push({
      filename: `${slug}-front-${dimension.id}.svg`,
      mimeType: 'image/svg+xml',
      content: frontSvg,
      encoding: 'utf8',
      blob: new Blob([frontSvg], {type: 'image/svg+xml;charset=utf-8'}),
    });
    files.push({
      filename: `${slug}-back-${dimension.id}.svg`,
      mimeType: 'image/svg+xml',
      content: backSvg,
      encoding: 'utf8',
      blob: new Blob([backSvg], {type: 'image/svg+xml;charset=utf-8'}),
    });
  }

  if (bundle === 'complete' || bundle === 'print-png') {
    const [frontPngBlob, backPngBlob] = await Promise.all([
      renderCardFrontToPngBlob(config, palette, dimension, 300),
      renderCardBackToPngBlob(config, palette, dimension, 300),
    ]);
    const [frontBase64, backBase64] = await Promise.all([
      blobToBase64(frontPngBlob),
      blobToBase64(backPngBlob),
    ]);
    files.push({
      filename: `${slug}-front-300dpi.png`,
      mimeType: 'image/png',
      content: frontBase64,
      encoding: 'base64',
      blob: frontPngBlob,
    });
    files.push({
      filename: `${slug}-back-300dpi.png`,
      mimeType: 'image/png',
      content: backBase64,
      encoding: 'base64',
      blob: backPngBlob,
    });
  }

  if (bundle === 'complete' || bundle === 'vcard') {
    const vcard = buildVCardPayload(config.data, config.linkShortcuts ?? []);
    files.push({
      filename: `${slug}.vcf`,
      mimeType: 'text/vcard',
      content: vcard,
      encoding: 'utf8',
      blob: new Blob([vcard], {type: 'text/vcard;charset=utf-8'}),
    });
  }

  return files;
}
