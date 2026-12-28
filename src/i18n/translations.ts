/**
 * Supported interface locales for Card Atelier (bilingual English & French).
 */
export type AppLocale = 'en' | 'fr';

const STORAGE_KEY = 'card_atelier_locale_v1';

export function getInitialLocale(): AppLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'fr') return saved;
  } catch {
    // Ignore storage read errors
  }
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('fr')) {
    return 'fr';
  }
  return 'en';
}

export function persistLocale(locale: AppLocale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore storage write errors
  }
}

export interface Translations {
  // Navigation & shell
  navStudio: string;
  navRedesign: string;
  navLibrary: string;
  navPrint: string;
  navStudioShort: string;
  navRedesignShort: string;
  navLibraryShort: string;
  navPrintShort: string;
  account: string;
  savedToCloud: string;
  saving: string;
  cloudSave: string;
  print: string;
  shareLink: string;
  shareCard: string;
  footerFeedback: string;
  footerFrontPng: string;
  footerFrontSvg: string;
  footerExportVCard: string;
  savedCardsCount: (count: number) => string;
  verifyBanner: string;
  refreshStatus: string;
  accountSettings: string;
  retrySync: string;
  retrying: string;
  dismiss: string;

  // Studio header & undo/redo
  studioSubtitle: string;
  undo: string;
  redo: string;
  undoTooltip: string;
  redoTooltip: string;
  undoneToast: string;
  redoneToast: string;

  // Public Shareable Card modal & page
  shareModalTitle: string;
  shareModalDesc: string;
  shareStatusLive: string;
  shareStatusPrivate: string;
  sharePublishBtn: string;
  shareUpdateBtn: string;
  shareUnpublishBtn: string;
  sharePublishing: string;
  shareCopyLink: string;
  shareCopied: string;
  shareOpenPage: string;
  shareRequiresVerification: string;
  shareSlugLabel: string;
  shareSlugEditLabel: string;
  shareSlugPlaceholder: string;
  shareSlugChecking: string;
  shareSlugAvailable: string;
  shareSlugTaken: string;
  shareSlugInvalid: string;
  shareSlugHint: string;
  shareIncludeQrHint: string;
  shareUseForNfc: string;
  sharePrivacyNote: string;
  shareUpdatedToast: string;
  sharePublishedToast: string;
  shareUnpublishedToast: string;
  shareErrorToast: string;
  shareLinkCopiedToast: string;
  publicSaveContact: string;
  publicVisitWebsite: string;
  publicCall: string;
  publicEmail: string;
  publicCopyPhone: string;
  publicCopyEmail: string;
  publicQuickLinks: string;
  publicNotFoundTitle: string;
  publicNotFoundDesc: string;
  publicBackToAtelier: string;
  publicLoading: string;
  publicFlipCard: string;
  publicFront: string;
  publicBack: string;
  publicPoweredBy: string;
  publicShowQr: string;
  publicQrModalTitle: string;
  publicQrModalDesc: string;
  publicQrDownloadPng: string;

  // Card Manager & Delete Confirmation
  libraryTitle: string;
  libraryTotal: (n: number) => string;
  libraryCreated: (n: number) => string;
  libraryRedesigned: (n: number) => string;
  librarySynced: string;
  librarySyncing: string;
  librarySignInSync: string;
  librarySearchPlaceholder: string;
  libraryRedesignUpload: string;
  libraryNewCard: string;
  libraryFilterAll: (n: number) => string;
  libraryFilterCreated: (n: number) => string;
  libraryFilterRedesigned: (n: number) => string;
  libraryEmptyTitle: string;
  libraryEmptyRedesigned: string;
  libraryEmptyDefault: string;
  libraryEmptyBtnRedesigned: string;
  libraryEmptyBtnDefault: string;
  libraryDuplicate: string;
  libraryDelete: string;
  librarySharedBadge: string;
  libraryStarterTitle: string;
  libraryStarterSubtitle: string;
  libraryUseTemplate: string;
  confirmDeleteTitle: string;
  confirmDeleteDesc: (name: string) => string;
  confirmDeleteBtn: string;
  cancelBtn: string;
  cardDeletedToast: (name: string) => string;
  cardDuplicatedToast: string;
  cardCreatedToast: string;
  templateLoadedToast: string;
  exportStartedToast: (label: string) => string;

  // Upload & Redesign + OCR + Crop
  redesignTitle: string;
  redesignSubtitle: string;
  redesignLoadSample: string;
  redesignDropTitle: string;
  redesignDropAnalyzing: string;
  redesignDropHint: string;
  redesignChooseBtn: string;
  redesignCompareSide: string;
  redesignCompareWipe: string;
  redesignUploadedOriginal: string;
  redesignOutput: string;
  redesignRevealLabel: string;
  redesignLegacyColors: string;
  redesignSoftPalette: string;
  redesignApplySoftPalette: string;
  redesignApplied: string;
  redesignOrCurated: string;
  redesignDetailsTitle: string;
  redesignDetailsDesc: string;
  redesignOpenStudio: string;
  cropBtn: string;
  cropModalTitle: string;
  cropModalDesc: string;
  cropRotateLeft: string;
  cropRotateRight: string;
  cropStraighten: string;
  cropZoom: string;
  cropReset: string;
  cropApply: string;
  cropApplying: string;
  cropUpdatedToast: string;
  cropDragHint: string;
  ocrButton: string;
  ocrScanning: (pct: number) => string;
  ocrResultTitle: string;
  ocrApplyAll: string;
  ocrApplyMissing: string;
  ocrDiscard: string;
  ocrNoFields: string;
  ocrAppliedToast: (count: number) => string;
  ocrErrorToast: string;
  ocrRawToggleShow: string;
  ocrRawToggleHide: string;
  ocrConfidenceLabel: (pct: number) => string;
  fieldFullName: string;
  fieldPrimaryRole: string;
  fieldSecondaryRole: string;
  fieldCompanyName: string;
  fieldCompanyTagline: string;
  fieldPhone: string;
  fieldEmail: string;
  fieldLocation: string;
  fieldWebsite: string;

  // Typography quick select
  typoAriaLabel: string;
  typoFilterAria: string;
  typoListAria: string;
  typoCatAll: string;
  typoCatSerif: string;
  typoCatGrotesque: string;
  typoCatMono: string;
  typoPreviewFallback: string;
  typoHoverHint: string;

  // Interactive Card Stage
  stagePreviewModeAria: string;
  stageFlipMode: string;
  stageSideBySideMode: string;
  stageSafeMargins: string;
  stageFinishAria: string;
  stageFinishMatte: string;
  stageFinishFoil: string;
  stageFinishHolo: string;
  stageFinishPreviewNote: string;
  stageShowBack: string;
  stageShowFront: string;
  stageFrontFace: string;
  stageBackFace: string;
  stageFrontLabel: (dim: string) => string;
  stageBackLabel: (hasQr: boolean) => string;
  stageCardAria: (side: 'front' | 'back') => string;
  stageNfcDefaultTitle: string;
  stageLinkShortcutsTitle: string;
  stageTapOpens: (label: string) => string;
  stageActiveShortcuts: (n: number) => string;
  stageWriteNfcGuide: string;
  stagePreviewNfcTap: string;
  stageTestVCardTap: string;
  stageNfcLaunches: (label: string) => string;
  stageVCardDownloaded: string;

  // Customizer Panel
  custAriaLabel: string;
  custSectionsAria: string;
  custTabContent: string;
  custTabDesign: string;
  custTabNfc: string;
  custTabExport: string;
  custReset: string;
  custResetTitle: string;
  custIdentityBrand: string;
  custCustomLogoActive: string;
  custCompanyLogo: string;
  custLogoOptimizedHint: string;
  custLogoUploadHint: string;
  custLogoReplace: string;
  custLogoUpload: string;
  custLogoRemoveAria: string;
  custAvatarTitle: string;
  custAvatarActive: string;
  custAvatarHint: string;
  custAvatarUpload: string;
  custAvatarDropTitle: string;
  custAvatarScaleHint: string;
  custAvatarRemoveAria: string;
  custAvatarMaskLabel: string;
  custAvatarShapeCircle: string;
  custAvatarShapeRounded: string;
  custAvatarShapeSquare: string;
  custAvatarBorderStyleLabel: string;
  custAvatarBorderNone: string;
  custAvatarBorderSolid: string;
  custAvatarBorderRing: string;
  custAvatarBorderDouble: string;
  custAvatarBorderWidthLabel: string;
  custAvatarBorderColorLabel: string;
  custAvatarColorAccent: string;
  custAvatarColorPrimary: string;
  custAvatarColorBorder: string;
  custAvatarColorLight: string;
  custContactChannels: string;
  custBackQrCode: string;
  custEnabled: string;
  custDisabled: string;
  custHidden: string;
  custVisible: string;
  custQrVCard: string;
  custQrWebsite: string;
  custNfcShortcutCardTitle: string;
  custNfcDisabledShort: string;
  custLinksCount: (n: number) => string;
  custConfigure: string;
  custCardDimensions: string;
  custLayoutStructure: string;
  custTypographyPairings: string;
  custBrandMarkTitle: string;
  custLogoUploaded: string;
  custLogoDropTitle: string;
  custLogoScaleHint: string;
  custBrowse: string;
  custColorPalette: string;
  custContrastLabel: (ratio: string) => string;
  custSwatchPrimary: string;
  custSwatchAccent: string;
  custSwatchSurface1: string;
  custSwatchSurface2: string;
  custSubtleGradOn: string;
  custFlatPaperOn: string;
  custBackContrast: string;
  custBackTonal: string;
  custNfcTitle: string;
  custTapInstructionLabel: string;
  custTapInstructionPlaceholder: string;
  custPrimaryTapAction: string;
  custActionVCard: string;
  custActionWebsite: string;
  custActionShortcut: string;
  custTargetShortcutLabel: string;
  custNoShortcutTargetHint: string;
  custShowNfcPromptOnBack: string;
  custLinkShortcutsTitle: string;
  custLinkShortcutsDesc: string;
  custLinkShortcutsEmpty: string;
  custShortcutTypeAria: string;
  custShortcutLabelPlaceholder: string;
  custShortcutUrlError: string;
  custNfcPayloadHeader: (label: string) => string;
  custCopyPayload: string;
  custOpenNfcGuideBtn: string;
  custOutputCalibration: string;
  custRasterHeading: string;
  custFrontPng: string;
  custBackPng: string;
  custVectorHeading: string;
  custFrontSvg: string;
  custBackSvg: string;
  custPdfHeading: string;
  custDownloadPdfBtn: string;
  custDownloadMultiUpPdfBtn: string;
  custDownloadVCardBtn: string;
  custSaveToCloudBtn: string;
  custConfigurePrintBtn: (dim: string) => string;
  custFieldCompanyName: string;
  custFieldPhone: string;
  custFieldLocation: string;
  custFieldWebsite: string;

  // Print Sheet View
  printTitle: string;
  printSubtitle: (dim: string) => string;
  printSaveCloud: string;
  printSheetBtn: (dim: string) => string;
  printModePair: string;
  printModeMultiUp: (n: number) => string;
  printCropMarksOn: string;
  printCropMarksOff: string;
  printPagePair: string;
  printPageMultiUpFront: (n: number) => string;
  printPageMultiUpBack: (n: number) => string;
  printMultiUpFrontsBtn: string;
  printMultiUpBacksBtn: string;
  printMultiUpAria: string;
  printTrimLabel: (dim: string) => string;
  printSpecsTitle: string;
  printSpecStandard: string;
  printSpecTrimSize: string;
  printSpecBleed: string;
  printSpecDpi: string;
  printDownloadPdfSingle: string;
  printDownloadPdfMultiUp: (n: number) => string;
  printExportingPdf: string;
  printDownloadFrontPng: string;
  printDownloadBackPng: string;
  printDownloadFrontSvg: string;
  printDownloadBackSvg: string;

  // NFC Write Guide Modal
  nfcModalAria: string;
  nfcModalTitle: string;
  nfcChipRecommended: (bytes: number, chip: string) => string;
  nfcStep1Title: string;
  nfcModePortfolio: string;
  nfcModeVCard: string;
  nfcPrimaryWebsiteLabel: string;
  nfcNoLinkHint: string;
  nfcRecordTypeUrl: string;
  nfcRecordTypeVCard: string;
  nfcDownloadVcf: string;
  nfcStep2Title: string;
  nfcPlatformIos: string;
  nfcPlatformAndroid: string;
  nfcPlatformWebNfc: string;
  nfcIos1: string;
  nfcIos2: string;
  nfcIos3: string;
  nfcAndroid1: string;
  nfcAndroid2: string;
  nfcAndroid3: string;
  nfcWebNfcIntro: (modeLabel: string) => string;
  nfcWebNfcDetected: string;
  nfcWebNfcUnsupported: string;
  nfcWritingNow: string;
  nfcWriteDirectBtn: string;
  nfcWriteHoldPrompt: string;
  nfcWriteSuccess: string;
  nfcWriteOnlyChrome: string;
  nfcWriteMissingUrl: string;
  nfcClipboardError: string;
  nfcStep3Title: string;
  nfcTip1: string;
  nfcTip2: string;
  nfcTip3: string;
  nfcTip4: string;

  // Cloud Save Modal
  cloudModalAria: string;
  cloudModalTitle: string;
  cloudStep1: string;
  cloudStep2: string;
  cloudBundleComplete: string;
  cloudBundleCompleteDesc: string;
  cloudBundlePng: string;
  cloudBundlePngDesc: string;
  cloudBundleSvg: string;
  cloudBundleSvgDesc: string;
  cloudBundleVCard: string;
  cloudBundleVCardDesc: string;
  cloudOverwriteTitle: string;
  cloudOverwriteDesc: string;
  cloudOverwriteBtn: string;
  cloudSavedTo: (provider: string) => string;
  cloudOpenFolder: string;
  cloudViewFile: string;
  cloudDriveConnected: string;
  cloudDriveReady: string;
  cloudDriveHint: string;
  cloudDisconnectDrive: string;
  cloudConnecting: string;
  cloudConnect: string;
  cloudSaveDrive: string;
  cloudLocalTitle: string;
  cloudLocalHint: string;
  cloudSaveShareBundle: string;
  cloudProviderShare: string;
  cloudProviderLocal: string;

  // Account Modal
  acctAria: string;
  acctSettingsTitle: string;
  acctAccessTitle: string;
  acctSettingsDesc: string;
  acctAccessDesc: string;
  acctContinueGoogle: string;
  acctOrWithEmail: string;
  acctSignIn: string;
  acctCreateAccount: string;
  acctFullName: string;
  acctCompanyOptional: string;
  acctEmailAddress: string;
  acctPassword: string;
  acctPwPlaceholderSignup: string;
  acctPwPlaceholderSignin: string;
  acctShowPw: string;
  acctHidePw: string;
  acctPleaseWait: string;
  acctForgotPw: string;
  acctVerifiedActive: string;
  acctVerificationPending: string;
  acctVerifyDesc: string;
  acctResendEmail: string;
  acctDisplayName: string;
  acctBusinessLabel: string;
  acctSignOut: string;
  acctResetPassword: string;
  acctSaving: string;
  acctSaveProfile: string;
  acctDeleteHint: string;
  acctDeleteAccount: string;
  acctDeleteWarning: (count: number) => string;
  acctCurrentPassword: string;
  acctTypeDelete: string;
  acctConfirmDelete: string;
  acctDeleting: string;
  acctProfileSaved: string;
  acctEmailSent: string;
  acctEmailVerifiedOk: string;
  acctEmailNotVerifiedYet: string;
  acctPwResetSent: (email: string) => string;
  acctSignupSuccess: string;
  acctErrFullName: string;
  acctErrWeakPw: string;
  acctErrEnterEmailReset: string;
  acctErrTypeDelete: string;
  acctErrEnterPassword: string;

  // Auth Page
  authSignInTab: string;
  authSignUpTab: string;
  authHeroTitle: string;
  authHeroDesc: string;
  authHeroFormats: string;
  authHeroExports: string;
  authHeroLibrary: string;
  authRedirectPrefix: string;
  authSignInHeading: string;
  authSignUpHeading: string;
  authSignInSub: string;
  authSignUpSub: string;
  authWaitSeconds: (sec: number) => string;
  authOrContinueWith: string;
  authNeedAccount: string;
  authSignUpLink: string;
  authAlreadyRegistered: string;
  authSignInLink: string;

  // Feedback Section
  fbTitle: string;
  fbDesc: string;
  fbVerifyBanner: string;
  fbOpenAccount: string;
  fbCompanyLabel: string;
  fbCompanyPlaceholder: string;
  fbMessageLabel: string;
  fbMessagePlaceholder: string;
  fbSubmitting: string;
  fbSubmitBtn: string;
  fbHistoryTitle: string;
  fbEntriesCount: (n: number) => string;
  fbRetryLoading: string;
  fbEmpty: string;
  fbDeleteAria: string;
  fbSubmittedToast: string;
  fbErrVerifyFirst: string;
  fbErrWait: (sec: number) => string;
  fbErrName: string;
  fbErrEmail: string;
  fbErrMessageLen: string;

  // Theme toggle
  themeToggleToDark: string;
  themeToggleToLight: string;

  // Common modals
  closeLabel: string;
}

export const TRANSLATIONS: Record<AppLocale, Translations> = {
  en: {
    navStudio: 'Design Studio',
    navRedesign: 'Upload & Redesign',
    navLibrary: 'Card Manager',
    navPrint: 'Print & Export',
    navStudioShort: 'Studio',
    navRedesignShort: 'Redesign',
    navLibraryShort: 'Cards',
    navPrintShort: 'Print',
    account: 'Account',
    savedToCloud: 'Saved to cloud',
    saving: 'Saving...',
    cloudSave: 'Cloud Save',
    print: 'Print',
    shareLink: 'Share Link',
    shareCard: 'Share Digital Card',
    footerFeedback: 'Feedback',
    footerFrontPng: 'Front 300 DPI PNG',
    footerFrontSvg: 'Front Vector SVG',
    footerExportVCard: 'Export vCard',
    savedCardsCount: (count) =>
      `${count} Saved ${count === 1 ? 'Card' : 'Cards'}`,
    verifyBanner:
      'Your email address is not yet verified. Verify via your inbox link to enable cloud sync and public digital card links.',
    refreshStatus: 'Refresh Status',
    accountSettings: 'Account Settings',
    retrySync: 'Retry Sync',
    retrying: 'Retrying...',
    dismiss: 'Dismiss',

    studioSubtitle:
      'Create, customize, and share print-ready business cards with live vCard QR codes and NFC links.',
    undo: 'Undo',
    redo: 'Redo',
    undoTooltip: 'Undo (Ctrl+Z / Cmd+Z)',
    redoTooltip: 'Redo (Ctrl+Shift+Z / Cmd+Shift+Z)',
    undoneToast: 'Reverted last change.',
    redoneToast: 'Reapplied change.',

    shareModalTitle: 'Shareable Digital Card Link',
    shareModalDesc:
      'Publish a live public webpage for this card so NFC taps and QR scans open directly on any smartphone.',
    shareStatusLive: 'Live public link',
    shareStatusPrivate: 'Not published yet',
    sharePublishBtn: 'Publish Digital Card',
    shareUpdateBtn: 'Update Public Card',
    shareUnpublishBtn: 'Unpublish',
    sharePublishing: 'Publishing...',
    shareCopyLink: 'Copy Link',
    shareCopied: 'Copied',
    shareOpenPage: 'Open Page',
    shareRequiresVerification:
      'Verify your email address first to publish a public digital card link.',
    shareSlugLabel: 'Public card URL',
    shareSlugEditLabel: 'Custom link slug',
    shareSlugPlaceholder: 'your-name-studio',
    shareSlugChecking: 'Checking availability...',
    shareSlugAvailable: 'Available',
    shareSlugTaken: 'Already in use — choose another slug.',
    shareSlugInvalid: 'Use 3–80 lowercase letters, numbers, hyphens, or underscores.',
    shareSlugHint:
      'Anyone with this link can view the contact details shown on your card.',
    shareIncludeQrHint:
      'Tip: Switch QR mode to Website / Public Link after publishing so printed cards point here.',
    shareUseForNfc: 'Use link for QR & NFC',
    sharePrivacyNote:
      'Only the contact details, design choices, logo, and shortcuts on this card are shared publicly. Your account email and other cards stay private.',
    sharePublishedToast: 'Digital card link published and ready to share.',
    shareUpdatedToast: 'Public digital card updated.',
    shareUnpublishedToast: 'Public digital card removed.',
    shareErrorToast: 'Could not update the public digital card link.',
    shareLinkCopiedToast: 'Shareable link copied to clipboard.',
    publicSaveContact: 'Save Contact (.vcf)',
    publicVisitWebsite: 'Website',
    publicCall: 'Call',
    publicEmail: 'Email',
    publicCopyPhone: 'Copy phone',
    publicCopyEmail: 'Copy email',
    publicQuickLinks: 'Quick Links',
    publicNotFoundTitle: 'Digital card unavailable',
    publicNotFoundDesc:
      'This shared card link may have been unpublished by its owner or typed incorrectly.',
    publicBackToAtelier: 'Open Card Atelier',
    publicLoading: 'Loading digital card...',
    publicFlipCard: 'Tap card to flip',
    publicFront: 'Front',
    publicBack: 'Back',
    publicPoweredBy: 'Card Atelier · Digital Business Card',
    publicShowQr: 'QR Code',
    publicQrModalTitle: 'Scan or Download QR Code',
    publicQrModalDesc: 'Share this direct QR code so phones open this digital business card instantly.',
    publicQrDownloadPng: 'Download QR (PNG)',

    libraryTitle: 'Card Management',
    libraryTotal: (n) => `${n} Total`,
    libraryCreated: (n) => `${n} Created`,
    libraryRedesigned: (n) => `${n} Redesigned`,
    librarySynced: 'Synced to your account',
    librarySyncing: 'Syncing to cloud...',
    librarySignInSync: 'Sign in to sync across devices',
    librarySearchPlaceholder: 'Search cards...',
    libraryRedesignUpload: 'Redesign Upload',
    libraryNewCard: 'New Card',
    libraryFilterAll: (n) => `All (${n})`,
    libraryFilterCreated: (n) => `Created (${n})`,
    libraryFilterRedesigned: (n) => `Redesigned (${n})`,
    libraryEmptyTitle: 'No matching cards in this view',
    libraryEmptyRedesigned:
      'Upload an existing card to redesign it and save it here.',
    libraryEmptyDefault:
      'Adjust your search filter or create a new business card.',
    libraryEmptyBtnRedesigned: 'Upload Card to Redesign',
    libraryEmptyBtnDefault: 'Create New Card',
    libraryDuplicate: 'Duplicate card',
    libraryDelete: 'Delete card',
    librarySharedBadge: 'Live Link',
    libraryStarterTitle: 'Starter Templates',
    libraryStarterSubtitle:
      'Add a curated layout preset to your account and customize every detail.',
    libraryUseTemplate: 'Use Template',
    confirmDeleteTitle: 'Delete this card?',
    confirmDeleteDesc: (name) =>
      `This will permanently delete "${name}" from your library and remove any published public link for it. This action cannot be undone.`,
    confirmDeleteBtn: 'Delete Card',
    cancelBtn: 'Cancel',
    cardDeletedToast: (name) => `Deleted "${name}".`,
    cardDuplicatedToast: 'Card duplicated.',
    cardCreatedToast: 'New card created.',
    templateLoadedToast: 'Template added to your library.',
    exportStartedToast: (label) => `${label} downloaded.`,

    redesignTitle: 'Upload & Redesign Existing Card',
    redesignSubtitle:
      'Upload a photo or scan of your current business card to extract its colors, capture its text automatically, and rebuild it cleanly.',
    redesignLoadSample: 'Load Sample Legacy Card',
    redesignDropTitle: 'Drop your current business card image here',
    redesignDropAnalyzing: 'Analyzing card colors...',
    redesignDropHint:
      'PNG, JPG, or WebP up to 5 MB · Processed locally in your browser',
    redesignChooseBtn: 'Choose Card Image',
    redesignCompareSide: 'Side-by-Side',
    redesignCompareWipe: 'Wipe Slider',
    redesignUploadedOriginal: 'Uploaded Original',
    redesignOutput: 'Redesigned Output',
    redesignRevealLabel: 'Before / After Reveal',
    redesignLegacyColors: 'Detected Legacy Colors',
    redesignSoftPalette: 'Softened Harmonious Palette',
    redesignApplySoftPalette: 'Apply Soft Palette',
    redesignApplied: 'Applied',
    redesignOrCurated: 'Or switch to a curated palette:',
    redesignDetailsTitle: 'Update Details from Reference',
    redesignDetailsDesc:
      'Scan text automatically from the photo or edit fields side-by-side while viewing your uploaded card.',
    redesignOpenStudio: 'Open in Full Design Studio',
    cropBtn: 'Crop & Straighten',
    cropModalTitle: 'Crop & Straighten Card Photo',
    cropModalDesc: 'Rotate, level tilted phone shots, and frame your card to match the active millimeter ratio.',
    cropRotateLeft: 'Rotate Left',
    cropRotateRight: 'Rotate Right',
    cropStraighten: 'Straighten',
    cropZoom: 'Zoom',
    cropReset: 'Reset',
    cropApply: 'Apply Crop',
    cropApplying: 'Applying...',
    cropUpdatedToast: 'Card image cropped and re-analyzed.',
    cropDragHint: 'Drag inside the frame to reposition your card photo.',
    ocrButton: 'Capture Text (OCR)',
    ocrScanning: (pct) => `Reading text ${pct}%...`,
    ocrResultTitle: 'Detected Card Details',
    ocrApplyAll: 'Apply All Detected',
    ocrApplyMissing: 'Fill Empty Fields',
    ocrDiscard: 'Discard',
    ocrNoFields:
      'No structured contact fields were recognized automatically. Check the raw text below or type details manually.',
    ocrAppliedToast: (count) =>
      `Applied ${count} captured ${count === 1 ? 'field' : 'fields'}.`,
    ocrErrorToast: 'Could not read text from this image. Try a sharper photo.',
    ocrRawToggleShow: 'Show raw text',
    ocrRawToggleHide: 'Hide raw text',
    ocrConfidenceLabel: (pct) => `${pct}% confidence`,
    fieldFullName: 'Full Name',
    fieldPrimaryRole: 'Primary Role',
    fieldSecondaryRole: 'Secondary Role',
    fieldCompanyName: 'New Company Name',
    fieldCompanyTagline: 'Company Tagline',
    fieldPhone: 'Phone Numbers',
    fieldEmail: 'Email Address',
    fieldLocation: 'Location',
    fieldWebsite: 'Website',

    typoAriaLabel: 'Quick-select typography pairing',
    typoFilterAria: 'Filter font pairings by style',
    typoListAria: 'Typography pairings',
    typoCatAll: 'All',
    typoCatSerif: 'Serif',
    typoCatGrotesque: 'Grotesque',
    typoCatMono: 'Mono',
    typoPreviewFallback: 'Typography Preview',
    typoHoverHint: 'Hover to preview live on card',

    stagePreviewModeAria: 'Card preview mode',
    stageFlipMode: 'Interactive Flip',
    stageSideBySideMode: 'Front & Back',
    stageSafeMargins: 'Safe Margins',
    stageFinishAria: 'Preview surface finish',
    stageFinishMatte: 'Matte',
    stageFinishFoil: 'Foil',
    stageFinishHolo: 'Holo',
    stageFinishPreviewNote: 'Simulated stage preview — not embedded in print exports',
    stageShowBack: 'Show Back',
    stageShowFront: 'Show Front',
    stageFrontFace: 'Front Face',
    stageBackFace: 'Back Face',
    stageFrontLabel: (dim) => `Front · ${dim}`,
    stageBackLabel: (hasQr) => `Back · ${hasQr ? 'Emblem & QR Code' : 'Minimalist Emblem'}`,
    stageCardAria: (side) => `Business card ${side} view. Activate to flip.`,
    stageNfcDefaultTitle: 'Tap phone to save contact',
    stageLinkShortcutsTitle: 'Digital Link Shortcuts',
    stageTapOpens: (label) => `Tap opens ${label}`,
    stageActiveShortcuts: (n) => `${n} active ${n === 1 ? 'shortcut' : 'shortcuts'}`,
    stageWriteNfcGuide: 'Write NFC Guide',
    stagePreviewNfcTap: 'Preview NFC Tap',
    stageTestVCardTap: 'Test vCard Tap',
    stageNfcLaunches: (label) => `NFC tap launches ${label}:`,
    stageVCardDownloaded: 'vCard (.vcf) with embedded shortcuts downloaded.',

    custAriaLabel: 'Card customization controls',
    custSectionsAria: 'Inspector sections',
    custTabContent: 'Content',
    custTabDesign: 'Design',
    custTabNfc: 'NFC',
    custTabExport: 'Export',
    custReset: 'Reset',
    custResetTitle: 'Reset card to defaults',
    custIdentityBrand: 'Identity & Brand',
    custCustomLogoActive: 'Custom Logo Active',
    custCompanyLogo: 'Company Logo',
    custLogoOptimizedHint: 'PNG/WebP optimized for print',
    custLogoUploadHint: 'Upload PNG, JPG, or WebP',
    custLogoReplace: 'Replace',
    custLogoUpload: 'Upload Logo',
    custLogoRemoveAria: 'Remove custom logo',
    custAvatarTitle: 'Profile Portrait',
    custAvatarActive: 'Portrait Photo Active',
    custAvatarHint: 'Square-cropped for card front',
    custAvatarUpload: 'Upload Photo',
    custAvatarDropTitle: 'Drop or Upload Portrait Photo',
    custAvatarScaleHint: 'PNG, JPG, WebP · Auto-cropped to 280×280',
    custAvatarRemoveAria: 'Remove profile portrait',
    custAvatarMaskLabel: 'Mask Shape',
    custAvatarShapeCircle: 'Circle',
    custAvatarShapeRounded: 'Rounded',
    custAvatarShapeSquare: 'Square',
    custAvatarBorderStyleLabel: 'Border Style',
    custAvatarBorderNone: 'None',
    custAvatarBorderSolid: 'Solid',
    custAvatarBorderRing: 'Ring',
    custAvatarBorderDouble: 'Double',
    custAvatarBorderWidthLabel: 'Thickness',
    custAvatarBorderColorLabel: 'Border Color',
    custAvatarColorAccent: 'Accent',
    custAvatarColorPrimary: 'Primary',
    custAvatarColorBorder: 'Hairline',
    custAvatarColorLight: 'White',
    custContactChannels: 'Contact Channels',
    custBackQrCode: 'Back QR Code',
    custEnabled: 'Enabled',
    custDisabled: 'Disabled',
    custHidden: 'Hidden',
    custVisible: 'Visible',
    custQrVCard: 'vCard Contact',
    custQrWebsite: 'Website URL',
    custNfcShortcutCardTitle: 'Digital NFC & Link Shortcuts',
    custNfcDisabledShort: 'NFC disabled',
    custLinksCount: (n) => `${n} ${n === 1 ? 'link' : 'links'}`,
    custConfigure: 'Configure',
    custCardDimensions: 'Card Dimensions',
    custLayoutStructure: 'Layout Structure',
    custTypographyPairings: 'Typography Pairings',
    custBrandMarkTitle: 'Brand Mark & Custom Logo Upload',
    custLogoUploaded: 'Custom Logo Uploaded',
    custLogoDropTitle: 'Drop or Upload Custom Logo',
    custLogoScaleHint: 'PNG, JPG, WebP · Auto-scaled up to 320px',
    custBrowse: 'Browse',
    custColorPalette: 'Color Palette',
    custContrastLabel: (ratio) => `Contrast ${ratio}`,
    custSwatchPrimary: 'Primary',
    custSwatchAccent: 'Accent',
    custSwatchSurface1: 'Surface 1',
    custSwatchSurface2: 'Surface 2',
    custSubtleGradOn: 'Subtle Gradient: On',
    custFlatPaperOn: 'Flat Paper: On',
    custBackContrast: 'Back: Contrast',
    custBackTonal: 'Back: Tonal',
    custNfcTitle: 'Digital NFC vCard Tap',
    custTapInstructionLabel: 'Tap Instruction Label',
    custTapInstructionPlaceholder: 'Tap phone to save contact',
    custPrimaryTapAction: 'Primary Tap Action',
    custActionVCard: 'vCard',
    custActionWebsite: 'Website',
    custActionShortcut: 'Shortcut',
    custTargetShortcutLabel: 'Target Shortcut on Tap',
    custNoShortcutTargetHint: 'Add a link shortcut below to bind it to NFC tap.',
    custShowNfcPromptOnBack: 'Show NFC prompt on card back',
    custLinkShortcutsTitle: 'Link Shortcuts',
    custLinkShortcutsDesc:
      'Shortcuts are embedded directly into your vCard (.vcf), QR code, and digital tap preview.',
    custLinkShortcutsEmpty:
      'No link shortcuts added yet. Choose a preset above to attach booking, LinkedIn, or portfolio links.',
    custShortcutTypeAria: 'Shortcut type',
    custShortcutLabelPlaceholder: 'Shortcut label',
    custShortcutUrlError: 'Enter a valid http:// or https:// web address.',
    custNfcPayloadHeader: (label) => `NFC Tag Payload · ${label}`,
    custCopyPayload: 'Copy Payload',
    custOpenNfcGuideBtn: 'How to Write NFC Cards & Stickers',
    custOutputCalibration: 'Output Calibration',
    custRasterHeading: 'High-Resolution Raster (300 DPI PNG)',
    custFrontPng: 'Front PNG',
    custBackPng: 'Back PNG',
    custVectorHeading: 'Print-Ready Vector (Exact Millimeters)',
    custFrontSvg: 'Front SVG',
    custBackSvg: 'Back SVG',
    custPdfHeading: 'Single-File Print PDF (True Millimeters)',
    custDownloadPdfBtn: 'Download PDF (Front + Back)',
    custDownloadMultiUpPdfBtn: 'Download A4 Sheet PDF',
    custDownloadVCardBtn: 'Download Contact vCard (.vcf)',
    custSaveToCloudBtn: 'Save to Cloud Storage',
    custConfigurePrintBtn: (dim) => `Configure & Print Sheet (${dim})`,
    custFieldCompanyName: 'Company Name',
    custFieldPhone: 'Phone Numbers',
    custFieldLocation: 'City & Country',
    custFieldWebsite: 'Website URL',

    printTitle: 'Exact-Dimension Print & Download',
    printSubtitle: (dim) =>
      `Print directly at true physical millimeter scale (${dim}) on A4 cardstock or download print-ready PDF, 300 DPI PNG, and vector SVG files.`,
    printSaveCloud: 'Save to Cloud',
    printSheetBtn: (dim) => `Print Sheet (${dim})`,
    printModePair: 'Front + Back Pair',
    printModeMultiUp: (n) => `A4 Sheet (${n}-Up)`,
    printCropMarksOn: 'Crop & Cut Marks: On',
    printCropMarksOff: 'Crop & Cut Marks: Off',
    printPagePair: 'PAGE 1 · FRONT & BACK PAIR',
    printPageMultiUpFront: (n) => `PAGE 1 OF 2 · ${n}-UP FRONT SHEET`,
    printPageMultiUpBack: (n) => `PAGE 2 OF 2 · ${n}-UP BACK SHEET`,
    printMultiUpFrontsBtn: 'Fronts (P1)',
    printMultiUpBacksBtn: 'Backs (P2)',
    printMultiUpAria: 'Multi-up sheet preview side',
    printTrimLabel: (dim) => `TRIM: ${dim}`,
    printSpecsTitle: 'Dimension & Print Specs',
    printSpecStandard: 'Standard',
    printSpecTrimSize: 'Trim Size',
    printSpecBleed: 'Bleed Allowance',
    printSpecDpi: '300 DPI Export',
    printDownloadPdfSingle: 'Download Print PDF (Front + Back)',
    printDownloadPdfMultiUp: (n) => `Download A4 ${n}-Up PDF Sheet`,
    printExportingPdf: 'Generating PDF...',
    printDownloadFrontPng: 'Download Front PNG (300 DPI)',
    printDownloadBackPng: 'Download Back PNG (300 DPI)',
    printDownloadFrontSvg: 'Download Front Vector SVG',
    printDownloadBackSvg: 'Download Back Vector SVG',

    nfcModalAria: 'How to write vCard and portfolio links to NFC cards and stickers',
    nfcModalTitle: 'Program NFC Business Cards & Stickers',
    nfcChipRecommended: (bytes, chip) => `${bytes} bytes · ${chip}`,
    nfcStep1Title: '1. Select NFC Payload to Write',
    nfcModePortfolio: 'Portfolio / Link URL',
    nfcModeVCard: 'vCard Contact (.vcf)',
    nfcPrimaryWebsiteLabel: 'Primary Website / Portfolio',
    nfcNoLinkHint:
      'Add a valid website or shortcut link in the Content or NFC tab to generate a URL record.',
    nfcRecordTypeUrl: 'NDEF Record Type: URL / URI (instant tap on iOS & Android)',
    nfcRecordTypeVCard: 'NDEF Record Type: MIME text/vcard (offline contact save)',
    nfcDownloadVcf: 'Download .vcf',
    nfcStep2Title: '2. Step-by-Step Writing Guide',
    nfcPlatformIos: 'iPhone (iOS)',
    nfcPlatformAndroid: 'Android',
    nfcPlatformWebNfc: 'Direct Browser Write',
    nfcIos1: 'Install a free NFC writer app such as NFC Tools from the Apple App Store on iPhone XS or newer.',
    nfcIos2: 'Open Write → Add a record. Choose URL / URI for your public card link (recommended on iOS), or Data / Custom (MIME: text/vcard) for an offline contact card.',
    nfcIos3: 'Paste the copied payload above, tap Write, and hold the top edge of your iPhone against the NFC card or sticker for 1–2 seconds.',
    nfcAndroid1: 'Turn on NFC in Android Settings → Connected devices, then open NFC Tools or NXP TagWriter.',
    nfcAndroid2: 'Select Write → Add a record, choose URL / URI for your digital link or Contact / vCard (MIME: text/vcard), and paste the payload above.',
    nfcAndroid3: 'Tap Write and rest the center back of your phone onto the NFC card or sticker until confirmation appears.',
    nfcWebNfcIntro: (modeLabel) =>
      `If you opened Card Atelier in Chrome on Android, you can program your selected ${modeLabel} record straight onto an unlocked NFC card without installing an app.`,
    nfcWebNfcDetected: 'Web NFC detected in this browser.',
    nfcWebNfcUnsupported: 'Switch to Chrome on Android to use direct browser writing.',
    nfcWritingNow: 'Tap Tag Now...',
    nfcWriteDirectBtn: 'Write Directly to NFC Tag',
    nfcWriteHoldPrompt: 'Hold your blank NFC business card or sticker steadily against the back of your Android phone...',
    nfcWriteSuccess: 'Successfully wrote NDEF record to your NFC tag. Test tapping it before locking.',
    nfcWriteOnlyChrome: 'Web NFC is available only in Chrome on Android devices with NFC enabled.',
    nfcWriteMissingUrl: 'Add a valid https:// website or shortcut link before writing a portfolio URL tag.',
    nfcClipboardError: 'Clipboard access was denied. Select and copy the payload text manually.',
    nfcStep3Title: '3. Hardware & Sticker Tips',
    nfcTip1: 'Use anti-metal NFC stickers if applying onto metal cards, laptops, or phone cases.',
    nfcTip2: 'Place stickers away from MagSafe magnets or wireless charging coils to avoid interference.',
    nfcTip3: 'Always keep a printed QR code on the back as universal fallback for older phones.',
    nfcTip4: 'Test tapping on both iOS and Android before permanently locking your tag as read-only.',

    cloudModalAria: 'Save business card to cloud storage',
    cloudModalTitle: 'Save to Cloud Storage',
    cloudStep1: '1. Export Package',
    cloudStep2: '2. Destination',
    cloudBundleComplete: 'Complete Card Pack',
    cloudBundleCompleteDesc: '300 DPI PNGs + Vector SVGs + vCard',
    cloudBundlePng: '300 DPI Print PNGs',
    cloudBundlePngDesc: 'Front & Back raster files',
    cloudBundleSvg: 'Print Vector SVGs',
    cloudBundleSvgDesc: 'Front & Back millimeter vectors',
    cloudBundleVCard: 'vCard Contact (.vcf)',
    cloudBundleVCardDesc: 'Digital address book file',
    cloudOverwriteTitle: 'Replace existing files in Google Drive?',
    cloudOverwriteDesc: 'The following files already exist inside your Card Atelier folder:',
    cloudOverwriteBtn: 'Replace Existing Files',
    cloudSavedTo: (provider) => `Saved to ${provider}`,
    cloudOpenFolder: 'Open Folder',
    cloudViewFile: 'View',
    cloudDriveConnected: 'Connected',
    cloudDriveReady: 'Ready',
    cloudDriveHint: 'Uploads to your "Card Atelier" folder (session-only access)',
    cloudDisconnectDrive: 'Disconnect Google Drive',
    cloudConnecting: 'Connecting...',
    cloudConnect: 'Connect',
    cloudSaveDrive: 'Save to Drive',
    cloudLocalTitle: 'iCloud Drive, Files & Synced Cloud Folders',
    cloudLocalHint: 'Opens native OS share sheet or exports bundle to synced folders',
    cloudSaveShareBundle: 'Save / Share Bundle',
    cloudProviderShare: 'System Cloud Share Sheet',
    cloudProviderLocal: 'Local / Synced Cloud Folder',

    acctAria: 'Account management',
    acctSettingsTitle: 'Account Settings',
    acctAccessTitle: 'Account Access',
    acctSettingsDesc: 'Manage your profile and synced business cards',
    acctAccessDesc: 'Sign in or create an account to save cards across devices',
    acctContinueGoogle: 'Continue with Google',
    acctOrWithEmail: 'or with email',
    acctSignIn: 'Sign In',
    acctCreateAccount: 'Create Account',
    acctFullName: 'Full Name',
    acctCompanyOptional: 'Company or Business Name (Optional)',
    acctEmailAddress: 'Email Address',
    acctPassword: 'Password',
    acctPwPlaceholderSignup: 'Minimum 8 characters',
    acctPwPlaceholderSignin: 'Enter your password',
    acctShowPw: 'Show password',
    acctHidePw: 'Hide password',
    acctPleaseWait: 'Please wait...',
    acctForgotPw: 'Forgot password?',
    acctVerifiedActive: 'Verified · Cloud Sync Active',
    acctVerificationPending: 'Verification Pending',
    acctVerifyDesc:
      'Verify your email address via the link sent to your inbox to sync your created and redesigned cards.',
    acctResendEmail: 'Resend Email',
    acctDisplayName: 'Display Name',
    acctBusinessLabel: 'Business / Company Name',
    acctSignOut: 'Sign Out',
    acctResetPassword: 'Reset Password',
    acctSaving: 'Saving...',
    acctSaveProfile: 'Save Profile',
    acctDeleteHint: 'Permanently remove your account and all saved cards',
    acctDeleteAccount: 'Delete Account',
    acctDeleteWarning: (count) =>
      `Permanent action: Your profile, all ${count} saved ${count === 1 ? 'card' : 'cards'}, and local session cache will be permanently erased.`,
    acctCurrentPassword: 'Current Password',
    acctTypeDelete: 'Type DELETE to confirm',
    acctConfirmDelete: 'Confirm Delete',
    acctDeleting: 'Deleting...',
    acctProfileSaved: 'Account profile saved.',
    acctEmailSent: 'Verification email sent. Check your inbox and click Refresh Status.',
    acctEmailVerifiedOk: 'Email verified. Cloud card sync is active.',
    acctEmailNotVerifiedYet: 'Email is not verified yet. Please click the link in your inbox.',
    acctPwResetSent: (email) => `Password reset email sent to ${email}.`,
    acctSignupSuccess:
      'Account created. A verification link has been sent to your email address to enable cloud sync.',
    acctErrFullName: 'Please enter your full name.',
    acctErrWeakPw: 'Password must contain at least 8 characters.',
    acctErrEnterEmailReset: 'Enter your email address first to receive a password reset link.',
    acctErrTypeDelete: 'Type DELETE in the confirmation box to permanently delete your account.',
    acctErrEnterPassword: 'Enter your current password to verify your identity.',

    authSignInTab: 'Sign In',
    authSignUpTab: 'Sign Up',
    authHeroTitle: 'Business Card Design & Print Studio',
    authHeroDesc:
      'Create minimalist business cards, upload legacy cards for redesign, manage team variations, and export exact-dimension PDF, PNG, and SVG sheets with live vCard QR codes.',
    authHeroFormats: 'EU · US · Japan · Square Formats',
    authHeroExports: 'Print PDF, 300 DPI PNG & Vector SVG',
    authHeroLibrary: 'Cloud Card Library',
    authRedirectPrefix: 'Sign in or create an account to access',
    authSignInHeading: 'Sign in to your account',
    authSignUpHeading: 'Create a new account',
    authSignInSub: 'Access your saved and redesigned business cards.',
    authSignUpSub: 'Set up your profile to create, customize, and sync cards.',
    authWaitSeconds: (sec) => `Wait ${sec}s...`,
    authOrContinueWith: 'or continue with',
    authNeedAccount: 'Need an account?',
    authSignUpLink: 'Sign up',
    authAlreadyRegistered: 'Already registered?',
    authSignInLink: 'Sign in',

    fbTitle: 'Feedback & Comments',
    fbDesc:
      'Share product feedback, layout requests, or issues. Submissions are securely saved with your contact details.',
    fbVerifyBanner: 'Verify your email address to submit feedback to the cloud database.',
    fbOpenAccount: 'Open Account',
    fbCompanyLabel: 'Company / Business Name',
    fbCompanyPlaceholder: 'Studio or business name (optional)',
    fbMessageLabel: 'Comment / Message',
    fbMessagePlaceholder: 'Write your feedback or comment...',
    fbSubmitting: 'Submitting...',
    fbSubmitBtn: 'Submit Feedback',
    fbHistoryTitle: 'Your Submitted Comments',
    fbEntriesCount: (n) => `${n} ${n === 1 ? 'entry' : 'entries'}`,
    fbRetryLoading: 'Retry Loading',
    fbEmpty: 'No comments submitted yet. Use the form to send your first piece of feedback.',
    fbDeleteAria: 'Delete submitted comment',
    fbSubmittedToast: 'Feedback submitted and saved to your account.',
    fbErrVerifyFirst: 'Please verify your email address in Account settings before submitting feedback.',
    fbErrWait: (sec) => `Please wait ${sec}s before submitting another comment.`,
    fbErrName: 'Please enter your full name.',
    fbErrEmail: 'Please enter a valid email address.',
    fbErrMessageLen: 'Please write a comment of at least 5 characters.',

    themeToggleToDark: 'Switch to dark mode',
    themeToggleToLight: 'Switch to light mode',

    closeLabel: 'Close',
  },
  fr: {
    navStudio: 'Studio de design',
    navRedesign: 'Importer & Refondre',
    navLibrary: 'Gestionnaire',
    navPrint: 'Impression & Export',
    navStudioShort: 'Studio',
    navRedesignShort: 'Refonte',
    navLibraryShort: 'Cartes',
    navPrintShort: 'Imprimer',
    account: 'Compte',
    savedToCloud: 'Enregistré',
    saving: 'Sauvegarde...',
    cloudSave: 'Sauvegarde cloud',
    print: 'Imprimer',
    shareLink: 'Lien public',
    shareCard: 'Partager la carte',
    footerFeedback: 'Avis',
    footerFrontPng: 'Recto PNG 300 DPI',
    footerFrontSvg: 'Recto SVG vectoriel',
    footerExportVCard: 'Exporter vCard',
    savedCardsCount: (count) =>
      `${count} carte${count === 1 ? '' : 's'} enregistrée${count === 1 ? '' : 's'}`,
    verifyBanner:
      "Votre adresse e-mail n'est pas encore vérifiée. Confirmez le lien reçu par e-mail pour activer la synchronisation cloud et les liens publics.",
    refreshStatus: 'Actualiser',
    accountSettings: 'Paramètres du compte',
    retrySync: 'Réessayer',
    retrying: 'Synchronisation...',
    dismiss: 'Fermer',

    studioSubtitle:
      'Créez, personnalisez et partagez des cartes de visite prêtes à imprimer avec QR code vCard et lien NFC.',
    undo: 'Annuler',
    redo: 'Rétablir',
    undoTooltip: 'Annuler (Ctrl+Z / Cmd+Z)',
    redoTooltip: 'Rétablir (Ctrl+Shift+Z / Cmd+Shift+Z)',
    undoneToast: 'Dernière modification annulée.',
    redoneToast: 'Modification rétablie.',

    shareModalTitle: 'Lien public de carte numérique',
    shareModalDesc:
      'Publiez une page publique pour cette carte afin que les scans QR et taps NFC s’ouvrent directement sur mobile.',
    shareStatusLive: 'Lien public actif',
    shareStatusPrivate: 'Non publiée',
    sharePublishBtn: 'Publier la carte numérique',
    shareUpdateBtn: 'Mettre à jour le lien',
    shareUnpublishBtn: 'Retirer le lien',
    sharePublishing: 'Publication...',
    shareCopyLink: 'Copier le lien',
    shareCopied: 'Copié',
    shareOpenPage: 'Ouvrir la page',
    shareRequiresVerification:
      'Vérifiez d’abord votre adresse e-mail pour publier un lien public.',
    shareSlugLabel: 'Adresse publique',
    shareSlugEditLabel: 'Identifiant personnalisé',
    shareSlugPlaceholder: 'votre-nom-studio',
    shareSlugChecking: 'Vérification de disponibilité...',
    shareSlugAvailable: 'Disponible',
    shareSlugTaken: 'Déjà utilisé — choisissez un autre identifiant.',
    shareSlugInvalid: 'Utilisez 3 à 80 lettres minuscules, chiffres, tirets ou underscores.',
    shareSlugHint:
      'Toute personne disposant de ce lien peut consulter les coordonnées affichées sur votre carte.',
    shareIncludeQrHint:
      'Astuce : appliquez ce lien à votre carte pour que le QR code et le NFC y renvoient.',
    shareUseForNfc: 'Utiliser pour QR & NFC',
    sharePrivacyNote:
      'Seules les coordonnées, le style, le logo et les raccourcis de cette carte sont publics. Votre compte et vos autres cartes restent privés.',
    sharePublishedToast: 'Lien public publié et prêt à être partagé.',
    shareUpdatedToast: 'Carte numérique publique mise à jour.',
    shareUnpublishedToast: 'Lien public retiré.',
    shareErrorToast: 'Impossible de mettre à jour le lien public.',
    shareLinkCopiedToast: 'Lien public copié dans le presse-papiers.',
    publicSaveContact: 'Enregistrer le contact (.vcf)',
    publicVisitWebsite: 'Site web',
    publicCall: 'Appeler',
    publicEmail: 'E-mail',
    publicCopyPhone: 'Copier le numéro',
    publicCopyEmail: 'Copier l’e-mail',
    publicQuickLinks: 'Liens rapides',
    publicNotFoundTitle: 'Carte numérique indisponible',
    publicNotFoundDesc:
      'Ce lien partagé a peut-être été retiré par son propriétaire ou contient une erreur.',
    publicBackToAtelier: 'Ouvrir Card Atelier',
    publicLoading: 'Chargement de la carte...',
    publicFlipCard: 'Touchez la carte pour retourner',
    publicFront: 'Recto',
    publicBack: 'Verso',
    publicPoweredBy: 'Card Atelier · Carte de visite numérique',
    publicShowQr: 'QR Code',
    publicQrModalTitle: 'Scanner ou télécharger le QR Code',
    publicQrModalDesc: 'Partagez ce QR code pour ouvrir instantanément cette carte numérique sur mobile.',
    publicQrDownloadPng: 'Télécharger le QR (PNG)',

    libraryTitle: 'Gestionnaire de cartes',
    libraryTotal: (n) => `${n} au total`,
    libraryCreated: (n) => `${n} créée${n === 1 ? '' : 's'}`,
    libraryRedesigned: (n) => `${n} refondue${n === 1 ? '' : 's'}`,
    librarySynced: 'Synchronisé avec votre compte',
    librarySyncing: 'Synchronisation...',
    librarySignInSync: 'Connectez-vous pour synchroniser',
    librarySearchPlaceholder: 'Rechercher...',
    libraryRedesignUpload: 'Refondre une photo',
    libraryNewCard: 'Nouvelle carte',
    libraryFilterAll: (n) => `Toutes (${n})`,
    libraryFilterCreated: (n) => `Créées (${n})`,
    libraryFilterRedesigned: (n) => `Refondues (${n})`,
    libraryEmptyTitle: 'Aucune carte correspondante',
    libraryEmptyRedesigned:
      'Importez une carte existante pour la refondre et la retrouver ici.',
    libraryEmptyDefault:
      'Ajustez votre recherche ou créez une nouvelle carte de visite.',
    libraryEmptyBtnRedesigned: 'Importer une carte',
    libraryEmptyBtnDefault: 'Créer une carte',
    libraryDuplicate: 'Dupliquer la carte',
    libraryDelete: 'Supprimer la carte',
    librarySharedBadge: 'Lien actif',
    libraryStarterTitle: 'Modèles de départ',
    libraryStarterSubtitle:
      'Ajoutez un modèle prêt à l’emploi à votre compte et personnalisez chaque détail.',
    libraryUseTemplate: 'Utiliser',
    confirmDeleteTitle: 'Supprimer cette carte ?',
    confirmDeleteDesc: (name) =>
      `Cela supprimera définitivement « ${name} » de votre bibliothèque ainsi que son lien public éventuel. Cette action est irréversible.`,
    confirmDeleteBtn: 'Supprimer',
    cancelBtn: 'Annuler',
    cardDeletedToast: (name) => `« ${name} » supprimée.`,
    cardDuplicatedToast: 'Carte dupliquée.',
    cardCreatedToast: 'Nouvelle carte créée.',
    templateLoadedToast: 'Modèle ajouté à votre bibliothèque.',
    exportStartedToast: (label) => `${label} téléchargé.`,

    redesignTitle: 'Importer & Refondre une carte',
    redesignSubtitle:
      'Importez une photo ou un scan de votre carte actuelle pour extraire sa palette, lire son texte automatiquement et la reconstruire proprement.',
    redesignLoadSample: 'Charger un exemple',
    redesignDropTitle: 'Déposez l’image de votre carte ici',
    redesignDropAnalyzing: 'Analyse des couleurs...',
    redesignDropHint:
      'PNG, JPG ou WebP jusqu’à 5 Mo · Traitement local dans votre navigateur',
    redesignChooseBtn: 'Choisir une image',
    redesignCompareSide: 'Côte à côte',
    redesignCompareWipe: 'Curseur avant/après',
    redesignUploadedOriginal: 'Original importé',
    redesignOutput: 'Nouveau rendu',
    redesignRevealLabel: 'Révélation avant / après',
    redesignLegacyColors: 'Couleurs détectées',
    redesignSoftPalette: 'Palette harmonisée',
    redesignApplySoftPalette: 'Appliquer la palette',
    redesignApplied: 'Appliquée',
    redesignOrCurated: 'Ou choisir une palette prête :',
    redesignDetailsTitle: 'Mettre à jour les informations',
    redesignDetailsDesc:
      'Capturez automatiquement le texte depuis la photo ou modifiez les champs en face du modèle.',
    redesignOpenStudio: 'Ouvrir dans le studio',
    cropBtn: 'Recadrer & redresser',
    cropModalTitle: 'Recadrer et redresser la photo',
    cropModalDesc: 'Pivotez, redressez les photos inclinées et cadrez votre carte selon le format millimétrique actif.',
    cropRotateLeft: 'Pivoter à gauche',
    cropRotateRight: 'Pivoter à droite',
    cropStraighten: 'Redresser',
    cropZoom: 'Zoom',
    cropReset: 'Réinitialiser',
    cropApply: 'Appliquer le recadrage',
    cropApplying: 'Application...',
    cropUpdatedToast: 'Photo recadrée et réanalysée.',
    cropDragHint: 'Glissez dans le cadre pour repositionner votre photo.',
    ocrButton: 'Capturer le texte (OCR)',
    ocrScanning: (pct) => `Lecture du texte ${pct}%...`,
    ocrResultTitle: 'Détails détectés',
    ocrApplyAll: 'Tout appliquer',
    ocrApplyMissing: 'Compléter les vides',
    ocrDiscard: 'Ignorer',
    ocrNoFields:
      'Aucun champ structuré n’a été reconnu automatiquement. Consultez le texte brut ci-dessous ou saisissez les champs manuellement.',
    ocrAppliedToast: (count) =>
      `${count} champ${count === 1 ? '' : 's'} appliqué${count === 1 ? '' : 's'}.`,
    ocrErrorToast:
      'Impossible de lire le texte de cette image. Essayez une photo plus nette.',
    ocrRawToggleShow: 'Afficher le texte brut',
    ocrRawToggleHide: 'Masquer le texte brut',
    ocrConfidenceLabel: (pct) => `${pct}% de confiance`,
    fieldFullName: 'Nom complet',
    fieldPrimaryRole: 'Fonction principale',
    fieldSecondaryRole: 'Fonction secondaire',
    fieldCompanyName: 'Nom de l’entreprise',
    fieldCompanyTagline: 'Slogan / signature',
    fieldPhone: 'Téléphones',
    fieldEmail: 'Adresse e-mail',
    fieldLocation: 'Ville & pays',
    fieldWebsite: 'Site web',

    typoAriaLabel: 'Sélection rapide de typographie',
    typoFilterAria: 'Filtrer les typographies par style',
    typoListAria: 'Associations typographiques',
    typoCatAll: 'Toutes',
    typoCatSerif: 'Serif',
    typoCatGrotesque: 'Grotesque',
    typoCatMono: 'Mono',
    typoPreviewFallback: 'Aperçu typographique',
    typoHoverHint: 'Survolez pour prévisualiser sur la carte',

    stagePreviewModeAria: 'Mode d’aperçu de la carte',
    stageFlipMode: 'Rotation 3D',
    stageSideBySideMode: 'Recto & Verso',
    stageSafeMargins: 'Marges de sécurité',
    stageFinishAria: 'Finition simulée de l’aperçu',
    stageFinishMatte: 'Mat',
    stageFinishFoil: 'Dorure',
    stageFinishHolo: 'Holo',
    stageFinishPreviewNote: 'Simulation visuelle uniquement — non incluse dans les exports',
    stageShowBack: 'Voir le verso',
    stageShowFront: 'Voir le recto',
    stageFrontFace: 'Face avant',
    stageBackFace: 'Face arrière',
    stageFrontLabel: (dim) => `Recto · ${dim}`,
    stageBackLabel: (hasQr) => `Verso · ${hasQr ? 'Emblème & QR Code' : 'Emblème minimaliste'}`,
    stageCardAria: (side) =>
      `Carte de visite, ${side === 'front' ? 'recto' : 'verso'}. Activez pour retourner.`,
    stageNfcDefaultTitle: 'Approchez le téléphone pour enregistrer',
    stageLinkShortcutsTitle: 'Raccourcis numériques',
    stageTapOpens: (label) => `Le tap ouvre ${label}`,
    stageActiveShortcuts: (n) => `${n} raccourci${n === 1 ? '' : 's'} actif${n === 1 ? '' : 's'}`,
    stageWriteNfcGuide: 'Guide d’écriture NFC',
    stagePreviewNfcTap: 'Tester le lien NFC',
    stageTestVCardTap: 'Tester la vCard',
    stageNfcLaunches: (label) => `Le tap NFC ouvre ${label} :`,
    stageVCardDownloaded: 'vCard (.vcf) avec raccourcis intégrés téléchargée.',

    custAriaLabel: 'Panneau de personnalisation de la carte',
    custSectionsAria: 'Sections de l’inspecteur',
    custTabContent: 'Contenu',
    custTabDesign: 'Design',
    custTabNfc: 'NFC',
    custTabExport: 'Export',
    custReset: 'Réinit.',
    custResetTitle: 'Réinitialiser la carte par défaut',
    custIdentityBrand: 'Identité & Marque',
    custCustomLogoActive: 'Logo personnalisé actif',
    custCompanyLogo: 'Logo d’entreprise',
    custLogoOptimizedHint: 'PNG/WebP optimisé pour l’impression',
    custLogoUploadHint: 'Importer PNG, JPG ou WebP',
    custLogoReplace: 'Remplacer',
    custLogoUpload: 'Importer un logo',
    custLogoRemoveAria: 'Supprimer le logo personnalisé',
    custAvatarTitle: 'Photo de profil',
    custAvatarActive: 'Portrait actif',
    custAvatarHint: 'Recadré en carré au recto',
    custAvatarUpload: 'Ajouter photo',
    custAvatarDropTitle: 'Déposer ou importer un portrait',
    custAvatarScaleHint: 'PNG, JPG, WebP · Recadré en 280×280',
    custAvatarRemoveAria: 'Supprimer la photo de profil',
    custAvatarMaskLabel: 'Forme du masque',
    custAvatarShapeCircle: 'Cercle',
    custAvatarShapeRounded: 'Arrondi',
    custAvatarShapeSquare: 'Carré',
    custAvatarBorderStyleLabel: 'Style de bordure',
    custAvatarBorderNone: 'Aucune',
    custAvatarBorderSolid: 'Pleine',
    custAvatarBorderRing: 'Anneau',
    custAvatarBorderDouble: 'Double',
    custAvatarBorderWidthLabel: 'Épaisseur',
    custAvatarBorderColorLabel: 'Couleur de bordure',
    custAvatarColorAccent: 'Accent',
    custAvatarColorPrimary: 'Primaire',
    custAvatarColorBorder: 'Filet',
    custAvatarColorLight: 'Blanc',
    custContactChannels: 'Coordonnées',
    custBackQrCode: 'QR Code au verso',
    custEnabled: 'Activé',
    custDisabled: 'Désactivé',
    custHidden: 'Masqué',
    custVisible: 'Visible',
    custQrVCard: 'Contact vCard',
    custQrWebsite: 'Lien site web',
    custNfcShortcutCardTitle: 'NFC & Raccourcis de liens',
    custNfcDisabledShort: 'NFC désactivé',
    custLinksCount: (n) => `${n} lien${n === 1 ? '' : 's'}`,
    custConfigure: 'Configurer',
    custCardDimensions: 'Dimensions de la carte',
    custLayoutStructure: 'Mise en page',
    custTypographyPairings: 'Associations typographiques',
    custBrandMarkTitle: 'Emblème & Logo personnalisé',
    custLogoUploaded: 'Logo importé',
    custLogoDropTitle: 'Déposer ou importer un logo',
    custLogoScaleHint: 'PNG, JPG, WebP · Redimensionné à 320px max',
    custBrowse: 'Parcourir',
    custColorPalette: 'Palette de couleurs',
    custContrastLabel: (ratio) => `Contraste ${ratio}`,
    custSwatchPrimary: 'Primaire',
    custSwatchAccent: 'Accent',
    custSwatchSurface1: 'Fond 1',
    custSwatchSurface2: 'Fond 2',
    custSubtleGradOn: 'Dégradé doux : Oui',
    custFlatPaperOn: 'Papier mat : Oui',
    custBackContrast: 'Verso : Contraste',
    custBackTonal: 'Verso : Ton sur ton',
    custNfcTitle: 'Tap NFC vCard numérique',
    custTapInstructionLabel: 'Message d’invitation au tap',
    custTapInstructionPlaceholder: 'Approchez le téléphone pour enregistrer',
    custPrimaryTapAction: 'Action principale au tap',
    custActionVCard: 'vCard',
    custActionWebsite: 'Site web',
    custActionShortcut: 'Raccourci',
    custTargetShortcutLabel: 'Raccourci cible au tap',
    custNoShortcutTargetHint: 'Ajoutez un raccourci ci-dessous pour le lier au tap NFC.',
    custShowNfcPromptOnBack: 'Afficher l’indication NFC au verso',
    custLinkShortcutsTitle: 'Raccourcis de liens',
    custLinkShortcutsDesc:
      'Les raccourcis sont intégrés à votre vCard (.vcf), au QR code et à l’aperçu NFC.',
    custLinkShortcutsEmpty:
      'Aucun raccourci ajouté. Choisissez un modèle ci-dessus pour lier prise de RDV, LinkedIn ou portfolio.',
    custShortcutTypeAria: 'Type de raccourci',
    custShortcutLabelPlaceholder: 'Libellé du raccourci',
    custShortcutUrlError: 'Saisissez une adresse http:// ou https:// valide.',
    custNfcPayloadHeader: (label) => `Contenu NFC · ${label}`,
    custCopyPayload: 'Copier le contenu',
    custOpenNfcGuideBtn: 'Comment programmer cartes et stickers NFC',
    custOutputCalibration: 'Calibrage de sortie',
    custRasterHeading: 'Image haute résolution (PNG 300 DPI)',
    custFrontPng: 'Recto PNG',
    custBackPng: 'Verso PNG',
    custVectorHeading: 'Vectoriel prêt à imprimer (mm exacts)',
    custFrontSvg: 'Recto SVG',
    custBackSvg: 'Verso SVG',
    custPdfHeading: 'PDF unique prêt à imprimer (mm exacts)',
    custDownloadPdfBtn: 'Télécharger PDF (Recto + Verso)',
    custDownloadMultiUpPdfBtn: 'Télécharger planche A4 PDF',
    custDownloadVCardBtn: 'Télécharger contact vCard (.vcf)',
    custSaveToCloudBtn: 'Enregistrer dans le cloud',
    custConfigurePrintBtn: (dim) => `Configurer & imprimer (${dim})`,
    custFieldCompanyName: 'Nom de l’entreprise',
    custFieldPhone: 'Téléphones',
    custFieldLocation: 'Ville & pays',
    custFieldWebsite: 'Adresse site web',

    printTitle: 'Impression & Export aux dimensions exactes',
    printSubtitle: (dim) =>
      `Imprimez directement à l’échelle millimétrique réelle (${dim}) sur papier A4 ou téléchargez le PDF prêt à imprimer, les PNG 300 DPI et les SVG vectoriels.`,
    printSaveCloud: 'Sauvegarder',
    printSheetBtn: (dim) => `Imprimer (${dim})`,
    printModePair: 'Paire Recto + Verso',
    printModeMultiUp: (n) => `Planche A4 (${n} cartes)`,
    printCropMarksOn: 'Traits de coupe : Oui',
    printCropMarksOff: 'Traits de coupe : Non',
    printPagePair: 'PAGE 1 · PAIRE RECTO & VERSO',
    printPageMultiUpFront: (n) => `PAGE 1 SUR 2 · PLANCHE ${n} RECTOS`,
    printPageMultiUpBack: (n) => `PAGE 2 SUR 2 · PLANCHE ${n} VERSOS`,
    printMultiUpFrontsBtn: 'Rectos (P1)',
    printMultiUpBacksBtn: 'Versos (P2)',
    printMultiUpAria: 'Face affichée sur la planche A4',
    printTrimLabel: (dim) => `FORMAT : ${dim}`,
    printSpecsTitle: 'Dimensions & Spécifications',
    printSpecStandard: 'Standard',
    printSpecTrimSize: 'Format fini',
    printSpecBleed: 'Fond perdu',
    printSpecDpi: 'Export 300 DPI',
    printDownloadPdfSingle: 'Télécharger PDF (Recto + Verso)',
    printDownloadPdfMultiUp: (n) => `Télécharger planche A4 PDF (${n} cartes)`,
    printExportingPdf: 'Génération du PDF...',
    printDownloadFrontPng: 'Télécharger Recto PNG (300 DPI)',
    printDownloadBackPng: 'Télécharger Verso PNG (300 DPI)',
    printDownloadFrontSvg: 'Télécharger Recto SVG vectoriel',
    printDownloadBackSvg: 'Télécharger Verso SVG vectoriel',

    nfcModalAria: 'Comment programmer des cartes et stickers NFC',
    nfcModalTitle: 'Programmer vos cartes & stickers NFC',
    nfcChipRecommended: (bytes, chip) => `${bytes} octets · ${chip}`,
    nfcStep1Title: '1. Choisir le contenu NFC à écrire',
    nfcModePortfolio: 'URL Portfolio / Lien',
    nfcModeVCard: 'Contact vCard (.vcf)',
    nfcPrimaryWebsiteLabel: 'Site web / Portfolio principal',
    nfcNoLinkHint:
      'Ajoutez un site web ou un raccourci valide dans l’onglet Contenu ou NFC pour générer un enregistrement URL.',
    nfcRecordTypeUrl: 'Type NDEF : URL / URI (ouverture immédiate sur iOS & Android)',
    nfcRecordTypeVCard: 'Type NDEF : MIME text/vcard (enregistrement hors ligne)',
    nfcDownloadVcf: 'Télécharger .vcf',
    nfcStep2Title: '2. Guide d’écriture pas à pas',
    nfcPlatformIos: 'iPhone (iOS)',
    nfcPlatformAndroid: 'Android',
    nfcPlatformWebNfc: 'Écriture directe',
    nfcIos1: 'Installez une application gratuite comme NFC Tools depuis l’App Store sur iPhone XS ou plus récent.',
    nfcIos2: 'Ouvrez Écrire → Ajouter un enregistrement. Choisissez URL / URI pour votre lien public (recommandé sur iOS) ou Données / Personnalisé (MIME : text/vcard).',
    nfcIos3: 'Collez le contenu copié ci-dessus, touchez Écrire et approchez le haut de l’iPhone de la carte ou du sticker NFC pendant 1 à 2 secondes.',
    nfcAndroid1: 'Activez le NFC dans Paramètres Android → Appareils connectés, puis ouvrez NFC Tools ou NXP TagWriter.',
    nfcAndroid2: 'Sélectionnez Écrire → Ajouter un enregistrement, choisissez URL / URI pour votre lien numérique ou Contact / vCard (MIME : text/vcard) et collez le contenu.',
    nfcAndroid3: 'Touchez Écrire et posez le dos de votre téléphone sur la carte ou le sticker NFC jusqu’à confirmation.',
    nfcWebNfcIntro: (modeLabel) =>
      `Si vous utilisez Chrome sur Android, vous pouvez écrire directement votre enregistrement ${modeLabel} sur une carte NFC déverrouillée sans installer d’application.`,
    nfcWebNfcDetected: 'Web NFC détecté dans ce navigateur.',
    nfcWebNfcUnsupported: 'Ouvrez Chrome sur Android pour écrire directement depuis le navigateur.',
    nfcWritingNow: 'Approchez la carte...',
    nfcWriteDirectBtn: 'Écrire sur la puce NFC',
    nfcWriteHoldPrompt: 'Maintenez votre carte ou sticker NFC vierge contre le dos de votre téléphone Android...',
    nfcWriteSuccess: 'Enregistrement NDEF écrit sur la puce NFC. Testez le scan avant de verrouiller.',
    nfcWriteOnlyChrome: 'Web NFC est disponible uniquement dans Chrome sur Android avec NFC activé.',
    nfcWriteMissingUrl: 'Ajoutez une URL https:// valide avant d’écrire un lien URL.',
    nfcClipboardError: 'Accès au presse-papiers refusé. Sélectionnez et copiez le texte manuellement.',
    nfcStep3Title: '3. Conseils matériels & stickers',
    nfcTip1: 'Utilisez des stickers NFC anti-métal sur les cartes métalliques, ordinateurs ou coques de téléphone.',
    nfcTip2: 'Éloignez le sticker des aimants MagSafe et bobines de charge sans fil pour éviter les interférences.',
    nfcTip3: 'Conservez toujours un QR code imprimé au verso comme solution de secours universelle.',
    nfcTip4: 'Testez sur iOS et Android avant de verrouiller définitivement la puce en lecture seule.',

    cloudModalAria: 'Enregistrer la carte dans le cloud',
    cloudModalTitle: 'Enregistrer dans le cloud',
    cloudStep1: '1. Pack à exporter',
    cloudStep2: '2. Destination',
    cloudBundleComplete: 'Pack complet',
    cloudBundleCompleteDesc: 'PNG 300 DPI + SVG vectoriels + vCard',
    cloudBundlePng: 'PNG 300 DPI impression',
    cloudBundlePngDesc: 'Fichiers raster recto & verso',
    cloudBundleSvg: 'SVG vectoriels',
    cloudBundleSvgDesc: 'Vecteurs recto & verso en millimètres',
    cloudBundleVCard: 'Contact vCard (.vcf)',
    cloudBundleVCardDesc: 'Fiche de contact numérique',
    cloudOverwriteTitle: 'Remplacer les fichiers existants dans Google Drive ?',
    cloudOverwriteDesc: 'Les fichiers suivants existent déjà dans votre dossier Card Atelier :',
    cloudOverwriteBtn: 'Remplacer les fichiers',
    cloudSavedTo: (provider) => `Enregistré dans ${provider}`,
    cloudOpenFolder: 'Ouvrir le dossier',
    cloudViewFile: 'Voir',
    cloudDriveConnected: 'Connecté',
    cloudDriveReady: 'Prêt',
    cloudDriveHint: 'Envoi dans votre dossier « Card Atelier » (accès limité à la session)',
    cloudDisconnectDrive: 'Déconnecter Google Drive',
    cloudConnecting: 'Connexion...',
    cloudConnect: 'Connecter',
    cloudSaveDrive: 'Enregistrer sur Drive',
    cloudLocalTitle: 'iCloud Drive, Fichiers & dossiers synchronisés',
    cloudLocalHint: 'Ouvre le menu de partage système ou télécharge vers vos dossiers cloud',
    cloudSaveShareBundle: 'Enregistrer / Partager',
    cloudProviderShare: 'Partage système',
    cloudProviderLocal: 'Dossier local / cloud',

    acctAria: 'Gestion du compte',
    acctSettingsTitle: 'Paramètres du compte',
    acctAccessTitle: 'Accès au compte',
    acctSettingsDesc: 'Gérez votre profil et vos cartes synchronisées',
    acctAccessDesc: 'Connectez-vous pour synchroniser vos cartes sur tous vos appareils',
    acctContinueGoogle: 'Continuer avec Google',
    acctOrWithEmail: 'ou par e-mail',
    acctSignIn: 'Connexion',
    acctCreateAccount: 'Créer un compte',
    acctFullName: 'Nom complet',
    acctCompanyOptional: 'Entreprise ou studio (optionnel)',
    acctEmailAddress: 'Adresse e-mail',
    acctPassword: 'Mot de passe',
    acctPwPlaceholderSignup: 'Minimum 8 caractères',
    acctPwPlaceholderSignin: 'Saisissez votre mot de passe',
    acctShowPw: 'Afficher le mot de passe',
    acctHidePw: 'Masquer le mot de passe',
    acctPleaseWait: 'Veuillez patienter...',
    acctForgotPw: 'Mot de passe oublié ?',
    acctVerifiedActive: 'Vérifié · Synchro cloud active',
    acctVerificationPending: 'Vérification en attente',
    acctVerifyDesc:
      'Vérifiez votre adresse e-mail via le lien reçu pour synchroniser vos cartes créées et refondues.',
    acctResendEmail: 'Renvoyer l’e-mail',
    acctDisplayName: 'Nom affiché',
    acctBusinessLabel: 'Entreprise / Société',
    acctSignOut: 'Déconnexion',
    acctResetPassword: 'Réinitialiser le mot de passe',
    acctSaving: 'Enregistrement...',
    acctSaveProfile: 'Enregistrer le profil',
    acctDeleteHint: 'Supprimer définitivement votre compte et toutes vos cartes',
    acctDeleteAccount: 'Supprimer le compte',
    acctDeleteWarning: (count) =>
      `Action définitive : votre profil, vos ${count} carte${count === 1 ? '' : 's'} enregistrée${count === 1 ? '' : 's'} et votre cache local seront définitivement effacés.`,
    acctCurrentPassword: 'Mot de passe actuel',
    acctTypeDelete: 'Tapez DELETE pour confirmer',
    acctConfirmDelete: 'Confirmer la suppression',
    acctDeleting: 'Suppression...',
    acctProfileSaved: 'Profil enregistré.',
    acctEmailSent: 'E-mail de vérification envoyé. Vérifiez votre boîte mail puis cliquez sur Actualiser.',
    acctEmailVerifiedOk: 'E-mail vérifié. La synchronisation cloud est active.',
    acctEmailNotVerifiedYet: 'E-mail pas encore vérifié. Cliquez sur le lien reçu dans votre boîte mail.',
    acctPwResetSent: (email) => `Lien de réinitialisation envoyé à ${email}.`,
    acctSignupSuccess:
      'Compte créé. Un lien de vérification a été envoyé à votre adresse e-mail pour activer la synchronisation cloud.',
    acctErrFullName: 'Veuillez saisir votre nom complet.',
    acctErrWeakPw: 'Le mot de passe doit contenir au moins 8 caractères.',
    acctErrEnterEmailReset: 'Saisissez d’abord votre adresse e-mail pour recevoir un lien de réinitialisation.',
    acctErrTypeDelete: 'Tapez DELETE pour confirmer la suppression définitive de votre compte.',
    acctErrEnterPassword: 'Saisissez votre mot de passe actuel pour confirmer votre identité.',

    authSignInTab: 'Connexion',
    authSignUpTab: 'Inscription',
    authHeroTitle: 'Studio de cartes de visite & d’impression',
    authHeroDesc:
      'Créez des cartes minimalistes, importez vos anciennes cartes pour les refondre, gérez vos variantes et exportez en PDF, PNG et SVG aux dimensions exactes avec QR code vCard.',
    authHeroFormats: 'Formats EU · US · Japon · Carré',
    authHeroExports: 'PDF impression, PNG 300 DPI & SVG vectoriel',
    authHeroLibrary: 'Bibliothèque cloud',
    authRedirectPrefix: 'Connectez-vous ou créez un compte pour accéder à',
    authSignInHeading: 'Connexion à votre compte',
    authSignUpHeading: 'Créer un nouveau compte',
    authSignInSub: 'Accédez à vos cartes de visite enregistrées et refondues.',
    authSignUpSub: 'Configurez votre profil pour créer, personnaliser et synchroniser vos cartes.',
    authWaitSeconds: (sec) => `Patienter ${sec}s...`,
    authOrContinueWith: 'ou continuer avec',
    authNeedAccount: 'Pas encore de compte ?',
    authSignUpLink: 'Créer un compte',
    authAlreadyRegistered: 'Déjà inscrit ?',
    authSignInLink: 'Se connecter',

    fbTitle: 'Avis & Commentaires',
    fbDesc:
      'Partagez vos retours, demandes de mise en page ou anomalies. Vos messages sont enregistrés de façon sécurisée.',
    fbVerifyBanner: 'Vérifiez votre adresse e-mail pour envoyer un avis.',
    fbOpenAccount: 'Ouvrir le compte',
    fbCompanyLabel: 'Entreprise / Société',
    fbCompanyPlaceholder: 'Nom du studio ou de l’entreprise (optionnel)',
    fbMessageLabel: 'Commentaire / Message',
    fbMessagePlaceholder: 'Écrivez votre avis ou commentaire...',
    fbSubmitting: 'Envoi...',
    fbSubmitBtn: 'Envoyer l’avis',
    fbHistoryTitle: 'Vos avis envoyés',
    fbEntriesCount: (n) => `${n} message${n === 1 ? '' : 's'}`,
    fbRetryLoading: 'Réessayer le chargement',
    fbEmpty: 'Aucun commentaire pour l’instant. Utilisez le formulaire pour envoyer votre premier avis.',
    fbDeleteAria: 'Supprimer le commentaire',
    fbSubmittedToast: 'Avis envoyé et enregistré dans votre compte.',
    fbErrVerifyFirst: 'Vérifiez votre adresse e-mail dans les paramètres du compte avant d’envoyer un avis.',
    fbErrWait: (sec) => `Veuillez patienter ${sec}s avant d’envoyer un autre message.`,
    fbErrName: 'Veuillez saisir votre nom complet.',
    fbErrEmail: 'Veuillez saisir une adresse e-mail valide.',
    fbErrMessageLen: 'Veuillez écrire un commentaire d’au moins 5 caractères.',

    themeToggleToDark: 'Activer le mode sombre',
    themeToggleToLight: 'Activer le mode clair',

    closeLabel: 'Fermer',
  },
};
