import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  ExternalLink,
  FolderUp,
  HardDrive,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  buildCloudExportFiles,
  checkExistingDriveFiles,
  type CloudExportBundle,
  type CloudSaveResult,
  type CloudUploadFile,
  connectGoogleDrive,
  disconnectGoogleDrive,
  isGoogleDriveConnected,
  saveFilesToDeviceOrShare,
  saveFilesToGoogleDrive,
} from '../services/cloudStorageService';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';

interface CloudSaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: CardDesignConfig;
  palette: ColorPalette;
  dimension: CardDimensionSpec;
}

interface PendingDriveOverwrite {
  files: CloudUploadFile[];
  folderId: string;
  existingMap: Record<string, string>;
}

function isSafeHttpsUrl(url?: string): url is string {
  return typeof url === 'string' && /^https:\/\//i.test(url.trim());
}

const BUNDLE_OPTIONS: {
  id: CloudExportBundle;
  label: string;
  detail: string;
}[] = [
  {
    id: 'complete',
    label: 'Complete Card Pack',
    detail: '300 DPI PNGs + Vector SVGs + vCard',
  },
  {
    id: 'print-png',
    label: '300 DPI Print PNGs',
    detail: 'Front & Back raster files',
  },
  {
    id: 'vector-svg',
    label: 'Print Vector SVGs',
    detail: 'Front & Back millimeter vectors',
  },
  {
    id: 'vcard',
    label: 'vCard Contact (.vcf)',
    detail: 'Digital address book file',
  },
];

/**
 * Modal allowing users to save their customized business card bundle directly to
 * Google Drive or iCloud / local synced cloud folders.
 */
export const CloudSaveModal: React.FC<CloudSaveModalProps> = ({
  isOpen,
  onClose,
  config,
  palette,
  dimension,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [bundle, setBundle] = useState<CloudExportBundle>('complete');
  const [driveConnected, setDriveConnected] = useState<boolean>(() =>
    isGoogleDriveConnected(),
  );
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<{
    providerLabel: string;
    result: CloudSaveResult;
  } | null>(null);
  const [pendingOverwrite, setPendingOverwrite] =
    useState<PendingDriveOverwrite | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDriveConnected(isGoogleDriveConnected());
    setErrorMsg(null);
    setSaveSuccess(null);
    setPendingOverwrite(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !activeAction) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeAction, onClose]);

  const handleConnectGoogleDrive = async () => {
    setActiveAction('drive-connect');
    setErrorMsg(null);
    try {
      await connectGoogleDrive();
      setDriveConnected(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to connect Google Drive.',
      );
    } finally {
      setActiveAction(null);
    }
  };

  const handleDisconnectGoogleDrive = () => {
    disconnectGoogleDrive();
    setDriveConnected(false);
    setPendingOverwrite(null);
  };

  const handleSaveGoogleDrive = async () => {
    setActiveAction('drive-save');
    setErrorMsg(null);
    setSaveSuccess(null);
    setPendingOverwrite(null);

    try {
      if (!isGoogleDriveConnected()) {
        await connectGoogleDrive();
        setDriveConnected(true);
      }

      const files = await buildCloudExportFiles(
        config,
        palette,
        dimension,
        bundle,
      );
      const {folderId, existingMap} = await checkExistingDriveFiles(
        files.map((f) => f.filename),
      );

      if (Object.keys(existingMap).length > 0) {
        // Explicit confirmation required before modifying/overwriting existing Google Drive files
        setPendingOverwrite({files, folderId, existingMap});
        setActiveAction(null);
        return;
      }

      const result = await saveFilesToGoogleDrive(files, {folderId});
      setSaveSuccess({providerLabel: 'Google Drive', result});
    } catch (err) {
      setDriveConnected(isGoogleDriveConnected());
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to save business card files to Google Drive.',
      );
    } finally {
      setActiveAction(null);
    }
  };

  const handleConfirmDriveOverwrite = async () => {
    if (!pendingOverwrite) return;
    setActiveAction('drive-save');
    setErrorMsg(null);
    try {
      const result = await saveFilesToGoogleDrive(pendingOverwrite.files, {
        folderId: pendingOverwrite.folderId,
        overwriteMap: pendingOverwrite.existingMap,
      });
      setPendingOverwrite(null);
      setSaveSuccess({providerLabel: 'Google Drive', result});
    } catch (err) {
      setDriveConnected(isGoogleDriveConnected());
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to replace existing files in Google Drive.',
      );
    } finally {
      setActiveAction(null);
    }
  };

  const handleDeviceOrShareSave = async () => {
    setActiveAction('device-save');
    setErrorMsg(null);
    setSaveSuccess(null);
    setPendingOverwrite(null);
    try {
      const files = await buildCloudExportFiles(
        config,
        palette,
        dimension,
        bundle,
      );
      const outcome = await saveFilesToDeviceOrShare(
        files,
        config.data.fullName || config.title,
      );
      setSaveSuccess({
        providerLabel:
          outcome === 'shared'
            ? 'System Cloud Share Sheet'
            : 'Local / Synced Cloud Folder',
        result: {
          files: files.map((f) => ({name: f.filename})),
        },
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setActiveAction(null);
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to prepare card files for sharing.',
      );
    } finally {
      setActiveAction(null);
    }
  };

  const isBusy = activeAction !== null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cloud-save-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.16}}
          className="fixed inset-0 z-50 bg-[#171A1D]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isBusy) onClose();
          }}
        >
          <motion.div
            key="cloud-save-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Save business card to cloud storage"
            initial={
              prefersReducedMotion
                ? {opacity: 1}
                : {opacity: 0, scale: 0.97, y: 8}
            }
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={
              prefersReducedMotion
                ? {opacity: 0}
                : {opacity: 0, scale: 0.97, y: 8}
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col gap-5"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F4F6F7] border border-[#E2E6EA] flex items-center justify-center text-[#1E2D2A]">
                  <Cloud className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#171A1D]">
                    Save to Cloud Storage
                  </h2>
                  <p className="text-xs text-[#5A626A]">
                    {config.data.fullName || config.title} · {dimension.label}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={onClose}
                aria-label="Close cloud storage dialog"
                className="p-2 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Export Bundle Selector */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A626A]">
                1. Export Package
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BUNDLE_OPTIONS.map((option) => {
                  const selected = bundle === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setBundle(option.id);
                        setPendingOverwrite(null);
                      }}
                      className={`text-left rounded-xl border p-3 transition-colors cursor-pointer disabled:opacity-60 ${
                        selected
                          ? 'border-[#1E2D2A] bg-[#F4F7F6]'
                          : 'border-[#DCE0E5] bg-[#FAFBFD] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#171A1D]">
                          {option.label}
                        </span>
                        {selected && (
                          <Check
                            className="w-3.5 h-3.5 text-[#1E2D2A] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5A626A]">
                        {option.detail}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Status Banners */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] flex items-start gap-2"
              >
                <AlertTriangle
                  className="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            {pendingOverwrite && (
              <div
                role="alertdialog"
                aria-label="Confirm overwriting existing Google Drive files"
                className="rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start gap-2 text-xs text-[#92400E]">
                  <AlertTriangle
                    className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">
                      Replace existing files in Google Drive?
                    </p>
                    <p className="mt-0.5 leading-relaxed">
                      The following files already exist inside your{' '}
                      <span className="font-medium">Card Atelier</span> folder:
                    </p>
                    <ul className="mt-1.5 list-disc list-inside font-mono text-[11px]">
                      {Object.keys(pendingOverwrite.existingMap).map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setPendingOverwrite(null)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirmDriveOverwrite()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 cursor-pointer"
                  >
                    {activeAction === 'drive-save' && (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>Replace Existing Files</span>
                  </button>
                </div>
              </div>
            )}

            {saveSuccess && (
              <div
                role="status"
                className="rounded-xl border border-[#C6D8D1] bg-[#EEF4F1] p-3.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E2D2A]">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Saved to {saveSuccess.providerLabel}</span>
                  </span>
                  {isSafeHttpsUrl(saveSuccess.result.folderUrl) && (
                    <a
                      href={saveSuccess.result.folderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E2D2A] underline hover:text-[#2B3F3B]"
                    >
                      <span>Open Folder</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <ul className="flex flex-col gap-1">
                  {saveSuccess.result.files.map((item) => (
                    <li
                      key={item.name}
                      className="flex items-center justify-between gap-2 text-[11px] text-[#374B46] font-mono"
                    >
                      <span className="truncate">{item.name}</span>
                      {isSafeHttpsUrl(item.url) && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-sans font-medium text-[#1E2D2A] underline shrink-0"
                        >
                          <span>View</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Cloud Storage Destinations */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A626A]">
                2. Destination
              </span>

              {/* Google Drive */}
              <div className="rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E6EA] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#34A853"
                        d="M8.27 4L2 14.86L5.13 20.3L11.4 9.44L8.27 4Z"
                      />
                      <path
                        fill="#4285F4"
                        d="M22 14.86H9.44L6.3 20.3H18.86L22 14.86Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M15.73 4H8.27L14.54 14.86H22L15.73 4Z"
                      />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#171A1D]">
                        Google Drive
                      </span>
                      <span
                        className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                          driveConnected
                            ? 'bg-[#EEF4F1] border-[#C6D8D1] text-[#1E2D2A]'
                            : 'bg-white border-[#E2E6EA] text-[#5A626A]'
                        }`}
                      >
                        {driveConnected ? 'Connected' : 'Ready'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5A626A] truncate">
                      Uploads to your &ldquo;Card Atelier&rdquo; folder (session-only access)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {driveConnected ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleDisconnectGoogleDrive}
                        aria-label="Disconnect Google Drive"
                        className="p-2 rounded-lg border border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveGoogleDrive()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {activeAction === 'drive-save' ? (
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <FolderUp className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {activeAction === 'drive-save'
                            ? 'Saving...'
                            : 'Save to Drive'}
                        </span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConnectGoogleDrive()}
                        className="px-3 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {activeAction === 'drive-connect'
                          ? 'Connecting...'
                          : 'Connect'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveGoogleDrive()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {activeAction === 'drive-save' ? (
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <FolderUp className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>Save to Drive</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* iCloud Drive / Files / Other Sync Folders */}
              <div className="rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E6EA] flex items-center justify-center shrink-0 text-[#1E2D2A]">
                    <HardDrive className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#171A1D]">
                      iCloud Drive, Files &amp; Synced Cloud Folders
                    </span>
                    <p className="text-[11px] text-[#5A626A] truncate">
                      Opens native OS share sheet or exports bundle to synced folders
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDeviceOrShareSave()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  {activeAction === 'device-save' ? (
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <FolderUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Save / Share Bundle</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
