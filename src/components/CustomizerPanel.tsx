import React, {useRef, useState} from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Cloud,
  Copy,
  Download,
  FileDown,
  ImagePlus,
  Plus,
  Printer,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  CARD_DIMENSIONS,
  CARD_LAYOUTS,
  CURATED_PALETTES,
  DEFAULT_NFC_CONFIG,
  FONT_PAIRINGS,
  MAX_LINK_SHORTCUTS,
  NFC_INSTRUCTION_PRESETS,
} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import type {
  AvatarBorderColorMode,
  AvatarBorderStyle,
  AvatarMaskShape,
  AvatarStyle,
  BrandEmblemId,
  BusinessCardData,
  CardDesignConfig,
  CardDimensionSpec,
  CardLinkShortcut,
  ColorPalette,
  FontPairingId,
  LinkShortcutKind,
  NfcConfig,
  NfcTapAction,
} from '../types/card';
import {normalizeAvatarStyle, resolveAvatarBorderColor} from '../utils/avatarStyle';
import {
  buildCustomPalette,
  optimizeAvatarImageFile,
  optimizeLogoImageFile,
} from '../utils/colorTools';
import {
  sanitizeText,
  sanitizeWebsiteUrl,
  validateImageUpload,
} from '../utils/sanitization';
import {getNfcTapPayload} from '../utils/vcard';
import {BrandMark} from './BrandMark';
import {CardAvatar} from './CardAvatar';
import {NfcWaveIcon, ShortcutKindIcon} from './NfcIcons';
import {TypographyQuickSelect} from './TypographyQuickSelect';

interface CustomizerPanelProps {
  config: CardDesignConfig;
  activePalette: ColorPalette;
  activeDimension: CardDimensionSpec;
  onUpdateConfig: (updater: (prev: CardDesignConfig) => CardDesignConfig) => void;
  onExportFrontSvg: () => void;
  onExportBackSvg: () => void;
  onExportFrontPng: () => void;
  onExportBackPng: () => void;
  onExportPdfSingle?: () => void;
  onExportPdfMultiUp?: () => void;
  isExportingPdf?: boolean;
  onDownloadVCard: () => void;
  onOpenCloudSave: () => void;
  onOpenNfcGuide: () => void;
  onOpenPrintTab: () => void;
  onResetCurrent: () => void;
  onPreviewFontPairing?: (id: FontPairingId | null) => void;
  isExportingPng: boolean;
}

type InspectorTab = 'content' | 'design' | 'nfc' | 'export';

const SHORTCUT_TEMPLATES: {
  kind: LinkShortcutKind;
  label: string;
  placeholderUrl: string;
}[] = [
  {kind: 'linkedin', label: 'LinkedIn', placeholderUrl: 'https://linkedin.com/in/username'},
  {kind: 'booking', label: 'Book Call', placeholderUrl: 'https://cal.com/username'},
  {kind: 'portfolio', label: 'Portfolio', placeholderUrl: 'https://portfolio.example.com'},
  {kind: 'github', label: 'GitHub', placeholderUrl: 'https://github.com/username'},
  {kind: 'whatsapp', label: 'WhatsApp', placeholderUrl: 'https://wa.me/15552345678'},
  {kind: 'custom', label: 'Custom Link', placeholderUrl: 'https://example.com'},
];

function createShortcutId(): string {
  return `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const EMBLEM_OPTIONS: {id: BrandEmblemId; label: string}[] = [
  {id: 'aperture', label: 'Aperture'},
  {id: 'prism', label: 'Prism'},
  {id: 'monolith', label: 'Monolith'},
  {id: 'lattice', label: 'Lattice'},
];

const IDENTITY_FIELDS: {
  key: keyof BusinessCardData;
  maxLength: number;
}[] = [
  {key: 'fullName', maxLength: 60},
  {key: 'primaryRole', maxLength: 60},
  {key: 'secondaryRole', maxLength: 60},
  {key: 'companyName', maxLength: 50},
  {key: 'companyTagline', maxLength: 70},
];

const CONTACT_FIELDS: {
  key: keyof BusinessCardData;
  type?: 'text' | 'email';
  maxLength: number;
}[] = [
  {key: 'phone', maxLength: 50},
  {key: 'email', type: 'email', maxLength: 80},
  {key: 'location', maxLength: 60},
  {key: 'website', maxLength: 80},
];

/**
 * Tabbed studio inspector for editing content, layout, dimensions, logo, colors, and exports.
 */
export const CustomizerPanel: React.FC<CustomizerPanelProps> = ({
  config,
  activePalette,
  activeDimension,
  onUpdateConfig,
  onExportFrontSvg,
  onExportBackSvg,
  onExportFrontPng,
  onExportBackPng,
  onExportPdfSingle,
  onExportPdfMultiUp,
  isExportingPdf = false,
  onDownloadVCard,
  onOpenCloudSave,
  onOpenNfcGuide,
  onOpenPrintTab,
  onResetCurrent,
  onPreviewFontPairing,
  isExportingPng,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [tab, setTab] = useState<InspectorTab>('content');
  const [logoError, setLogoError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [isDraggingAvatar, setIsDraggingAvatar] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const activeAvatarStyle = normalizeAvatarStyle(config.avatarStyle);

  const fieldLabels: Record<keyof BusinessCardData, string> = {
    fullName: t.fieldFullName,
    primaryRole: t.fieldPrimaryRole,
    secondaryRole: t.fieldSecondaryRole,
    companyName: t.custFieldCompanyName,
    companyTagline: t.fieldCompanyTagline,
    phone: t.custFieldPhone,
    email: t.fieldEmail,
    location: t.custFieldLocation,
    website: t.custFieldWebsite,
  };

  const pxWidth = Math.round((activeDimension.widthMm / 25.4) * 300);
  const pxHeight = Math.round((activeDimension.heightMm / 25.4) * 300);
  const selectedFontPair =
    FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ?? FONT_PAIRINGS[0];
  const activeNfc: NfcConfig = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const shortcuts: CardLinkShortcut[] = config.linkShortcuts ?? [];
  const nfcPayloadInfo = getNfcTapPayload({
    ...config,
    nfcConfig: activeNfc,
    linkShortcuts: shortcuts,
  });

  const updateNfcConfig = (updater: (prevNfc: NfcConfig) => NfcConfig) => {
    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      nfcConfig: updater(prev.nfcConfig ?? DEFAULT_NFC_CONFIG),
    }));
  };

  const handleAddShortcut = (template: (typeof SHORTCUT_TEMPLATES)[number]) => {
    if (shortcuts.length >= MAX_LINK_SHORTCUTS) return;
    const nextShortcut: CardLinkShortcut = {
      id: createShortcutId(),
      label: template.label,
      url: template.placeholderUrl,
      kind: template.kind,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      linkShortcuts: [...(prev.linkShortcuts ?? []), nextShortcut],
    }));
  };

  const handleUpdateShortcut = (
    id: string,
    patch: Partial<CardLinkShortcut>,
  ) => {
    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      linkShortcuts: (prev.linkShortcuts ?? []).map((item) =>
        item.id === id ? {...item, ...patch} : item,
      ),
    }));
  };

  const handleRemoveShortcut = (id: string) => {
    onUpdateConfig((prev) => {
      const remaining = (prev.linkShortcuts ?? []).filter((item) => item.id !== id);
      const currentNfc = prev.nfcConfig ?? DEFAULT_NFC_CONFIG;
      const nextPrimaryId =
        currentNfc.primaryShortcutId === id
          ? remaining[0]?.id
          : currentNfc.primaryShortcutId;
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        linkShortcuts: remaining,
        nfcConfig: {
          ...currentNfc,
          ...(nextPrimaryId ? {primaryShortcutId: nextPrimaryId} : {primaryShortcutId: undefined}),
        },
      };
    });
  };

  const handleCopyNfcPayload = async () => {
    try {
      await navigator.clipboard.writeText(nfcPayloadInfo.payload);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // Ignore clipboard unavailability cleanly
    }
  };

  const handleFieldChange = (
    key: keyof BusinessCardData,
    rawValue: string,
    maxLength: number,
  ) => {
    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      data: {
        ...prev.data,
        [key]: sanitizeText(rawValue, maxLength),
      },
    }));
  };

  const processLogoFile = async (file: File) => {
    const validationError = validateImageUpload(file);
    if (validationError) {
      setLogoError(validationError);
      return;
    }

    setLogoError(null);
    try {
      const optimizedDataUrl = await optimizeLogoImageFile(file);
      onUpdateConfig((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        customLogoDataUrl: optimizedDataUrl,
      }));
    } catch (error) {
      setLogoError(
        error instanceof Error ? error.message : 'Unable to process uploaded logo.',
      );
    }
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processLogoFile(file);
  };

  const handleLogoDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingLogo(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processLogoFile(file);
    }
  };

  const updateAvatarStyle = (patch: Partial<AvatarStyle>) => {
    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      avatarStyle: {
        ...normalizeAvatarStyle(prev.avatarStyle),
        ...patch,
      },
    }));
  };

  const processAvatarFile = async (file: File) => {
    const validationError = validateImageUpload(file);
    if (validationError) {
      setAvatarError(validationError);
      return;
    }

    setAvatarError(null);
    try {
      const optimizedDataUrl = await optimizeAvatarImageFile(file);
      onUpdateConfig((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        customAvatarDataUrl: optimizedDataUrl,
        avatarStyle: normalizeAvatarStyle(prev.avatarStyle),
      }));
    } catch (error) {
      setAvatarError(
        error instanceof Error ? error.message : 'Unable to process uploaded portrait.',
      );
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processAvatarFile(file);
  };

  const handleAvatarDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingAvatar(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processAvatarFile(file);
    }
  };

  const handleCustomColorChange = (
    slot: 'primary' | 'secondary' | 'gradientStart' | 'gradientEnd',
    hex: string,
  ) => {
    const base = activePalette;
    const nextPrimary = slot === 'primary' ? hex : base.primary;
    const nextSecondary = slot === 'secondary' ? hex : base.secondary;
    const nextStart = slot === 'gradientStart' ? hex : base.gradientStart;
    const nextEnd = slot === 'gradientEnd' ? hex : base.gradientEnd;

    const custom = buildCustomPalette(
      nextPrimary,
      nextSecondary,
      nextStart,
      nextEnd,
    );

    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      useCustomPalette: true,
      customPalette: custom,
    }));
  };

  return (
    <aside
      aria-label={t.custAriaLabel}
      className="bg-white border border-[#E2E6EA] rounded-2xl p-5 flex flex-col gap-5"
    >
      {/* Shared hidden file input so logo upload works from both Content and Design tabs */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleLogoUpload}
        className="hidden"
      />
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleAvatarUpload}
        className="hidden"
      />
      {/* Inspector Segmented Navigation */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={t.custSectionsAria}
          className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6] flex-1"
        >
          {(
            [
              {id: 'content', label: t.custTabContent},
              {id: 'design', label: t.custTabDesign},
              {id: 'nfc', label: t.custTabNfc},
              {id: 'export', label: t.custTabExport},
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`relative px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#171A1D]'
                    : 'text-[#5A626A] hover:text-[#171A1D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="inspector-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? {duration: 0}
                        : {type: 'spring', stiffness: 420, damping: 32}
                    }
                    className="absolute inset-0 rounded-md bg-white shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onResetCurrent}
          title={t.custResetTitle}
          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.custReset}</span>
        </button>
      </div>

      {/* Quick-Select Typography Pairing Dropdown (Accessible from every tab) */}
      <TypographyQuickSelect
        value={config.fontPairingId}
        previewName={config.data.fullName}
        onSelect={(fontPairingId) =>
          onUpdateConfig((prev) => ({
            ...prev,
            updatedAt: new Date().toISOString(),
            fontPairingId,
          }))
        }
        onPreviewChange={onPreviewFontPairing}
      />

      <AnimatePresence mode="wait" initial={false}>
      {/* TAB 1: CONTENT */}
      {tab === 'content' && (
        <motion.div
          key="tab-content"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              {t.custIdentityBrand}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {IDENTITY_FIELDS.map((field) => (
                <label
                  key={field.key}
                  className={`flex flex-col gap-1 ${
                    field.key === 'fullName' || field.key === 'companyTagline'
                      ? 'sm:col-span-2'
                      : ''
                  }`}
                >
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {fieldLabels[field.key]}
                  </span>
                  <input
                    type="text"
                    value={config.data[field.key]}
                    maxLength={field.maxLength}
                    onChange={(e) =>
                      handleFieldChange(
                        field.key,
                        e.target.value,
                        field.maxLength,
                      )
                    }
                    className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                  />
                </label>
              ))}
            </div>

            {/* Quick Custom Logo & Typography Shortcuts */}
            <div className="pt-1 flex items-center justify-between gap-3 rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] px-3 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg border border-[#DCE0E5] bg-white flex items-center justify-center shrink-0 overflow-hidden">
                  <BrandMark
                    emblemId={config.emblemId}
                    customLogoDataUrl={config.customLogoDataUrl}
                    primaryColor={activePalette.primary}
                    secondaryColor={activePalette.secondary}
                    size={24}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#171A1D] truncate">
                    {config.customLogoDataUrl ? t.custCustomLogoActive : t.custCompanyLogo}
                  </div>
                  <div className="text-[11px] text-[#5A626A] truncate">
                    {config.customLogoDataUrl
                      ? t.custLogoOptimizedHint
                      : t.custLogoUploadHint}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[11px] font-medium text-[#171A1D] hover:bg-[#F4F6F7] transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{config.customLogoDataUrl ? t.custLogoReplace : t.custLogoUpload}</span>
                </button>
                {config.customLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        customLogoDataUrl: undefined,
                      }))
                    }
                    aria-label={t.custLogoRemoveAria}
                    className="p-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#171A1D] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            {logoError && (
              <p className="text-[11px] text-[#B91C1C]">{logoError}</p>
            )}

            {/* Quick Profile Portrait Shortcut */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] px-3 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full border border-[#DCE0E5] bg-white flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                  {config.customAvatarDataUrl ? (
                    <CardAvatar
                      src={config.customAvatarDataUrl}
                      avatarStyle={activeAvatarStyle}
                      palette={activePalette}
                      alt={t.custAvatarTitle}
                      className="w-full h-full"
                    />
                  ) : (
                    <UserRound className="w-4 h-4 text-[#5A626A]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#171A1D] truncate">
                    {config.customAvatarDataUrl ? t.custAvatarActive : t.custAvatarTitle}
                  </div>
                  <div className="text-[11px] text-[#5A626A] truncate">
                    {t.custAvatarHint}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[11px] font-medium text-[#171A1D] hover:bg-[#F4F6F7] transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{config.customAvatarDataUrl ? t.custLogoReplace : t.custAvatarUpload}</span>
                </button>
                {config.customAvatarDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        customAvatarDataUrl: undefined,
                      }))
                    }
                    aria-label={t.custAvatarRemoveAria}
                    className="p-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#171A1D] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            {avatarError && (
              <p className="text-[11px] text-[#B91C1C]">{avatarError}</p>
            )}
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              {t.custContactChannels}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTACT_FIELDS.map((field) => (
                <label key={field.key} className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {fieldLabels[field.key]}
                  </span>
                  <input
                    type={field.type ?? 'text'}
                    value={config.data[field.key]}
                    maxLength={field.maxLength}
                    onChange={(e) =>
                      handleFieldChange(
                        field.key,
                        e.target.value,
                        field.maxLength,
                      )
                    }
                    className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Back QR Settings */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#171A1D]">
                {t.custBackQrCode}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={config.includeQrOnBack}
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    includeQrOnBack: !prev.includeQrOnBack,
                  }))
                }
                className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  config.includeQrOnBack
                    ? 'bg-[#1E2D2A] text-white border-[#1E2D2A]'
                    : 'bg-[#FAFBFD] text-[#5A626A] border-[#DCE0E5]'
                }`}
              >
                {config.includeQrOnBack ? t.custEnabled : t.custHidden}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {config.includeQrOnBack && (
                <motion.div
                  initial={prefersReducedMotion ? false : {opacity: 0, y: -4}}
                  animate={{opacity: 1, y: 0}}
                  exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                  transition={{duration: prefersReducedMotion ? 0 : 0.15}}
                  className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
                >
                  {(
                    [
                      {id: 'vcard', label: t.custQrVCard},
                      {id: 'website', label: t.custQrWebsite},
                    ] as const
                  ).map((mode) => {
                    const active = config.qrMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({...prev, qrMode: mode.id}))
                        }
                        className={`relative px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'text-[#171A1D]'
                            : 'text-[#5A626A] hover:text-[#171A1D]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="qr-target-pill"
                            transition={
                              prefersReducedMotion
                                ? {duration: 0}
                                : {type: 'spring', stiffness: 420, damping: 32}
                            }
                            className="absolute inset-0 rounded-md bg-white shadow-xs"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{mode.label}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Quick Jump to Digital NFC & Link Shortcuts */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg border border-[#DCE0E5] bg-white flex items-center justify-center text-[#1E2D2A] shrink-0">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#171A1D] truncate">
                  {t.custNfcShortcutCardTitle}
                </div>
                <div className="text-[11px] text-[#5A626A] truncate">
                  {activeNfc.enabled ? activeNfc.tapInstruction : t.custNfcDisabledShort} ·{' '}
                  {t.custLinksCount(shortcuts.length)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('nfc')}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[11px] font-medium text-[#171A1D] hover:bg-[#F4F6F7] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {t.custConfigure}
            </button>
          </div>
        </motion.div>
      )}

      {/* TAB 2: DESIGN */}
      {tab === 'design' && (
        <motion.div
          key="tab-design"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-5"
        >
          {/* Card Dimensions */}
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              {t.custCardDimensions}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {CARD_DIMENSIONS.map((dim) => {
                const selected = dim.id === config.dimensionId;
                return (
                  <button
                    key={dim.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({...prev, dimensionId: dim.id}))
                    }
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <div className="font-mono text-xs font-medium text-[#171A1D] tabular-nums">
                      {dim.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5A626A] truncate">
                      {dim.region}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Layout Template */}
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              {t.custLayoutStructure}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {CARD_LAYOUTS.map((layout) => {
                const selected = layout.id === config.layoutId;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({...prev, layoutId: layout.id}))
                    }
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#171A1D] truncate">
                      {layout.name}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#5A626A] line-clamp-2 leading-snug">
                      {layout.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Font Selector */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#171A1D]">
                {t.custTypographyPairings}
              </h3>
              <span className="text-[11px] text-[#5A626A] capitalize truncate">
                {selectedFontPair.category} · {selectedFontPair.sampleLabel}
              </span>
            </div>

            <div
              className="grid grid-cols-2 gap-1.5"
              onMouseLeave={() => onPreviewFontPairing?.(null)}
            >
              {FONT_PAIRINGS.map((pair) => (
                <button
                  key={pair.id}
                  type="button"
                  onMouseEnter={() => onPreviewFontPairing?.(pair.id)}
                  onFocus={() => onPreviewFontPairing?.(pair.id)}
                  onClick={() => {
                    onPreviewFontPairing?.(null);
                    onUpdateConfig((prev) => ({
                      ...prev,
                      updatedAt: new Date().toISOString(),
                      fontPairingId: pair.id,
                    }));
                  }}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    config.fontPairingId === pair.id
                      ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                      : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-semibold text-[#171A1D] truncate"
                      style={{fontFamily: pair.displayFamily}}
                    >
                      Aa Bb
                    </span>
                    <span className="text-[9px] font-medium uppercase tracking-wide text-[#6B747D] shrink-0">
                      {pair.category}
                    </span>
                  </div>
                  <div
                    className="mt-0.5 text-[10px] text-[#5A626A] truncate"
                    style={{fontFamily: pair.bodyFamily}}
                  >
                    {pair.sampleLabel}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Brand Mark & Custom Logo Upload */}
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              {t.custBrandMarkTitle}
            </h3>

            <div className="grid grid-cols-4 gap-1.5">
              {EMBLEM_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      updatedAt: new Date().toISOString(),
                      emblemId: item.id,
                      customLogoDataUrl: undefined,
                    }))
                  }
                  title={item.label}
                  className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                    !config.customLogoDataUrl && config.emblemId === item.id
                      ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                      : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                  }`}
                >
                  <BrandMark
                    emblemId={item.id}
                    primaryColor="#1E2D2A"
                    secondaryColor="#5D7D74"
                    size={18}
                  />
                  <span className="text-[10px] text-[#5A626A]">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Drag-and-Drop Custom Logo Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingLogo(true);
              }}
              onDragLeave={() => setIsDraggingLogo(false)}
              onDrop={handleLogoDrop}
              className={`rounded-xl border border-dashed p-3 transition-colors flex items-center justify-between gap-3 ${
                isDraggingLogo
                  ? 'border-[#1E2D2A] bg-[#EEF2EF]'
                  : 'border-[#CFD5DC] bg-[#FAFBFD]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-lg border border-[#DCE0E5] bg-white flex items-center justify-center shrink-0 overflow-hidden">
                  {config.customLogoDataUrl ? (
                    <img
                      src={config.customLogoDataUrl}
                      alt="Uploaded custom logo preview"
                      decoding="async"
                      className="w-9 h-9 object-contain"
                    />
                  ) : (
                    <Upload className="w-4 h-4 text-[#5A626A]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#171A1D] truncate">
                    {config.customLogoDataUrl
                      ? t.custLogoUploaded
                      : t.custLogoDropTitle}
                  </div>
                  <div className="text-[10px] text-[#5A626A] truncate">
                    {t.custLogoScaleHint}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E2D2A] text-[11px] font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{config.customLogoDataUrl ? t.custLogoReplace : t.custBrowse}</span>
                </button>
                {config.customLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        customLogoDataUrl: undefined,
                      }))
                    }
                    aria-label={t.custLogoRemoveAria}
                    className="p-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#171A1D] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            {logoError && (
              <p className="text-[11px] text-[#B91C1C]">{logoError}</p>
            )}
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Profile Portrait / Avatar Upload & Mask/Border Styling */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#171A1D]">
                {t.custAvatarTitle}
              </h3>
              {config.customAvatarDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      updatedAt: new Date().toISOString(),
                      customAvatarDataUrl: undefined,
                    }))
                  }
                  className="text-[11px] text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer"
                >
                  {t.custAvatarRemoveAria}
                </button>
              )}
            </div>

            {/* Drag-and-Drop Portrait Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingAvatar(true);
              }}
              onDragLeave={() => setIsDraggingAvatar(false)}
              onDrop={handleAvatarDrop}
              className={`rounded-xl border border-dashed p-3 transition-colors flex items-center justify-between gap-3 ${
                isDraggingAvatar
                  ? 'border-[#1E2D2A] bg-[#EEF2EF]'
                  : 'border-[#CFD5DC] bg-[#FAFBFD]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full border border-[#DCE0E5] bg-white flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                  {config.customAvatarDataUrl ? (
                    <CardAvatar
                      src={config.customAvatarDataUrl}
                      avatarStyle={activeAvatarStyle}
                      palette={activePalette}
                      alt={t.custAvatarTitle}
                      className="w-full h-full"
                    />
                  ) : (
                    <Upload className="w-4 h-4 text-[#5A626A]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#171A1D] truncate">
                    {config.customAvatarDataUrl
                      ? t.custAvatarActive
                      : t.custAvatarDropTitle}
                  </div>
                  <div className="text-[10px] text-[#5A626A] truncate">
                    {t.custAvatarScaleHint}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E2D2A] text-[11px] font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{config.customAvatarDataUrl ? t.custLogoReplace : t.custBrowse}</span>
              </button>
            </div>
            {avatarError && (
              <p className="text-[11px] text-[#B91C1C]">{avatarError}</p>
            )}

            {/* Mask Shape Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-[#4D555E]">
                {t.custAvatarMaskLabel}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {id: 'circle', label: t.custAvatarShapeCircle, radiusClass: 'rounded-full'},
                    {id: 'rounded', label: t.custAvatarShapeRounded, radiusClass: 'rounded-[4px]'},
                    {id: 'square', label: t.custAvatarShapeSquare, radiusClass: 'rounded-none'},
                  ] as Array<{id: AvatarMaskShape; label: string; radiusClass: string}>
                ).map((shapeOption) => {
                  const selected = activeAvatarStyle.shape === shapeOption.id;
                  return (
                    <button
                      key={shapeOption.id}
                      type="button"
                      onClick={() => updateAvatarStyle({shape: shapeOption.id})}
                      className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                          : 'border-[#E6E9ED] bg-white text-[#5A626A] hover:border-[#C5CCD3] hover:text-[#171A1D]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-3 h-3 border-2 border-current ${shapeOption.radiusClass}`}
                      />
                      <span>{shapeOption.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Border Style Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-[#4D555E]">
                {t.custAvatarBorderStyleLabel}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    {id: 'none', label: t.custAvatarBorderNone},
                    {id: 'solid', label: t.custAvatarBorderSolid},
                    {id: 'ring', label: t.custAvatarBorderRing},
                    {id: 'double', label: t.custAvatarBorderDouble},
                  ] as Array<{id: AvatarBorderStyle; label: string}>
                ).map((borderOption) => {
                  const selected = activeAvatarStyle.borderStyle === borderOption.id;
                  return (
                    <button
                      key={borderOption.id}
                      type="button"
                      onClick={() => updateAvatarStyle({borderStyle: borderOption.id})}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                          : 'border-[#E6E9ED] bg-white text-[#5A626A] hover:border-[#C5CCD3] hover:text-[#171A1D]'
                      }`}
                    >
                      {borderOption.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Border Thickness & Color (only shown when a border is enabled) */}
            {activeAvatarStyle.borderStyle !== 'none' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {t.custAvatarBorderWidthLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 2, 3] as const).map((w) => {
                      const selected = activeAvatarStyle.borderWidth === w;
                      return (
                        <button
                          key={w}
                          type="button"
                          onClick={() => updateAvatarStyle({borderWidth: w})}
                          className={`py-1.5 rounded-lg border font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                              : 'border-[#E6E9ED] bg-white text-[#5A626A] hover:border-[#C5CCD3]'
                          }`}
                        >
                          {w}px
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {t.custAvatarBorderColorLabel}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        {id: 'accent', label: t.custAvatarColorAccent},
                        {id: 'primary', label: t.custAvatarColorPrimary},
                        {id: 'border', label: t.custAvatarColorBorder},
                        {id: 'light', label: t.custAvatarColorLight},
                      ] as Array<{id: AvatarBorderColorMode; label: string}>
                    ).map((colorOption) => {
                      const selected = activeAvatarStyle.borderColorMode === colorOption.id;
                      const swatchHex = resolveAvatarBorderColor(colorOption.id, activePalette);
                      return (
                        <button
                          key={colorOption.id}
                          type="button"
                          title={colorOption.label}
                          aria-label={colorOption.label}
                          aria-pressed={selected}
                          onClick={() => updateAvatarStyle({borderColorMode: colorOption.id})}
                          className={`h-[30px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                              : 'border-[#E6E9ED] bg-white hover:border-[#C5CCD3]'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-[#C5CCD3]"
                            style={{backgroundColor: swatchHex}}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Color System */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#171A1D]">
                {t.custColorPalette}
              </h3>
              <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                {t.custContrastLabel(activePalette.contrastRatio)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {CURATED_PALETTES.map((palette) => {
                const selected =
                  !config.useCustomPalette && config.paletteId === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        useCustomPalette: false,
                        paletteId: palette.id,
                      }))
                    }
                    className={`w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      selected
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <span className="text-xs font-medium text-[#171A1D] truncate">
                      {palette.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10"
                        style={{backgroundColor: palette.gradientStart}}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10"
                        style={{backgroundColor: palette.secondary}}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10"
                        style={{backgroundColor: palette.primary}}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom 4-Swatch Fine-Tuning */}
            <div className="pt-1 grid grid-cols-4 gap-2">
              {(
                [
                  {slot: 'primary', label: t.custSwatchPrimary, value: activePalette.primary},
                  {slot: 'secondary', label: t.custSwatchAccent, value: activePalette.secondary},
                  {slot: 'gradientStart', label: t.custSwatchSurface1, value: activePalette.gradientStart},
                  {slot: 'gradientEnd', label: t.custSwatchSurface2, value: activePalette.gradientEnd},
                ] as const
              ).map((item) => (
                <label
                  key={item.slot}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <input
                    type="color"
                    value={item.value}
                    onChange={(e) =>
                      handleCustomColorChange(item.slot, e.target.value)
                    }
                    className="w-full h-7 rounded-md border border-[#DCE0E5] bg-white p-0.5 cursor-pointer"
                  />
                  <span className="text-[10px] text-[#5A626A]">{item.label}</span>
                </label>
              ))}
            </div>

            {/* Subtle Surface Gradient & Back Finish */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    subtleGradient: !prev.subtleGradient,
                  }))
                }
                className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  config.subtleGradient
                    ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                    : 'border-[#DCE0E5] text-[#5A626A]'
                }`}
              >
                {config.subtleGradient ? t.custSubtleGradOn : t.custFlatPaperOn}
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    backVariant:
                      prev.backVariant === 'inverse' ? 'tonal' : 'inverse',
                  }))
                }
                className="px-2.5 py-2 rounded-lg border border-[#DCE0E5] text-xs font-medium text-[#171A1D] hover:bg-[#FAFBFD] transition-colors cursor-pointer"
              >
                {config.backVariant === 'inverse' ? t.custBackContrast : t.custBackTonal}
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB 3: DIGITAL NFC & LINK SHORTCUTS */}
      {tab === 'nfc' && (
        <motion.div
          key="tab-nfc"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-5"
        >
          {/* NFC Tap Settings */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <NfcWaveIcon color="#1E2D2A" size={16} className="shrink-0" />
                <h3 className="font-display text-xs font-semibold text-[#171A1D] truncate">
                  {t.custNfcTitle}
                </h3>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={activeNfc.enabled}
                onClick={() =>
                  updateNfcConfig((prev) => ({
                    ...prev,
                    enabled: !prev.enabled,
                  }))
                }
                className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  activeNfc.enabled
                    ? 'bg-[#1E2D2A] text-white border-[#1E2D2A]'
                    : 'bg-[#FAFBFD] text-[#5A626A] border-[#DCE0E5]'
                }`}
              >
                {activeNfc.enabled ? t.custEnabled : t.custDisabled}
              </button>
            </div>

            {activeNfc.enabled && (
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#4D555E]">
                      {t.custTapInstructionLabel}
                    </span>
                    <span className="font-mono text-[10px] text-[#6B747D] tabular-nums">
                      {activeNfc.tapInstruction.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    value={activeNfc.tapInstruction}
                    onChange={(e) =>
                      updateNfcConfig((prev) => ({
                        ...prev,
                        tapInstruction: sanitizeText(e.target.value, 60),
                      }))
                    }
                    placeholder={t.custTapInstructionPlaceholder}
                    className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {NFC_INSTRUCTION_PRESETS.map((preset) => {
                    const selected = activeNfc.tapInstruction === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          updateNfcConfig((prev) => ({
                            ...prev,
                            tapInstruction: preset,
                          }))
                        }
                        className={`px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                            : 'border-[#E6E9ED] text-[#5A626A] hover:border-[#C5CCD3]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {t.custPrimaryTapAction}
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]">
                    {(
                      [
                        {id: 'vcard', label: t.custActionVCard},
                        {id: 'website', label: t.custActionWebsite},
                        {id: 'shortcut', label: t.custActionShortcut},
                      ] as const
                    ).map((option) => {
                      const active = activeNfc.tapAction === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() =>
                            updateNfcConfig((prev) => ({
                              ...prev,
                              tapAction: option.id as NfcTapAction,
                              primaryShortcutId:
                                option.id === 'shortcut'
                                  ? prev.primaryShortcutId ?? shortcuts[0]?.id
                                  : prev.primaryShortcutId,
                            }))
                          }
                          className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#171A1D] shadow-xs'
                              : 'text-[#5A626A] hover:text-[#171A1D]'
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeNfc.tapAction === 'shortcut' && (
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#4D555E]">
                      {t.custTargetShortcutLabel}
                    </span>
                    {shortcuts.length > 0 ? (
                      <div className="relative">
                        <select
                          aria-label={t.custTargetShortcutLabel}
                          value={activeNfc.primaryShortcutId ?? shortcuts[0]?.id}
                          onChange={(e) =>
                            updateNfcConfig((prev) => ({
                              ...prev,
                              primaryShortcutId: e.target.value,
                            }))
                          }
                          className="w-full appearance-none rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-3 pr-8 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none cursor-pointer"
                        >
                          {shortcuts.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label || t.custActionShortcut}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-3.5 h-3.5 text-[#5A626A] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#5A626A]">
                        {t.custNoShortcutTargetHint}
                      </p>
                    )}
                  </label>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-xs text-[#3D444B]">
                    {t.custShowNfcPromptOnBack}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activeNfc.showBadgeOnBack}
                    onClick={() =>
                      updateNfcConfig((prev) => ({
                        ...prev,
                        showBadgeOnBack: !prev.showBadgeOnBack,
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
                      activeNfc.showBadgeOnBack
                        ? 'bg-[#1E2D2A] text-white border-[#1E2D2A]'
                        : 'bg-[#FAFBFD] text-[#5A626A] border-[#DCE0E5]'
                    }`}
                  >
                    {activeNfc.showBadgeOnBack ? t.custVisible : t.custHidden}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Link Shortcuts Manager */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#171A1D]">
                {t.custLinkShortcutsTitle}
              </h3>
              <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                {shortcuts.length} / {MAX_LINK_SHORTCUTS}
              </span>
            </div>

            <p className="text-[11px] text-[#5A626A] leading-relaxed">
              {t.custLinkShortcutsDesc}
            </p>

            {shortcuts.length < MAX_LINK_SHORTCUTS && (
              <div className="flex flex-wrap gap-1.5">
                {SHORTCUT_TEMPLATES.map((template) => (
                  <button
                    key={template.kind}
                    type="button"
                    onClick={() => handleAddShortcut(template)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[11px] font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3 text-[#5A626A]" aria-hidden="true" />
                    <ShortcutKindIcon kind={template.kind} className="w-3 h-3 text-[#1E2D2A]" />
                    <span>{template.label}</span>
                  </button>
                ))}
              </div>
            )}

            {shortcuts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CFD5DC] bg-[#FAFBFD] px-3.5 py-4 text-center text-xs text-[#5A626A]">
                {t.custLinkShortcutsEmpty}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {shortcuts.map((shortcut) => {
                  const validUrl = sanitizeWebsiteUrl(shortcut.url);
                  return (
                    <div
                      key={shortcut.id}
                      className="rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <div className="relative w-28 shrink-0">
                          <select
                            aria-label={t.custShortcutTypeAria}
                            value={shortcut.kind}
                            onChange={(e) =>
                              handleUpdateShortcut(shortcut.id, {
                                kind: e.target.value as LinkShortcutKind,
                              })
                            }
                            className="w-full appearance-none rounded-lg border border-[#DCE0E5] bg-white pl-2.5 pr-6 py-1.5 text-[11px] font-medium text-[#171A1D] focus:border-[#1E2D2A] focus:outline-none cursor-pointer"
                          >
                            {SHORTCUT_TEMPLATES.map((opt) => (
                              <option key={opt.kind} value={opt.kind}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="w-3 h-3 text-[#5A626A] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                        </div>

                        <input
                          type="text"
                          maxLength={32}
                          value={shortcut.label}
                          onChange={(e) =>
                            handleUpdateShortcut(shortcut.id, {
                              label: sanitizeText(e.target.value, 32),
                            })
                          }
                          placeholder={t.custShortcutLabelPlaceholder}
                          aria-label={t.custShortcutLabelPlaceholder}
                          className="flex-1 min-w-0 rounded-lg border border-[#DCE0E5] bg-white px-2.5 py-1.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => handleRemoveShortcut(shortcut.id)}
                          aria-label={`Remove ${shortcut.label || t.custActionShortcut}`}
                          className="p-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#B91C1C] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <input
                        type="url"
                        maxLength={160}
                        value={shortcut.url}
                        onChange={(e) =>
                          handleUpdateShortcut(shortcut.id, {
                            url: sanitizeText(e.target.value, 160),
                          })
                        }
                        placeholder="https://..."
                        aria-label="Shortcut URL"
                        className="w-full rounded-lg border border-[#DCE0E5] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#171A1D] focus:border-[#1E2D2A] focus:outline-none"
                      />

                      {shortcut.url.trim() && !validUrl && (
                        <p className="text-[10px] text-[#B91C1C]">
                          {t.custShortcutUrlError}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* NFC Writer Payload Copy */}
          <div className="rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#171A1D]">
                {t.custNfcPayloadHeader(nfcPayloadInfo.actionLabel)}
              </span>
              <button
                type="button"
                onClick={handleCopyNfcPayload}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#DCE0E5] bg-white text-[11px] font-medium text-[#171A1D] hover:bg-[#F4F6F7] transition-colors cursor-pointer shrink-0"
              >
                {copiedPayload ? (
                  <>
                    <Check className="w-3 h-3 text-[#1E2D2A]" aria-hidden="true" />
                    <span>{t.shareCopied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>{t.custCopyPayload}</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-24 overflow-auto rounded-lg border border-[#E6E9ED] bg-white p-2 font-mono text-[10px] text-[#4D555E] leading-relaxed whitespace-pre-wrap break-all">
              {nfcPayloadInfo.payload}
            </pre>

            <button
              type="button"
              onClick={onOpenNfcGuide}
              className="mt-1 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.custOpenNfcGuideBtn}</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* TAB 4: EXPORT & PRINT */}
      {tab === 'export' && (
        <motion.div
          key="tab-export"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-4"
        >
          <div className="p-3.5 rounded-xl bg-[#F6F7F8] border border-[#E6E9ED] flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#171A1D]">
              {t.custOutputCalibration}
            </span>
            <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
              {activeDimension.label} · {pxWidth} × {pxHeight} px @ 300 DPI
            </span>
          </div>

          {(onExportPdfSingle || onExportPdfMultiUp) && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-medium text-[#5A626A]">
                {t.custPdfHeading}
              </span>
              {onExportPdfSingle && (
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={onExportPdfSingle}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isExportingPdf ? t.printExportingPdf : t.custDownloadPdfBtn}</span>
                </button>
              )}
              {onExportPdfMultiUp && (
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={onExportPdfMultiUp}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#1E2D2A] bg-[#F4F7F6] text-xs font-semibold text-[#1E2D2A] hover:bg-[#E7EFEC] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isExportingPdf ? t.printExportingPdf : t.custDownloadMultiUpPdfBtn}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-medium text-[#5A626A]">
              {t.custRasterHeading}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isExportingPng}
                onClick={onExportFrontPng}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.custFrontPng}</span>
              </button>
              <button
                type="button"
                disabled={isExportingPng}
                onClick={onExportBackPng}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.custBackPng}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-medium text-[#5A626A]">
              {t.custVectorHeading}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportFrontSvg}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.custFrontSvg}</span>
              </button>
              <button
                type="button"
                onClick={onExportBackSvg}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.custBackSvg}</span>
              </button>
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onDownloadVCard}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.custDownloadVCardBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCloudSave}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#1E2D2A] bg-[#F4F7F6] text-xs font-semibold text-[#1E2D2A] hover:bg-[#E7EFEC] transition-colors cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.custSaveToCloudBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrintTab}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.custConfigurePrintBtn(activeDimension.label)}</span>
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </aside>
  );
};
